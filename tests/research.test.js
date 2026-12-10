const test = require('node:test');
const assert = require('node:assert/strict');
const { readConsent, isSharing, needsReconsent, optIn, decline, leave, confirmDeleted, markSubmitted } = require('../lib/research/consent');
const { buildRecord, band, dayPart, isoWeek } = require('../lib/research/record');
const { createMemoryUploader, createUnavailableUploader } = require('../lib/research/uploader');
const { CONSENT_VERSION, STORAGE_KEY, BANDS } = require('../lib/research/config');
const { RESEARCH_COPY } = require('../lib/research/copy');
const { deleteLocalData } = require('../lib/account/deleteAccount');
const { playerAct, createBattle } = require('../lib/battle/engine');

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i], get length() { return m.size; } };
}

const NOW = new Date('2027-04-14T12:00:00Z');
const userData = {
  heroName: 'Ser Secret Name',
  quitDate: '2027-02-01',
  cigarettesPerDay: 18,
  pricePerPack: 13.4,
  activities: { walks: 4, waterDrinks: 9 },
  history: {
    battles: [
      { at: '2027-04-10T07:10:00Z', hour: 7, mode: 'urge', result: 'win', tier: 'urge', tactics: { delay: 1, strike: 3 } },
      { at: '2027-04-11T21:30:00Z', hour: 21, mode: 'urge', result: 'fled', tier: 'urge', tactics: { breathe: 1 } },
      { at: '2027-04-12T13:00:00Z', hour: 13, mode: 'practice', result: 'win', tier: 'mild', tactics: { strike: 5 } },
      { at: '2027-03-01T10:00:00Z', tier: 'mild', result: 'loss', enemyId: 'smoke_wraith' }, // older entry without the new fields
    ],
  },
};

test('off by default: nothing is shared until the player joins', () => {
  const s = readConsent(memoryStorage());
  assert.equal(s.status, 'unset');
  assert.equal(isSharing(s), false);
});

test('joining needs the age confirmation and makes a random research ID', () => {
  const st = memoryStorage();
  assert.throws(() => optIn(st, { ageConfirmed: false }));
  const s = optIn(st, { ageConfirmed: true, now: NOW, newId: () => 'rid-1' });
  assert.equal(s.status, 'in');
  assert.equal(s.version, CONSENT_VERSION);
  assert.equal(s.participantId, 'rid-1');
  assert.equal(isSharing(readConsent(st)), true);
});

test('a consent to an older version pauses sharing until the player agrees again, keeping the same ID', () => {
  const st = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ status: 'in', version: CONSENT_VERSION - 1, participantId: 'rid-old' }) });
  const s = readConsent(st);
  assert.equal(isSharing(s), false);
  assert.equal(needsReconsent(s), true);
  assert.equal(optIn(st, { ageConfirmed: true, newId: () => 'rid-new' }).participantId, 'rid-old');
});

test('leaving stops sharing at once and keeps only the ID still to delete, until deletion is confirmed', () => {
  const st = memoryStorage();
  optIn(st, { ageConfirmed: true, newId: () => 'rid-2' });
  const s = leave(st);
  assert.equal(isSharing(s), false);
  assert.equal(s.participantId, null);
  assert.equal(s.pendingDelete, 'rid-2');
  assert.equal(confirmDeleted(st).pendingDelete, null);
});

test('rejoining after leaving uses a new research ID', () => {
  const st = memoryStorage();
  optIn(st, { ageConfirmed: true, newId: () => 'rid-a' });
  leave(st);
  assert.equal(optIn(st, { ageConfirmed: true, newId: () => 'rid-b' }).participantId, 'rid-b');
});

test('declining records the choice and shares nothing', () => {
  const st = memoryStorage();
  const s = decline(st);
  assert.equal(s.status, 'out');
  assert.equal(isSharing(s), false);
});

