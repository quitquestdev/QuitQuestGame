const test = require('node:test');
const assert = require('node:assert/strict');
const { abilityKeyMap, abilityForKey, createActionBuffer, BUFFER_MS } = require('../lib/input/battleInput');
const { ABILITY_ORDER } = require('../lib/battle/data/abilities');

const keys = abilityKeyMap(ABILITY_ORDER);

test('number row and numpad map to the ability bar in order', () => {
  ABILITY_ORDER.forEach((id, i) => {
    assert.equal(keys[`Digit${i + 1}`], id);
    assert.equal(keys[`Numpad${i + 1}`], id);
  });
});

test('physical keys: an AZERTY "&" on the 1 key still means the first ability', () => {
  assert.equal(abilityForKey({ code: 'Digit1', key: '&', target: { tagName: 'BODY' } }, keys), ABILITY_ORDER[0]);
});

test('ignored: key repeat, modifier shortcuts, typing in fields, unbound keys', () => {
  const body = { tagName: 'BODY' };
  assert.equal(abilityForKey({ code: 'Digit1', repeat: true, target: body }, keys), null);
  assert.equal(abilityForKey({ code: 'Digit1', ctrlKey: true, target: body }, keys), null);
  assert.equal(abilityForKey({ code: 'Digit1', metaKey: true, target: body }, keys), null);
  assert.equal(abilityForKey({ code: 'Digit1', target: { tagName: 'INPUT' } }, keys), null);
  assert.equal(abilityForKey({ code: 'Digit1', target: { tagName: 'DIV', isContentEditable: true } }, keys), null);
  assert.equal(abilityForKey({ code: 'KeyQ', target: body }, keys), null);
});

test('a buffered press fires once, within the window', () => {
  const b = createActionBuffer();
  b.press('strike', 1000);
  assert.equal(b.consume(1000 + BUFFER_MS - 1), 'strike');
  assert.equal(b.consume(1000 + BUFFER_MS - 1), null);
});

test('a buffered press expires after the window', () => {
  const b = createActionBuffer(300);
  b.press('strike', 0);
  assert.equal(b.consume(301), null);
});

test('the newest press wins and clear() drops it', () => {
  const b = createActionBuffer(300);
  b.press('strike', 0);
  b.press('delay', 10);
  assert.equal(b.pending, 'delay');
  b.clear();
  assert.equal(b.consume(20), null);
});
