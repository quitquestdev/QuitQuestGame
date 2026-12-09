/**
 * Saved progress: versioned, migrated step by step, validated, with a backup.
 *
 * The whole game is one JSON document under SAVE_KEY. Every save carries an
 * integer `version`. Loading parses it, refuses a save written by a newer
 * build, runs each migration in order (v1 -> v2 -> ...), validates the
 * result and only then hands it to the game. If the main save cannot be
 * read, the previous good save (BACKUP_KEY) is used instead and the player
 * is told.
 *
 * Writes: localStorage.setItem replaces one key in a single step, so a
 * half-written save cannot happen the way it can with files. What can go
 * wrong is a bad value reaching storage (a bug, a hand-edited save, storage
 * cleared halfway by the browser) or a quota error. So before each write the
 * current save is copied to BACKUP_KEY, but only when it still loads; a
 * broken save never replaces a good backup.
 *
 * A save that cannot be read at all is moved to CORRUPT_KEY rather than
 * thrown away, so a fix in a later build can still recover it.
 *
 * Migrations are pure functions and are kept forever: deleting one strands
 * every save of that version. Add a fixture to tests/fixtures/saves for each
 * new version.
 */

const SAVE_KEY = 'quitQuestData';
const BACKUP_KEY = 'quitQuestData.bak';
const CORRUPT_KEY = 'quitQuestData.corrupt';
const SAVE_VERSION = 2;

const DEFAULT_ACTIVITIES = {
  walks: 0,
  exercises: 0,
  meditations: 0,
  waterDrinks: 0,
  breathingExercises: 0,
  socialCalls: 0,
  hobbies: 0,
  healthyMeals: 0,
};

const DEFAULT_SPECIAL_EVENTS = {
  weekends: 0,
  parties: 0,
  stressfulDays: 0,
  morningSkips: 0,
  nightSkips: 0,
  coffeeWithout: 0,
  drivingWithout: 0,
  holidays: 0,
};

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, fallback) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
};

/**
 * v1 (saves from before versioning, no `version` field) -> v2.
 * - Fills counters and settings that older builds did not write, so the game
 *   never reads `undefined` from a long-lived save.
 * - Numbers typed into the setup form were sometimes stored as strings.
 * - A battle saved before the battle engine existed is closed (its counters
 *   are kept). This used to be done inline when loading.
 */
function migrate1to2(d) {
  const out = { ...d };
  if (isObj(out.userData)) {
    const u = { ...out.userData };
    u.cigarettesPerDay = num(u.cigarettesPerDay, 20);
    u.pricePerPack = num(u.pricePerPack, 12.5);
    u.totalExperience = num(u.totalExperience, 0);
    u.battlesWon = num(u.battlesWon, 0);
    u.cravingsDefeated = num(u.cravingsDefeated, 0);
    u.currentStreak = num(u.currentStreak, 0);
    u.longestStreak = num(u.longestStreak, 0);
    u.achievements = Array.isArray(u.achievements) ? u.achievements : [];
    u.storyProgress = Array.isArray(u.storyProgress) ? u.storyProgress : [];
    u.activities = { ...DEFAULT_ACTIVITIES, ...(isObj(u.activities) ? u.activities : {}) };
    u.specialEvents = { ...DEFAULT_SPECIAL_EVENTS, ...(isObj(u.specialEvents) ? u.specialEvents : {}) };
    u.settings = { dailyReminders: true, notificationsEnabled: true, ...(isObj(u.settings) ? u.settings : {}) };
    out.userData = u;
  }
  if (isObj(out.battleState)) {
    const b = out.battleState;
    if (!(b.engine && b.engine.v)) out.battleState = { ...b, inBattle: false, engine: null, result: null };
  }
  return out;
}

const MIGRATIONS = { 1: migrate1to2 };

/** Throws with a short reason when the shape is not something the game can run. */
function validate(d) {
  if (!isObj(d)) throw new Error('not an object');
  if (d.gameState !== undefined && d.gameState !== 'setup' && d.gameState !== 'playing') throw new Error('bad gameState');
  if (d.userData !== undefined) {
    const u = d.userData;
    if (!isObj(u)) throw new Error('bad userData');
    if (typeof u.heroName !== 'string') throw new Error('bad heroName');
    if (d.gameState === 'playing') {
      if (!u.heroName) throw new Error('missing heroName');
      if (!u.quitDate || Number.isNaN(new Date(u.quitDate).getTime())) throw new Error('bad quitDate');
    }
    if (!Array.isArray(u.achievements) || !Array.isArray(u.storyProgress)) throw new Error('bad lists');
  }
  if (d.battleState !== undefined && d.battleState !== null && !isObj(d.battleState)) throw new Error('bad battleState');
  if (d.unlockedStoryDays !== undefined && !Array.isArray(d.unlockedStoryDays)) throw new Error('bad unlockedStoryDays');
  return d;
}

