'use client';

/**
 * The opt-in research programme for the game screen: consent state, the
 * daily summary upload, leaving (with deletion), and the preview of exactly
 * what is shared.
 *
 * The uploader decides whether the programme exists at all:
 *   - production web: no server, so `available` is false and nothing shows
 *   - development and preview builds: an in-memory test uploader, so the
 *     flow can be reviewed (nothing leaves the device)
 *   - mobile apps: a server-side uploader, added with the Expo port
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readConsent, isSharing, needsReconsent, optIn, decline as declineConsent, leave as leaveConsent, confirmDeleted, markSubmitted } from '../../lib/research/consent';
import { buildRecord } from '../../lib/research/record';
import { createUnavailableUploader, createMemoryUploader } from '../../lib/research/uploader';
import { SUBMIT_EVERY_MS } from '../../lib/research/config';

let sharedUploader = null;
function defaultUploader() {
  if (!sharedUploader) {
    sharedUploader = process.env.QQ_DEV_TOOLS === 'true' ? Object.assign(createMemoryUploader(), { test: true }) : createUnavailableUploader();
  }
  return sharedUploader;
}

const storageOrNull = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch (e) {
    return null;
  }
};

const platformName = () => (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android' ? process.env.EXPO_OS : 'web');

export default function useResearch({ userData, active, uploader: given = null }) {
  const uploader = given || defaultUploader();
  const [consent, setConsent] = useState(() => ({ status: 'unset' }));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const sending = useRef(false);

  // Read the stored choice after mount (localStorage is not there during the server render).
  useEffect(() => {
    setConsent(readConsent(storageOrNull()));
  }, []);

  // A deletion that did not go through earlier is retried on launch.
  useEffect(() => {
    if (!uploader.available || !consent.pendingDelete) return;
    uploader
      .withdraw(consent.pendingDelete)
      .then(() => setConsent(confirmDeleted(storageOrNull())))
      .catch(() => {});
  }, [uploader, consent.pendingDelete]);

  // The daily summary, while sharing and the game is running.
  useEffect(() => {
    if (!active || !uploader.available || !isSharing(consent) || sending.current) return;
    const last = Date.parse(consent.lastSubmittedAt || '');
    if (!Number.isNaN(last) && Date.now() - last < SUBMIT_EVERY_MS) return;
    const record = buildRecord({ userData, participantId: consent.participantId, platform: platformName() });
    if (!record) return;
    sending.current = true;
    uploader
      .submit(record)
      .then(() => setConsent(markSubmitted(storageOrNull())))
      .catch(() => {}) // offline: tried again next time
      .finally(() => {
        sending.current = false;
      });
  }, [active, uploader, consent, userData]);

  const join = useCallback((ageConfirmed) => {
    setNote('');
    setConsent(optIn(storageOrNull(), { ageConfirmed }));
    setNote('Thank you for joining. You can leave at any time.');
  }, []);

  const decline = useCallback(() => {
    setNote('');
    setConsent(declineConsent(storageOrNull()));
  }, []);

  /** Leave: sharing stops at once; the server copy is deleted (retried until it is). */
  const leave = useCallback(async () => {
    setBusy(true);
    const s = leaveConsent(storageOrNull());
    setConsent(s);
    try {
      if (uploader.available && s.pendingDelete) {
        await uploader.withdraw(s.pendingDelete);
        setConsent(confirmDeleted(storageOrNull()));
      }
      setNote('You have left the research programme and your research data has been deleted.');
    } catch (e) {
      setNote('You have left the research programme. Your research data will be deleted as soon as the app is back online.');
    } finally {
      setBusy(false);
    }
  }, [uploader]);

  /**
   * Before Delete My Data wipes the device: ask the server to delete this
   * participant's data. Returns the participant ID still to delete, or null.
   * Never takes longer than `timeoutMs`.
   */
  const withdrawBeforeDelete = useCallback(
    async (timeoutMs = 5000) => {
      const s = readConsent(storageOrNull());
      const id = s.participantId || s.pendingDelete;
      if (!id || !uploader.available) return null;
      try {
        await Promise.race([uploader.withdraw(id), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), timeoutMs))]);
        return null;
      } catch (e) {
        return id;
      }
    },
    [uploader],
  );

  const preview = useMemo(
    () => buildRecord({ userData, participantId: consent.participantId || 'random-id-made-when-you-join', platform: platformName() }),
    [userData, consent.participantId],
  );

  return {
    available: !!uploader.available,
    testMode: !!uploader.test,
    consent,
    sharing: isSharing(consent),
    needsReconsent: needsReconsent(consent),
    busy,
    note,
    preview,
    join,
    decline,
    leave,
    withdrawBeforeDelete,
  };
}
