# Opt-in research programme

Players can choose to share a de-identified summary of how they handle
cravings, for health research on quitting smoking. The summaries may be
licensed, for a fee, to health research organisations only. This document is
the design and the checklist to clear before the programme opens.

**Status:** the consent flow, the summary, deletion and tests are built. No
research server exists yet, so the programme is hidden in the production web
app. It appears in development and preview builds with a test uploader that
keeps everything on the device. It opens for real when the mobile apps add a
research uploader and the legal checklist below is done.

## Principles

- **Off by default.** Nothing is shared until the player joins.
- **Separate and free.** Joining never affects Premium or any free feature,
  and the game never asks during battles, Urge Mode or results. The only way
  in is Hero tab > Research (optional).
- **Equal choice.** Join and No thanks carry the same weight, and nothing is
  pre-selected. Joining requires confirming the player is 18 or older.
- **Show, then share.** "See exactly what is shared" renders the summary the
  app would send, built by the same function the uploader uses.
- **Leave any time.** Leaving stops sharing at once and deletes the server
  copy. If the device is offline, only the random research ID is kept, and
  the deletion is retried on the next launch until it succeeds. Delete My
  Data does the same.
- **Research buyers only.** Licensed to universities, public-health bodies and
  quit programmes under contracts that forbid re-identification, onward
  transfer and any advertising or marketing use. Never sold to advertisers or
  data brokers.

## Code

| File | What it does |
|---|---|
| `lib/research/config.js` | Consent version, record schema, bands, upload interval |
| `lib/research/copy.js` | The consent text (the single place it lives) |
| `lib/research/consent.js` | Consent state on the device (`qq.research`), join, decline, leave |
| `lib/research/record.js` | Builds the summary from the game state |
| `lib/research/uploader.js` | Uploader interface; unavailable (web) and in-memory (dev, tests) versions |
| `components/research/useResearch.js` | Consent state, the daily upload, leaving, deletion retries |
| `components/research/ResearchScreen.jsx` | The consent screen |
| `tests/research.test.js` | Consent rules, what is and is not in the summary, deletion |

The battle log now also records, per battle, the local hour, whether it was
Urge Mode, the number of turns and how often each ability was used. This
stays on the device unless the player joins, and only reaches the summary as
counts.

**Changing what is shared or the consent text:** edit `record.js` or
`copy.js`, bump `CONSENT_VERSION` in `config.js`, and update the data
dictionary below. Participants on an older version stop sharing until they
agree to the new one.

## Data dictionary (record schema 1)

One current summary per participant, replaced at most once a day.

| Field | Content |
|---|---|
| `schema`, `consentVersion` | Versions of the record format and of the consent agreed to |
| `participant` | Random ID made on joining; a new one after leaving and rejoining. Never the account ID |
| `week` | ISO week the summary was made (for example `2027-W15`), never a date |
| `platform` | `ios`, `android` or `web` |
| `smokeFreeDays` | Band: 0-6, 7-29, 30-89, 90-179, 180-364, 365+ |
| `cigarettesPerDayBefore` | Band: 1-5, 6-10, 11-20, 21-30, 31+ |
| `cravings` | Counts: battles, Urge Mode battles, resisted, lost, left |
| `urgeByDayPart` | Urge Mode battles per 4-hour part of the local day |
| `tacticsUsed`, `tacticsInResisted` | Times each ability was used, overall and in battles won |
| `weeklyResisted` | Cravings resisted in each of the last 8 weeks (relative, no dates) |
| `activities` | Counts of logged activities (walks, water, and so on) |

**Never shared:** hero name, quit date, pack price and money saved, typed
text, account or email, device and advertising identifiers, location, IP
address, exact times.

## Requirements for the research server (mobile apps)

- Store one document per participant ID (for example a Firestore collection
  `research_summaries/{participantId}`), with no account ID, IP address or
  device identifier stored alongside it.
- `withdraw(participantId)` deletes that document and any queued copies.
- Restrict reads to the export job. Players can write only their own
  participant document.
- Exports for licensees are **aggregated**: suppress any cell describing
  fewer than 10 participants, and never export participant IDs.
- Keep a log of each export: licensee, date, contract and fields.

## Legal and store checklist (before opening)

Have a lawyer review all of this. The points below are what to raise, not
legal advice.

- **Ethics review.** App Store guideline 5.1.3 requires apps doing
  health-related research with people to get approval from an independent
  ethics review board, and to collect consent covering nature, purpose and
  duration; procedures, risks and benefits; confidentiality and data
  sharing; a contact; and withdrawal. `copy.js` covers these points; the
  contact comes from `NEXT_PUBLIC_QQ_RESEARCH_CONTACT` /
  `EXPO_PUBLIC_QQ_RESEARCH_CONTACT`.
- **Google Play.** User Data and Health apps policies: confirm that
  licensing de-identified, consented research data is allowed, and declare
  it in the Data safety form.
- **Washington My Health My Data Act and similar state laws.** Selling
  consumer health data needs a separate, signed authorization with set
  contents (including who buys it and an expiry date). Decide whether the
  in-app consent meets this, or whether residents of those states need a
  separate flow.
- **California (CCPA/CPRA).** Licensing for a fee can count as a "sale":
  privacy-policy disclosures and opt-out rights apply.
- **EU and UK (GDPR).** Health data needs explicit consent, a data
  protection impact assessment and a lawful basis for transfers to
  licensees.
- **Privacy policy and store privacy labels** updated to describe the
  programme before it opens.
- **Licensee contracts:** research use only; no re-identification; no
  onward transfer; no advertising or marketing; deletion on request; security
  standards.
