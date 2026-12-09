'use client';

/**
 * The ability bar: one big button per ability, each with its icon, name and
 * a badge for its cooldown (turns to wait) or uses left. Sits at the bottom
 * of the battle, within thumb reach.
 *
 * Keyboard: the number keys choose abilities (handled in BattleView); the key number
 * shows on each button on devices with a mouse. A tap that lands while the
 * enemy is finishing its move goes to onEarly, which buffers it briefly, so
 * those buttons are aria-disabled rather than disabled (disabled buttons
 * swallow the tap). Abilities on cooldown or out of uses stay disabled.
 */
import React from 'react';
import Sprite from '../Sprite';
import { ABILITIES, ABILITY_ORDER } from '../../lib/battle/data/abilities';

export default function AbilityBar({ available, enabled, onChoose, onEarly }) {
  return (
    <div className="qq-abilities" role="group" aria-label="Abilities">
      {ABILITY_ORDER.map((id, i) => {
        const ab = ABILITIES[id];
        const a = available[id] || {};
        const ok = enabled && a.ok;
        const early = !enabled && a.ok && !!onEarly;
        const badge = a.reason === 'cooldown' ? `${a.cooldown}` : id === 'sip' ? `x${a.usesLeft}` : null;
        const why = a.reason === 'cooldown' ? `Ready in ${a.cooldown} turn${a.cooldown === 1 ? '' : 's'}.` : a.reason === 'no_uses' ? 'No sips left this battle.' : '';
        return (
          <button
            key={id}
            type="button"
            className={`qq-ability ${ok ? '' : 'is-off'}`}
            disabled={!ok && !early}
            aria-disabled={early ? true : undefined}
            onClick={() => (ok ? onChoose(id) : early ? onEarly(id) : undefined)}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
            aria-label={`${ab.name}. ${ab.short} ${why}`.trim()}
            title={`${ab.name}: ${ab.short}`}
          >
            {i < 9 && <span className="qq-ability__key" aria-hidden="true">{i + 1}</span>}
            <Sprite id={ab.icon} scale={2} className="block mx-auto" />
            <span className="qq-ability__name">{ab.name}</span>
            {badge && <span className={`qq-ability__badge ${a.reason === 'cooldown' ? 'is-wait' : ''}`}>{badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
