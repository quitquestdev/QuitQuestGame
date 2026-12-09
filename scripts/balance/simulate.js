/**
 * Battle balance table (npm run balance).
 *
 * Plays every enemy at every knight level through the real engine with two
 * scripted players and prints one row per fight: enemy health, Strike hits
 * to win, turns and estimated minutes for a sensible player, and the health
 * the knight has left. tests/balance.test.js checks the same rows against
 * the targets in TARGETS, so a tuning change that pushes a fight out of its
 * band fails the test suite.
 *
 * The engine has no hidden randomness, so the table is exact.
 */
const { createBattle, playerAct, enemyAct, available, isOver } = require('../../lib/battle/engine');
const { ENEMIES } = require('../../lib/battle/data/enemies');
const { ABILITIES } = require('../../lib/battle/data/abilities');

const LEVELS = [1, 2, 3, 4, 5];
const CLASSES = ['warrior', 'mage', 'rogue'];

/** Rough seconds per turn on screen, from the battle's beats plus a decision. */
const SECONDS = { strike: 5, sip: 5, delay: 3 + 5, breathe: 20 + 5, distract: 5 + 5, enemy: 0 };

/**
 * Targets (design: "fights aim for about one to three minutes, the boss
 * toward three"). Normal enemies: 1-3 minutes for a sensible player; boss:
 * 2-4. A sensible player never loses to a normal enemy; strike-only
 * play may lose, which is what the telegraph and abilities are for.
 */
const TARGETS = {
  normal: { minutes: [1, 3], mustWin: true },
  boss: { minutes: [2, 4], mustWin: false },
};

/** Always Strike. */
const strikeOnly = () => ({ type: 'strike' });

/** Reads the telegraph: Delay before a heavy blow, Breathe while it charges, Sip when low, else Strike. */
function sensible(state) {
  const a = available(state);
  const hero = state.hero;
  const intent = state.intent ? state.intent.type : 'attack';
  if (hero.hp < hero.maxHp * 0.35 && a.sip.ok) return { type: 'sip' };
  if (intent === 'heavy' && a.delay.ok) return { type: 'delay' };
  if ((intent === 'charge' || intent === 'taunt') && a.breathe.ok) return { type: 'breathe', score: 0.8 };
  if (intent === 'heal' && a.distract.ok) return { type: 'distract', success: true };
  return { type: 'strike' };
}

function play(enemyId, level, cls, policy) {
  let s = createBattle({ enemyId, level, heroClass: cls, tier: 'other' });
  let turns = 0;
  let seconds = 0;
  let strikes = 0;
  while (!isOver(s) && turns < 200) {
    const action = policy(s);
    const r = playerAct(s, action);
    if (r.rejected) throw new Error(`rejected ${action.type} for ${enemyId}`);
    s = r.state;
    turns += 1;
    seconds += SECONDS[action.type];
    if (action.type === 'strike') strikes += 1;
    if (isOver(s)) break;
    s = enemyAct(s).state;
  }
  return { won: s.phase === 'victory', turns, minutes: seconds / 60, strikes, hpLeft: s.hero.hp, maxHp: s.hero.maxHp, enemyHp: s.enemy.maxHp };
}

function table() {
  const rows = [];
  for (const [id, e] of Object.entries(ENEMIES)) {
    for (const level of LEVELS) {
      for (const cls of CLASSES) {
        const lazy = play(id, level, cls, strikeOnly);
        const good = play(id, level, cls, sensible);
        rows.push({ enemy: id, boss: !!e.boss, level, cls, enemyHp: good.enemyHp, strikeHits: Math.ceil(good.enemyHp / (ABILITIES.strike.base + ABILITIES.strike.perLevel * level)), strikeOnlyWins: lazy.won, turns: good.turns, minutes: good.minutes, won: good.won, hpLeft: good.hpLeft, maxHp: good.maxHp });
      }
    }
  }
  return rows;
}

function outliers(rows) {
  const out = [];
  for (const r of rows) {
    const t = r.boss ? TARGETS.boss : TARGETS.normal;
    const min = Math.round(r.minutes * 10) / 10; // the estimate is rough; compare at one decimal
    if (t.mustWin && !r.won) out.push({ ...r, why: 'sensible player loses' });
    else if (min < t.minutes[0] || min > t.minutes[1]) out.push({ ...r, why: `${r.minutes.toFixed(1)} min outside ${t.minutes.join('-')}` });
  }
  return out;
}

module.exports = { table, outliers, TARGETS, play, sensible, strikeOnly };

if (require.main === module) {
  const rows = table();
  const pad = (v, n) => String(v).padEnd(n);
  console.log(pad('enemy', 24) + pad('lvl', 4) + pad('class', 8) + pad('hp', 5) + pad('strikes', 8) + pad('lazy', 6) + pad('turns', 6) + pad('min', 6) + pad('win', 5) + 'hp left');
  for (const r of rows) {
    console.log(pad(r.enemy, 24) + pad(r.level, 4) + pad(r.cls, 8) + pad(r.enemyHp, 5) + pad(r.strikeHits, 8) + pad(r.strikeOnlyWins ? 'win' : 'lose', 6) + pad(r.turns, 6) + pad(r.minutes.toFixed(1), 6) + pad(r.won ? 'yes' : 'NO', 5) + `${r.hpLeft}/${r.maxHp}`);
  }
  const bad = outliers(rows);
  console.log(`\n${rows.length} fights, ${bad.length} outside targets`);
  for (const b of bad) console.log(`  ${b.enemy} L${b.level} ${b.cls}: ${b.why}`);
}
