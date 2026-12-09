const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SAVE_KEY, BACKUP_KEY, CORRUPT_KEY, SAVE_VERSION, readSave, writeSave, captureSave, clearSave, parseSave } = require('../lib/save/saveGame');
const { deleteLocalData } = require('../lib/account/deleteAccount');

function memoryStorage(init = {}, { quotaOn = null } = {}) {
  const m = new Map(Object.entries(init));
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      if (quotaOn && quotaOn(k)) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      m.set(k, String(v));
    },
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i],
    get length() {
      return m.size;
    },
  };
}

const fixtureDir = path.join(__dirname, 'fixtures', 'saves');
const fixture = (name) => fs.readFileSync(path.join(fixtureDir, name), 'utf8');

test('every shipped save version in the fixtures loads through the migration chain', () => {
  const files = fs.readdirSync(fixtureDir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 2);
  for (const f of files) {
    const data = parseSave(fixture(f));
    assert.equal(data.version, SAVE_VERSION, f);
    assert.equal(typeof data.userData.heroName, 'string', f);
    assert.equal(typeof data.userData.cigarettesPerDay, 'number', f);
  }
});

test('v1 -> v2 fills missing counters, fixes typed-in numbers, closes pre-engine battles', () => {
  const d = parseSave(fixture('v1-legacy-battle.json'));
  assert.equal(d.userData.cigarettesPerDay, 15);
  assert.equal(d.userData.pricePerPack, 11.4);
  assert.equal(d.userData.activities.walks, 2);
  assert.equal(d.userData.activities.meditations, 0);
  assert.equal(d.userData.specialEvents.holidays, 0);
  assert.equal(d.userData.settings.dailyReminders, false); // kept
  assert.equal(d.userData.settings.notificationsEnabled, true); // filled
  assert.equal(d.battleState.inBattle, false);
  assert.equal(d.battleState.engine, null);
  assert.equal(d.battleState.battlesWon, 3); // counters kept
});

test('a v1 save with a live engine battle keeps it', () => {
  const raw = JSON.parse(fixture('v1-legacy-battle.json'));
  raw.battleState = { inBattle: true, engine: { v: 1, phase: 'player' } };
  const d = parseSave(JSON.stringify(raw));
  assert.equal(d.battleState.inBattle, true);
  assert.equal(d.battleState.engine.phase, 'player');
});

test('save round trip: second write keeps the first as the backup', () => {
  const s = memoryStorage();
  const first = JSON.parse(fixture('v2.json'));
  assert.deepEqual(writeSave(s, first), { ok: true });
  const second = { ...first, userData: { ...first.userData, totalExperience: 1300 } };
  assert.deepEqual(writeSave(s, second), { ok: true });
  assert.equal(JSON.parse(s.m.get(BACKUP_KEY)).userData.totalExperience, 1200);
  const r = readSave(s);
  assert.equal(r.status, 'ok');
  assert.equal(r.data.userData.totalExperience, 1300);
});

test('a truncated main save falls back to the backup and is kept aside', () => {
  const good = fixture('v2.json');
  const broken = good.slice(0, 40);
  const s = memoryStorage({ [SAVE_KEY]: broken, [BACKUP_KEY]: good });
  const r = readSave(s);
  assert.equal(r.status, 'backup');
  assert.equal(r.keptAside, true);
  assert.equal(r.data.userData.heroName, 'Ash');
  assert.equal(s.m.get(CORRUPT_KEY), broken);
});

test('a broken save never replaces a good backup', () => {
  const good = fixture('v2.json');
  const s = memoryStorage({ [SAVE_KEY]: '{"version": 2, "gam', [BACKUP_KEY]: good });
  writeSave(s, JSON.parse(good));
  assert.equal(s.m.get(BACKUP_KEY), good);
});

test('a save from a newer build is refused, not half-loaded', () => {
  const raw = JSON.stringify({ ...JSON.parse(fixture('v2.json')), version: SAVE_VERSION + 1 });
  const s = memoryStorage({ [SAVE_KEY]: raw });
  const r = readSave(s);
  assert.equal(r.status, 'newer');
  assert.equal(r.data, null);
  assert.equal(s.m.get(SAVE_KEY), raw); // untouched
});

test('a save that validates badly is treated as unreadable', () => {
  const bad = JSON.stringify({ version: 2, gameState: 'playing', userData: { heroName: 'X', quitDate: 'not a date', achievements: [], storyProgress: [] } });
  const r = readSave(memoryStorage({ [SAVE_KEY]: bad }));
  assert.equal(r.status, 'corrupt');
  assert.equal(r.keptAside, true);
});

test('when storage is full the unreadable save is reported as not kept aside', () => {
  const s = memoryStorage({ [SAVE_KEY]: 'garbage' }, { quotaOn: (k) => k === CORRUPT_KEY });
  const r = readSave(s);
  assert.equal(r.status, 'corrupt');
  assert.equal(r.keptAside, false);
});

test('quota errors on write are reported', () => {
  const s = memoryStorage({}, { quotaOn: (k) => k === SAVE_KEY });
  assert.deepEqual(writeSave(s, { version: 2 }), { ok: false, code: 'quota' });
});

test('nothing saved yet', () => {
  assert.equal(readSave(memoryStorage()).status, 'none');
  assert.equal(readSave(null).status, 'none');
});

test('captureSave stamps the version', () => {
  const doc = captureSave({ gameState: 'playing', userData: {}, battleState: null, storyChapter: 0, unlockedStoryDays: [] }, new Date('2026-12-09T00:00:00Z'));
  assert.equal(doc.version, SAVE_VERSION);
  assert.equal(doc.lastSaved, '2026-12-09T00:00:00.000Z');
});

test('reset progress and delete my data both remove the backup and the kept-aside copy', () => {
  const init = { [SAVE_KEY]: '{}', [BACKUP_KEY]: '{}', [CORRUPT_KEY]: 'x', unrelated: 'keep' };
  const a = memoryStorage(init);
  clearSave(a);
  assert.deepEqual([...a.m.keys()], ['unrelated']);
  const b = memoryStorage(init);
  deleteLocalData(b);
  assert.deepEqual([...b.m.keys()], ['unrelated']);
});
