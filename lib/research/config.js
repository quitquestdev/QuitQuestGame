/**
 * Opt-in research programme: settings in one place.
 *
 * CONSENT_VERSION: bump whenever the consent text (./copy.js) or what is
 * shared (./record.js) changes in a way a participant should agree to again.
 * Participants who agreed to an older version stop sharing until they agree
 * to the new one.
 */
const CONSENT_VERSION = 1;
const RECORD_SCHEMA = 1;
const STORAGE_KEY = 'qq.research';
const SUBMIT_EVERY_MS = 24 * 60 * 60 * 1000; // at most one summary a day
const MIN_AGE = 18;

/** Bands instead of exact values, so a summary does not single anyone out. */
const BANDS = {
  daysSmokeFree: [
    [0, 6, '0-6'],
    [7, 29, '7-29'],
    [30, 89, '30-89'],
    [90, 179, '90-179'],
    [180, 364, '180-364'],
    [365, Infinity, '365+'],
  ],
  cigarettesPerDay: [
    [0, 5, '1-5'],
    [6, 10, '6-10'],
    [11, 20, '11-20'],
    [21, 30, '21-30'],
    [31, Infinity, '31+'],
  ],
};

/** Local hours -> part of the day (4-hour blocks). */
const DAY_PARTS = [
  [0, 3, 'night'],
  [4, 7, 'early_morning'],
  [8, 11, 'morning'],
  [12, 15, 'afternoon'],
  [16, 19, 'evening'],
  [20, 23, 'late_evening'],
];

module.exports = { CONSENT_VERSION, RECORD_SCHEMA, STORAGE_KEY, SUBMIT_EVERY_MS, MIN_AGE, BANDS, DAY_PARTS };
