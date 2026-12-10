'use client';

/**
 * The research programme screen: what it is, the full consent text, the exact
 * summary that would be shared, and Join / No thanks (equal weight, nothing
 * pre-selected), or Leave for participants. Reached only from the Hero tab;
 * it never opens by itself and is never shown in battles or Urge Mode.
 */
import React, { useState } from 'react';
import Panel from '../ui/Panel';
import Button from '../ui/Button';
import Sprite from '../Sprite';
import { RESEARCH_COPY as C } from '../../lib/research/copy';
import { env as qqEnv } from '../../lib/monetization/env';

const LABELS = {
  smokeFreeDays: 'Days smoke-free (range)',
  cigarettesPerDayBefore: 'Cigarettes a day before quitting (range)',
  cravings: 'Craving battles',
  urgeByDayPart: 'Urge Mode battles by part of the day',
  tacticsUsed: 'Tactics used',
  tacticsInResisted: 'Tactics used in battles you won',
  weeklyResisted: 'Cravings resisted per week (last 8 weeks, oldest first)',
  activities: 'Activities logged',
  platform: 'Platform',
  week: 'Week of the summary',
  participant: 'Research ID (random, not linked to you)',
};

const fmt = (v) => {
  if (v === null || v === undefined) return 'not set';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'object') return Object.entries(v).map(([k, n]) => `${k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase()} ${n}`).join(', ');
  return String(v);
};

function contactLink(contact) {
  if (!contact) return null;
  const href = /^https?:\/\//.test(contact) ? contact : `mailto:${contact}`;
  return <a className="qq-link" href={href} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: 'anywhere' }}>{contact}</a>;
}

export default function ResearchScreen({ research, onClose }) {
  const [age, setAge] = useState(false);
  const [showData, setShowData] = useState(false);
  const { sharing, needsReconsent, consent, busy, note, preview, testMode } = research;
  const contact = qqEnv.legal.researchContact;

  return (
    <div className="space-y-4">
      <Panel tone="raised" className="text-center space-y-2">
        <Sprite id="icon_scroll" scale={3} className="mx-auto block" />
        <h2 className="type-title text-brass-300">{C.title}</h2>
        <p className="type-body text-bone">{C.short}</p>
        <p className="type-caption text-stone-400">
          {sharing ? 'You are taking part. Thank you.' : consent.status === 'out' ? 'You are not taking part.' : 'You have not decided yet. Nothing is shared unless you join.'}
        </p>
        {testMode && <p className="type-caption text-stone-400">Test build: summaries stay on this device.</p>}
      </Panel>

      {needsReconsent && (
        <Panel tone="danger" className="space-y-2" role="status">
          <p className="type-body text-bone">{C.updated}</p>
        </Panel>
      )}

      <Panel className="space-y-3">
        {C.sections.map((s) => (
          <div key={s.heading} className="space-y-1">
            <h3 className="type-subheading text-brass-300">{s.heading}</h3>
            <p className="type-body text-bone">{s.body}</p>
          </div>
        ))}
        <div className="space-y-1">
          <h3 className="type-subheading text-brass-300">{C.contactLabel}</h3>
          <p className="type-body text-bone">{contactLink(contact) || 'Contact details will be added before the programme opens.'}</p>
        </div>
        {(qqEnv.legal.privacyPolicyUrl || qqEnv.legal.termsUrl) && (
          <p className="type-caption text-stone-400">
            {qqEnv.legal.privacyPolicyUrl && <a className="qq-link" href={qqEnv.legal.privacyPolicyUrl} target="_blank" rel="noopener noreferrer">Privacy Policy</a>}
            {qqEnv.legal.privacyPolicyUrl && qqEnv.legal.termsUrl && ' · '}
            {qqEnv.legal.termsUrl && <a className="qq-link" href={qqEnv.legal.termsUrl} target="_blank" rel="noopener noreferrer">Terms of Use</a>}
          </p>
        )}
      </Panel>

      <Panel tone="sunken" className="space-y-2">
        <Button size="sm" onClick={() => setShowData((v) => !v)} aria-expanded={showData}>
          {showData ? 'Hide the summary' : 'See exactly what is shared'}
        </Button>
        {showData && preview && (
          <dl className="space-y-2">
            {Object.entries(LABELS).map(([k, label]) => (
              <div key={k}>
                <dt className="type-caption text-stone-400">{label}</dt>
                <dd className="type-body text-bone" style={{ overflowWrap: 'anywhere' }}>{fmt(preview[k])}</dd>
              </div>
            ))}
          </dl>
        )}
      </Panel>

      <Panel tone="raised" className="space-y-3">
        {sharing ? (
          <Button tone="rust" onClick={research.leave} disabled={busy}>
            {busy ? 'Leaving...' : C.leave}
          </Button>
        ) : (
          <>
            <label className="flex items-start gap-2 type-body text-bone">
              <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="mt-1" style={{ accentColor: 'var(--c-brass400)' }} />
              <span>{C.ageConfirm}</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => research.join(age)} disabled={!age}>{C.join}</Button>
              <Button onClick={() => { research.decline(); onClose(); }}>{C.decline}</Button>
            </div>
          </>
        )}
        {note && <p className="type-caption text-bone" role="status">{note}</p>}
      </Panel>

      <div className="text-center">
        <Button size="sm" onClick={onClose}>
          <Sprite id="icon_arrow_left" scale={1} />Back
        </Button>
      </div>
    </div>
  );
}
