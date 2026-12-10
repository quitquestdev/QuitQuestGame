/**
 * The research summary: what a participant shares, built from the game state.
 *
 * Shared: bands and counts only (see docs/RESEARCH.md for the data
 * dictionary). NEVER shared: the hero's name, the quit date, money figures,
 * free text, the account ID, device identifiers, location or exact times.
 * Times are reduced to the ISO week the summary was made and to parts of
 * the day; durations to bands.
 *
 * Pure function, so the "See what is shared" view and the uploader show and
 * send exactly the same thing.
 */
const { RECORD_SCHEMA, CONSENT_VERSION, BANDS, DAY_PARTS } = require('./config');
const { ABILITY_ORDER } = require('../battle/data/abilities');

const DAY = 24 * 60 * 60 * 1000;

function band(value, table) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  for (const [lo, hi, label] of table) if (n >= lo && n <= hi) return label;
  return null;
}

function dayPart(hour) {
  for (const [lo, hi, label] of DAY_PARTS) if (hour >= lo && hour <= hi) return label;
  return null;
}

/** ISO week label, e.g. 2027-W15. */
function isoWeek(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / DAY + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

const zeroTactics = () => Object.fromEntries(ABILITY_ORDER.map((id) => [id, 0]));
const zeroParts = () => Object.fromEntries(DAY_PARTS.map(([, , l]) => [l, 0]));

/**
 * buildRecord({ userData, participantId, platform, now })
 * Returns the summary object, or null when there is nothing to describe yet.
 */
function buildRecord({ userData, participantId, platform = null, now = new Date() }) {
  if (!userData || !participantId) return null;
  const quit = Date.parse(userData.quitDate || '');
  const days = Number.isNaN(quit) ? null : Math.max(0, Math.floor((now.getTime() - quit) / DAY));
  const log = ((userData.history && userData.history.battles) || []).filter((b) => b && b.at);

  const cravings = { battles: log.length, urgeMode: 0, resisted: 0, lost: 0, left: 0 };
  const urgeByDayPart = zeroParts();
  const tacticsUsed = zeroTactics();
  const tacticsInResisted = zeroTactics();
  for (const b of log) {
    if (b.mode === 'urge') cravings.urgeMode += 1;
    if (b.result === 'win') cravings.resisted += 1;
    else if (b.result === 'loss') cravings.lost += 1;
    else cravings.left += 1;
    if (b.mode === 'urge' && Number.isInteger(b.hour)) {
      const p = dayPart(b.hour);
      if (p) urgeByDayPart[p] += 1;
    }
    for (const id of ABILITY_ORDER) {
      const n = Number((b.tactics || {})[id]) || 0;
      tacticsUsed[id] += n;
      if (b.result === 'win') tacticsInResisted[id] += n;
    }
  }

  // Cravings resisted in each of the last 8 weeks, oldest first (relative weeks, no dates).
  const weeklyResisted = [];
  for (let i = 7; i >= 0; i--) {
    const end = now.getTime() - i * 7 * DAY;
    const start = end - 7 * DAY;
    weeklyResisted.push(log.filter((b) => b.result === 'win' && Date.parse(b.at) > start && Date.parse(b.at) <= end).length);
  }

  const activities = {};
  for (const [k, v] of Object.entries(userData.activities || {})) activities[k] = Number(v) || 0;

  return {
    schema: RECORD_SCHEMA,
    consentVersion: CONSENT_VERSION,
    participant: participantId,
    week: isoWeek(now),
    platform: platform === 'ios' || platform === 'android' || platform === 'web' ? platform : null,
    smokeFreeDays: days === null ? null : band(days, BANDS.daysSmokeFree),
    cigarettesPerDayBefore: band(userData.cigarettesPerDay, BANDS.cigarettesPerDay),
    cravings,
    urgeByDayPart,
    tacticsUsed,
    tacticsInResisted,
    weeklyResisted,
    activities,
  };
}

module.exports = { buildRecord, band, dayPart, isoWeek };