test('the summary never contains the name, quit date, money, account or exact times', () => {
  const r = buildRecord({ userData, participantId: 'rid-1', platform: 'ios', now: NOW });
  const text = JSON.stringify(r);
  assert.ok(!text.includes('Ser Secret Name'));
  assert.ok(!text.includes('2027-02-01'));
  assert.ok(!text.includes('13.4'));
  assert.ok(!/\d{4}-\d{2}-\d{2}T/.test(text), 'no timestamps');
  for (const k of ['heroName', 'quitDate', 'pricePerPack', 'email', 'uid', 'userId', 'at']) assert.ok(!(k in r), k);
});

test('the summary uses bands and counts', () => {
  const r = buildRecord({ userData, participantId: 'rid-1', platform: 'ios', now: NOW });
  assert.equal(r.smokeFreeDays, '30-89');
  assert.equal(r.cigarettesPerDayBefore, '11-20');
  assert.deepEqual(r.cravings, { battles: 4, urgeMode: 2, resisted: 2, lost: 1, left: 1 });
  assert.equal(r.urgeByDayPart.early_morning, 1);
  assert.equal(r.urgeByDayPart.late_evening, 1);
  assert.equal(r.urgeByDayPart.afternoon, 0); // practice battles are not cravings
  assert.equal(r.tacticsUsed.strike, 8);
  assert.equal(r.tacticsInResisted.delay, 1);
  assert.equal(r.tacticsInResisted.breathe, 0);
  assert.equal(r.weeklyResisted.length, 8);
  assert.equal(r.weeklyResisted[7], 2);
  assert.equal(r.week, '2027-W15');
  assert.equal(r.platform, 'ios');
  assert.equal(r.consentVersion, CONSENT_VERSION);
});

test('bands and parts of the day cover every value', () => {
  for (let d = 0; d < 800; d++) assert.ok(band(d, BANDS.daysSmokeFree), `day ${d}`);
  for (let c = 0; c < 80; c++) assert.ok(band(c, BANDS.cigarettesPerDay), `cpd ${c}`);
  for (let h = 0; h < 24; h++) assert.ok(dayPart(h), `hour ${h}`);
  assert.equal(isoWeek(new Date('2027-01-01T12:00:00Z')), '2026-W53');
});

test('uploader: one current summary per research ID, and withdrawal deletes it', async () => {
  const up = createMemoryUploader();
  const r1 = buildRecord({ userData, participantId: 'rid-1', now: NOW });
  await up.submit(r1);
  await up.submit({ ...r1, week: '2027-W16' });
  assert.equal(up.records.size, 1);
  await up.withdraw('rid-1');
  assert.equal(up.records.size, 0);
  assert.equal(createUnavailableUploader().available, false);
});

test('markSubmitted records when the last summary went out', () => {
  const st = memoryStorage();
  optIn(st, { ageConfirmed: true, newId: () => 'rid' });
  assert.equal(markSubmitted(st, NOW).lastSubmittedAt, NOW.toISOString());
});

test('Delete My Data removes the research choice too', () => {
  const st = memoryStorage({ [STORAGE_KEY]: '{"status":"in"}', keep: '1' });
  deleteLocalData(st);
  assert.deepEqual([...st.m.keys()], ['keep']);
});

test('the consent text covers what research consents must include, and makes no health promises', () => {
  const headings = RESEARCH_COPY.sections.map((s) => s.heading);
  for (const h of ['What it is', 'How long', 'What is shared', 'What is never shared', 'Who it goes to', 'Risks and benefits', 'Leaving']) assert.ok(headings.includes(h), h);
  const all = JSON.stringify(RESEARCH_COPY).toLowerCase();
  assert.ok(all.includes('fee'), 'licensing for a fee is disclosed');
  assert.ok(all.includes('18'), 'age confirmation');
  for (const w of ['cure', 'treat', 'guarantee']) assert.ok(!new RegExp(`\\b${w}`).test(all), w);
});

test('the battle engine counts each tactic used', () => {
  let s = createBattle({ enemyId: 'smoke_wraith', level: 1 });
  s = playerAct(s, { type: 'strike' }).state;
  assert.deepEqual(s.used, { strike: 1 });
});
