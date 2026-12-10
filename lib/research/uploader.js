/**
 * Where research summaries go. Screens and the sync hook only use this small
 * interface:
 *
 *   { available, submit(record) -> Promise, withdraw(participantId) -> Promise }
 *
 * - submit replaces the participant's previous summary (one current summary
 *   per participant, keyed by the random participant ID).
 * - withdraw deletes everything stored for that participant ID.
 *
 * The web app has no server, so it uses the unavailable uploader and the
 * programme stays hidden. The mobile apps add a server-side uploader (for
 * example a Firestore collection keyed by participant ID with no account ID
 * or IP address stored); see docs/RESEARCH.md for its requirements.
 */
function createUnavailableUploader() {
  return {
    available: false,
    submit: async () => {
      throw Object.assign(new Error('unavailable'), { code: 'unavailable' });
    },
    withdraw: async () => {
      throw Object.assign(new Error('unavailable'), { code: 'unavailable' });
    },
  };
}

/** DEV and tests: keeps summaries in memory so the flow can be tried end to end. */
function createMemoryUploader({ fail = false } = {}) {
  const records = new Map();
  return {
    available: true,
    records,
    async submit(record) {
      if (fail) throw Object.assign(new Error('network'), { code: 'network' });
      records.set(record.participant, record);
    },
    async withdraw(participantId) {
      if (fail) throw Object.assign(new Error('network'), { code: 'network' });
      records.delete(participantId);
    },
  };
}

module.exports = { createUnavailableUploader, createMemoryUploader };
