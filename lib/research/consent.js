/**
 * Research consent, stored on the device under its own key (not in the game
 * save), so Reset Progress does not lose track of a participant who may
 * need their data deleted.
 *
 * State: {
 *   status: 'unset' | 'in' | 'out',
 *   version,          consent version agreed to (status 'in')
 *   at,               when the choice was made (ISO)
 *   participantId,    random ID for this participation; never the account ID
 *   lastSubmittedAt,  last summary sent (ISO)
 *   pendingDelete,    a participant ID whose server-side deletion has not
 *                     been confirmed yet; retried until it is
 * }
 *
 * Off by default. Nothing is shared unless status is 'in' at the current
 * CONSENT_VERSION.
 */
const { CONSENT_VERSION, STORAGE_KEY } = require('./config');

const UNSET = Object.freeze({ status: 'unset', version: null, at: null, participantId: null, lastSubmittedAt: null, pendingDelete: null });

function readConsent(storage) {
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return { ...UNSET };
    const v = JSON.parse(raw);
    if (!v || typeof v !== 'object' || !['unset', 'in', 'out'].includes(v.status)) return { ...UNSET };
    return { ...UNSET, ...v };
  } catch (e) {
    return { ...UNSET };
  }
}

function writeConsent(storage, state) {
  try {
    if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    /* storage full: the choice is still applied for this session */
  }
  return state;
}

function randomId() {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  if (c && typeof c.getRandomValues === 'function') {
    const b = c.getRandomValues(new Uint8Array(16));
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }
  throw new Error('no secure random source');
}

/** Sharing is on only with consent to the current version. */
const isSharing = (s) => !!s && s.status === 'in' && s.version === CONSENT_VERSION && !!s.participantId;

/** Agreed to an older version: show the updated consent, share nothing meanwhile. */
const needsReconsent = (s) => !!s && s.status === 'in' && s.version !== CONSENT_VERSION;

/** Join. Requires the age confirmation. A fresh participant ID every time. */
function optIn(storage, { ageConfirmed, now = new Date(), newId = randomId } = {}) {
  if (!ageConfirmed) throw new Error('age confirmation required');
  const prev = readConsent(storage);
  const keepId = prev.status === 'in' && prev.participantId ? prev.participantId : null; // re-consent keeps the same participant
  return writeConsent(storage, { ...prev, status: 'in', version: CONSENT_VERSION, at: now.toISOString(), participantId: keepId || newId(), lastSubmittedAt: keepId ? prev.lastSubmittedAt : null });
}

/** Decline without having joined. */
function decline(storage, { now = new Date() } = {}) {
  const prev = readConsent(storage);
  if (prev.status === 'in') return leave(storage, { now });
  return writeConsent(storage, { ...prev, status: 'out', version: null, at: now.toISOString() });
}

/**
 * Leave: stop sharing at once and mark this participant's data for deletion.
 * The caller then asks the uploader to delete it and calls
 * confirmDeleted() once the server has done so.
 */
function leave(storage, { now = new Date() } = {}) {
  const prev = readConsent(storage);
  const pending = prev.participantId || prev.pendingDelete || null;
  return writeConsent(storage, { ...UNSET, status: 'out', at: now.toISOString(), pendingDelete: pending });
}

function confirmDeleted(storage) {
  const prev = readConsent(storage);
  return writeConsent(storage, { ...prev, pendingDelete: null });
}

function markSubmitted(storage, now = new Date()) {
  const prev = readConsent(storage);
  return writeConsent(storage, { ...prev, lastSubmittedAt: now.toISOString() });
}

module.exports = { readConsent, isSharing, needsReconsent, optIn, decline, leave, confirmDeleted, markSubmitted, UNSET };
