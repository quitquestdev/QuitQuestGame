/**
 * Battle input: named actions, key bindings as data, and a short buffer for
 * presses that arrive just before they are allowed.
 *
 * Gameplay code reads actions ('strike', 'delay', ...), never raw keys.
 * Keyboard bindings use KeyboardEvent.code, the physical key position, so
 * the number row works the same on QWERTY, AZERTY and QWERTZ (on AZERTY the
 * unshifted number keys type symbols, but their codes are still Digit1..).
 * Touch and mouse route through the same actions via the ability buttons.
 *
 * The buffer: a press that lands while the enemy is finishing its move is
 * remembered for a moment and fires when the player's turn opens, instead
 * of being dropped. One press fires one action; the buffer is cleared when
 * the battle ends, a panel opens or the player leaves.
 */

const BUFFER_MS = 300; // turn-based: long enough for "pressed a beat early", short enough not to surprise

/** Physical key -> ability, in ability-bar order (1 = first button). */
function abilityKeyMap(order) {
  const map = {};
  order.forEach((id, i) => {
    if (i > 8) return;
    map[`Digit${i + 1}`] = id;
    map[`Numpad${i + 1}`] = id;
  });
  return map;
}

/**
 * Which ability a keydown asks for, or null. Ignores key repeat, presses
 * with modifiers (browser shortcuts) and typing in form fields.
 */
function abilityForKey(e, keyMap) {
  if (!e || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return null;
  const t = e.target;
  const tag = t && t.tagName ? String(t.tagName).toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return null;
  return keyMap[e.code] || null;
}

/** A one-slot action buffer. `now` is injected so it is testable. */
function createActionBuffer(windowMs = BUFFER_MS) {
  let pending = null; // { action, at }
  return {
    press(action, now) {
      pending = { action, at: now };
    },
    /** The buffered action if it is still fresh, else null. Clears either way. */
    consume(now) {
      const p = pending;
      pending = null;
      if (!p || now - p.at > windowMs) return null;
      return p.action;
    },
    clear() {
      pending = null;
    },
    get pending() {
      return pending ? pending.action : null;
    },
  };
}

module.exports = { BUFFER_MS, abilityKeyMap, abilityForKey, createActionBuffer };
