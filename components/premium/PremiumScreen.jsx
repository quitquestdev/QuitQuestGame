'use client';

/**
 * The Premium screen: what Premium includes, the real store price, buy and
 * Restore Purchases. No countdowns, no pressure, and nothing here ever
 * blocks the free game. It never opens on its own during a battle or a
 * craving: players reach it from Settings, a locked preview, or a one-time
 * milestone note they can dismiss.
 *
 * Two ways to get Premium, both unlocking the same things: a monthly
 * subscription and a one-time purchase. The subscription shows the terms
 * the stores require next to the button (price and period, automatic
 * renewal, how to cancel, Terms and Privacy links).
 *
 * Talks only to useEntitlements(). Prices come from the store, localized,
 * so they can change in App Store Connect and Google Play Console without a
 * code change.
 */
import React, { useEffect, useState } from 'react';
import Panel from '../ui/Panel';
import Button from '../ui/Button';
import Sprite from '../Sprite';
import { useEntitlements } from './EntitlementProvider';
import { PRODUCT_KINDS, PURCHASE_MESSAGES, MANAGE_SUBSCRIPTION_URLS } from '../../lib/monetization/config';
import { env as qqEnv } from '../../lib/monetization/env';
import { storePlatform } from '../../lib/monetization/platform';

const PERIOD_WORDS = { P1W: 'week', P1M: 'month', P3M: '3 months', P6M: '6 months', P1Y: 'year' };
const periodOf = (offer) => PERIOD_WORDS[offer.period || (PRODUCT_KINDS[offer.id] || {}).period] || 'month';
const kindOf = (offer) => (PRODUCT_KINDS[offer.id] || {}).kind || (offer.period ? 'subscription' : 'one_time');
const dateText = (iso) => {
  const t = Date.parse(iso || '');
  return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
};

const INCLUDES = [
  { icon: 'icon_target', title: 'Advanced stats', text: 'Your streak, cravings resisted week by week, battle results by craving strength, and the healthy activities you log.' },
  { icon: 'icon_chest', title: 'Savings projections', text: 'What you have saved and what you will save at each milestone and over the next year, from the costs you entered.' },
  { icon: 'icon_helmet', title: 'Three knight skins', text: 'Gilded Paladin, Midnight Warden and Silver Templar armour for your knight, in battle and on the world map.' },
  { icon: 'icon_shield', title: 'No ads', text: 'Premium removes every ad in the app.' },
];

const ALWAYS_FREE = 'The quit tracker, craving battles, the 180-day story, the world map, health milestones and achievements stay free, always.';