class NewerSaveError extends Error {
  constructor(version) {
    super(`save version ${version} is newer than ${SAVE_VERSION}`);
    this.version = version;
  }
}

/** Parse, version-check, migrate and validate one raw string. Throws on any problem. */
function parseSave(raw) {
  let data = JSON.parse(raw);
  if (!isObj(data)) throw new Error('not an object');
  let v = data.version === undefined ? 1 : Number(data.version);
  if (!Number.isInteger(v) || v < 1) throw new Error('bad version');
  if (v > SAVE_VERSION) throw new NewerSaveError(v);
  while (v < SAVE_VERSION) {
    data = MIGRATIONS[v](data);
    v += 1;
    data.version = v;
  }
  return validate(data);
}

const safeGet = (storage, key) => {
  try {
    return storage.getItem(key);
  } catch (e) {
    return null;
  }
};

/**
 * Read the save. Returns { status, data, version? }:
 *   'none'      nothing saved yet
 *   'ok'        the main save loaded (migrated if it was older)
 *   'backup'    the main save was unreadable; the previous good save loaded
 *               and the unreadable one was set aside under CORRUPT_KEY
 *   'newer'     written by a newer build: nothing loaded, and the caller must
 *               not save over it this session
 *   'corrupt'   neither save could be read; set aside under CORRUPT_KEY
 *
 * For 'backup' and 'corrupt', keptAside says whether the unreadable save was
 * copied to CORRUPT_KEY. When it was not (storage full), the caller must not
 * save over it.
 */
function readSave(storage) {
  if (!storage) return { status: 'none', data: null };
  const raw = safeGet(storage, SAVE_KEY);
  if (raw === null || raw === undefined) return { status: 'none', data: null };
  try {
    return { status: 'ok', data: parseSave(raw) };
  } catch (err) {
    if (err instanceof NewerSaveError) return { status: 'newer', data: null, version: err.version };
    let keptAside = false;
    try {
      storage.setItem(CORRUPT_KEY, raw);
      keptAside = true;
    } catch (e) {
      /* storage full: the caller must not save over the unreadable save */
    }
    const bak = safeGet(storage, BACKUP_KEY);
    if (bak) {
      try {
        return { status: 'backup', data: parseSave(bak), keptAside };
      } catch (e) {
        /* fall through */
      }
    }
    return { status: 'corrupt', data: null, keptAside };
  }
}

/** Build the document the game stores. */
function captureSave({ gameState, userData, battleState, storyChapter, unlockedStoryDays }, now = new Date()) {
  return { version: SAVE_VERSION, gameState, userData, battleState, storyChapter, unlockedStoryDays, lastSaved: now.toISOString() };
}

/**
 * Write the save, keeping the current one as the backup when it still loads.
 * Returns { ok: true } or { ok: false, code: 'quota' | 'failed' }.
 */
function writeSave(storage, doc) {
  if (!storage) return { ok: false, code: 'failed' };
  let next;
  try {
    next = JSON.stringify(doc);
  } catch (e) {
    return { ok: false, code: 'failed' };
  }
  const current = safeGet(storage, SAVE_KEY);
  if (current && current !== next) {
    try {
      parseSave(current);
      storage.setItem(BACKUP_KEY, current);
    } catch (e) {
      /* the current save is unreadable or newer: never let it replace the backup */
    }
  }
  try {
    storage.setItem(SAVE_KEY, next);
    return { ok: true };
  } catch (e) {
    const quota = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    return { ok: false, code: quota ? 'quota' : 'failed' };
  }
}

/** Remove the save, its backup and any set-aside copy (Reset Progress). */
function clearSave(storage) {
  if (!storage) return;
  for (const k of [SAVE_KEY, BACKUP_KEY, CORRUPT_KEY]) {
    try {
      storage.removeItem(k);
    } catch (e) {
      /* ignore */
    }
  }
}

module.exports = {
  SAVE_KEY,
  BACKUP_KEY,
  CORRUPT_KEY,
  SAVE_VERSION,
  MIGRATIONS,
  parseSave,
  readSave,
  writeSave,
  captureSave,
  clearSave,
  validate,
  NewerSaveError,
};
