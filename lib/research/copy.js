/**
 * The research consent text. Plain language, and the single place it lives,
 * so it can be reviewed (and changed by a lawyer) without touching code.
 * Bump CONSENT_VERSION in ./config.js whenever the meaning changes.
 *
 * Covers what app-store research rules ask a consent to include: nature,
 * purpose and duration; what taking part involves; risks and benefits;
 * confidentiality and sharing (including licensing for a fee); a contact;
 * and how to withdraw.
 *
 * Wording rules for this app apply: no promises about health outcomes.
 */
const RESEARCH_COPY = {
  title: 'Quit Quest Research',
  short: 'Optional. Share a de-identified summary of how you handle cravings to help research on quitting smoking.',
  sections: [
    {
      heading: 'What it is',
      body: 'An optional research programme. If you join, the app sends a short summary of how you use Quit Quest (bands and counts, never your name or exact dates) to help researchers understand cravings and the tactics people use to ride them out.',
    },
    {
      heading: 'How long',
      body: 'For as long as you choose to take part. The app sends an updated summary at most once a day while you are in the programme, and stops as soon as you leave.',
    },
    {
      heading: 'What is shared',
      body: 'How long you have been smoke-free (as a range, such as 30 to 89 days), how much you smoked before (as a range), how many craving battles you fought and how they ended, which tactics you used (Strike, Delay, Breathe, Sip, Distract), the part of the day Urge Mode battles happen, cravings resisted per week for the last 8 weeks, the activities you log, and whether you use iOS, Android or the web. You can see the exact summary below before you decide.',
    },
    {
      heading: 'What is never shared',
      body: 'Your hero name, your quit date, money figures, anything you type, your account or email, device identifiers, your location or exact times. The summary uses a random research ID that is not linked to your account.',
    },
    {
      heading: 'Who it goes to',
      body: 'Summaries are combined with other participants’ and may be licensed, for a fee, only to health research organisations such as universities, public-health bodies and quit-smoking programmes. Their contracts forbid trying to identify anyone, passing the data on, and any use for advertising or marketing. It is never sold to advertisers or data brokers.',
    },
    {
      heading: 'Risks and benefits',
      body: 'There is no direct benefit to you, and taking part changes nothing in the game. Premium and every free feature work the same whether or not you join. The main risk is that de-identified data could, in rare cases, be linked back to a person when combined with other information. Sharing only ranges and counts, and releasing data only in combined form, keeps that risk low.',
    },
    {
      heading: 'Leaving',
      body: 'You can leave at any time from the Hero tab. Leaving stops sharing at once and deletes the summaries stored under your research ID. Data already included in a combined research dataset before you left cannot be taken back out of that dataset.',
    },
  ],
  ageConfirm: 'I am 18 or older.',
  join: 'Join the research programme',
  decline: 'No thanks',
  leave: 'Leave and delete my research data',
  contactLabel: 'Questions about the research programme',
  updated: 'The research programme has changed. Sharing is paused until you review the update.',
};

module.exports = { RESEARCH_COPY };