export default function PremiumScreen({ onClose }) {
  const { isPremium, premiumPlan, purchasesAvailable, unavailableReason, offers, purchase, restore, purchasing, restoring, pending, errorMessage, reloadOffers } = useEntitlements();
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [note, setNote] = useState('');
  const subscription = offers.find((o) => kindOf(o) === 'subscription');
  const platform = storePlatform();
  const manageUrl = platform ? MANAGE_SUBSCRIPTION_URLS[platform] : null;
  const storeName = platform === 'ios' ? 'App Store' : platform === 'android' ? 'Google Play' : 'App Store or Google Play';

  // If prices failed to load earlier, try again when the screen opens.
  useEffect(() => {
    if (purchasesAvailable && offers.length === 0) reloadOffers();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const buy = async (productId) => {
    setNote('');
    const r = await purchase(productId);
    if (r.ok) setJustUnlocked(true);
    else if (r.code === 'pending') setNote(PURCHASE_MESSAGES.pending);
  };
  const doRestore = async () => {
    setNote('');
    const r = await restore();
    if (r.ok) setNote(r.restored ? 'Premium restored. Welcome back.' : 'We did not find an earlier Premium purchase for this account.');
  };

  return (
    <div className="space-y-4">
      <Panel tone="legendary" className="text-center space-y-2">
        <Sprite id="icon_crown" scale={3} className="mx-auto block" />
        <h2 className="type-title text-brass-300">Quit Quest Premium</h2>
        <p className="type-body text-bone">Monthly or one-time: extras for your quest that also support the game.</p>
      </Panel>

      {(justUnlocked || isPremium) && (
        <Panel tone="raised" className="text-center space-y-2" role="status">
          <Sprite id="icon_check" scale={2} className="mx-auto block" />
          <p className="type-heading text-moss-300">{justUnlocked ? 'Premium unlocked!' : 'Premium is unlocked'}</p>
          <p className="type-body text-bone">Thank you for supporting Quit Quest. Everything below is ready to use now.</p>
          {premiumPlan && premiumPlan.kind === 'subscription' && (
            <p className="type-caption text-bone">
              {premiumPlan.willRenew === false
                ? `Monthly Premium is cancelled and stays on until ${dateText(premiumPlan.expires) || 'the end of the period you paid for'}.`
                : `Monthly Premium${premiumPlan.expires ? ` renews on ${dateText(premiumPlan.expires)}` : ' renews each month'}.`}
              {manageUrl ? (
                <>
                  {' '}
                  <a className="qq-link" href={manageUrl} target="_blank" rel="noopener noreferrer">Manage subscription</a>
                </>
              ) : null}
            </p>
          )}
          {premiumPlan && premiumPlan.kind === 'one_time' && <p className="type-caption text-bone">One-time purchase: Premium is yours to keep.</p>}
        </Panel>
      )}

      <Panel className="space-y-3">
        <h3 className="type-heading text-brass-300">Premium includes</h3>
        <ul className="space-y-3">
          {INCLUDES.map((f) => (
            <li key={f.title} className="flex gap-3 items-start">
              <Sprite id={f.icon} scale={2} className="shrink-0" />
              <div className="min-w-0">
                <p className="type-subheading text-bone">{f.title}</p>
                <p className="type-caption text-stone-400">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="type-caption text-bone">{ALWAYS_FREE}</p>
      </Panel>

      {!isPremium && (
        <Panel tone="raised" className="space-y-3 text-center">
          {purchasesAvailable ? (
            offers.length ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {offers.map((offer) => {
                    const sub = kindOf(offer) === 'subscription';
                    return (
                      <div key={offer.id} className="space-y-2">
                        <p className="qq-label">{(PRODUCT_KINDS[offer.id] || {}).label || (sub ? 'Monthly' : 'One-time')}</p>
                        <p className="type-statL text-brass-300" style={{ overflowWrap: 'anywhere' }}>
                          {offer.priceString}
                          {sub && <span className="type-body text-bone"> / {periodOf(offer)}</span>}
                        </p>
                        <p className="type-caption text-bone">{sub ? 'Renews automatically. Cancel any time.' : 'Pay once. No subscription.'}</p>
                        <Button tone="moss" onClick={() => buy(offer.id)} disabled={purchasing || pending}>
                          {purchasing ? 'Waiting for the store...' : sub ? `Subscribe for ${offer.priceString} a ${periodOf(offer)}` : `Unlock for ${offer.priceString}`}
                        </Button>
                      </div>
                    );
                  })}
                </div>
                {subscription && (
                  <p className="type-caption text-stone-400 text-left">
                    Monthly Premium is an auto-renewing subscription at {subscription.priceString} a {periodOf(subscription)}. Payment is charged to your {storeName} account when you confirm. It renews automatically at the same price unless you cancel before the renewal date (on the App Store, at least 24 hours before). Cancelling stops the next renewal; Premium stays on until the end of the period you paid for. Manage or cancel any time in your {storeName} subscription settings.{' '}
                    {qqEnv.legal.termsUrl && <a className="qq-link" href={qqEnv.legal.termsUrl} target="_blank" rel="noopener noreferrer">Terms of Use</a>}
                    {qqEnv.legal.termsUrl && qqEnv.legal.privacyPolicyUrl && ' · '}
                    {qqEnv.legal.privacyPolicyUrl && <a className="qq-link" href={qqEnv.legal.privacyPolicyUrl} target="_blank" rel="noopener noreferrer">Privacy Policy</a>}
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="type-body text-bone">Prices could not be loaded from the store right now.</p>
                <Button size="sm" onClick={reloadOffers}>Try again</Button>
              </>
            )
          ) : (
            <p className="type-body text-bone">
              {unavailableReason === 'web'
                ? 'Premium is purchased in the Quit Quest apps for iOS and Android. Purchases are not available on the web.'
                : 'Purchases are not available on this device right now.'}
            </p>
          )}
          {pending && <p className="type-caption text-brass-300">{PURCHASE_MESSAGES.pending}</p>}
        </Panel>
      )}

      {(note || errorMessage) && (
        <p className="type-caption text-bone text-center" role="status">{note || errorMessage}</p>
      )}

      <Panel tone="sunken" className="space-y-2 text-center">
        {purchasesAvailable && (
          <Button size="sm" onClick={doRestore} disabled={restoring}>
            {restoring ? 'Restoring...' : 'Restore Purchases'}
          </Button>
        )}
        <p className="type-caption text-stone-400">
          Purchases are made and managed through your {storeName} account. The monthly subscription is cancelled there; the one-time purchase has nothing to cancel.
        </p>
      </Panel>

      <div className="text-center">
        <Button size="sm" onClick={onClose}>
          <Sprite id="icon_arrow_left" scale={1} />Back
        </Button>
      </div>
    </div>
  );
}
