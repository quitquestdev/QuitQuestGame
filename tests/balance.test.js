const test = require('node:test');
const assert = require('node:assert/strict');
const { table, outliers, play, strikeOnly } = require('../scripts/balance/simulate');

const rows = table();

test('every fight, at every knight level and class, stays inside its length target', () => {
  const bad = outliers(rows);
  assert.deepEqual(bad.map((b) => `${b.enemy} L${b.level} ${b.cls}: ${b.why}`), []);
});

test('a player who reads the telegraph beats every enemy, the boss included', () => {
  for (const r of rows) assert.ok(r.won, `${r.enemy} L${r.level} ${r.cls}`);
});

test('the boss asks for more than Strike: strike-only play does not beat it', () => {
  for (const level of [1, 3, 5]) assert.equal(play('nicotine_lord', level, 'warrior', strikeOnly).won, false);
});

test('no normal fight is a one-shot or a slog in Strike hits', () => {
  for (const r of rows.filter((x) => !x.boss)) assert.ok(r.strikeHits >= 5 && r.strikeHits <= 12, `${r.enemy} L${r.level}: ${r.strikeHits}`);
});
