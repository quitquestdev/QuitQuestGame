const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { sliderToGain, busFor, variationFor, VARIATION } = require('../lib/fx/sound');
const manifest = require('../public/assets/sounds/manifest.json');

test('volume slider maps through a squared curve, with true silence at 0', () => {
  assert.equal(sliderToGain(0), 0);
  assert.equal(sliderToGain(1), 1);
  assert.equal(sliderToGain(0.5), 0.25);
  assert.equal(sliderToGain(-3), 0);
  assert.equal(sliderToGain(7), 1);
  assert.equal(sliderToGain('x'), 0);
});

test('UI taps go to the ui bus, battle sounds to sfx', () => {
  assert.equal(busFor('tap'), 'ui');
  assert.equal(busFor('hit'), 'sfx');
  assert.equal(busFor('victory'), 'sfx');
});

test('hit variation stays inside its pitch and level range; unvaried sounds are exact', () => {
  for (const r of [0, 0.25, 0.5, 0.999]) {
    const v = variationFor('hit', () => r);
    assert.ok(Math.abs(v.rate - 1) <= VARIATION.hit.pitch + 1e-9);
    assert.ok(v.gain <= 1 && v.gain >= 1 - VARIATION.hit.gain);
  }
  assert.deepEqual(variationFor('victory', () => 0.9), { rate: 1, gain: 1 });
});

/** Sample peak of a 16-bit PCM WAV, in dBFS. */
function wavPeakDb(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  let off = 12;
  let bits = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') bits = buf.readUInt16LE(off + 22);
    if (id === 'data') {
      assert.equal(bits, 16, 'only 16-bit PCM is checked');
      let peak = 0;
      for (let i = off + 8; i + 1 < off + 8 + size && i + 1 < buf.length; i += 2) peak = Math.max(peak, Math.abs(buf.readInt16LE(i)));
      return 20 * Math.log10(Math.max(peak, 1) / 32768);
    }
    off += 8 + size + (size % 2);
  }
  throw new Error('no data chunk');
}

test('every shipped sound peaks at or below -1 dBFS (headroom for the mix)', () => {
  const base = path.join(__dirname, '..', 'public', manifest.baseUrl.replace(/^\//, ''));
  for (const [name, entry] of Object.entries(manifest.sounds)) {
    const file = path.join(base, entry.path);
    if (!file.endsWith('.wav')) continue;
    const db = wavPeakDb(fs.readFileSync(file));
    assert.ok(db <= -1, `${name} peaks at ${db.toFixed(1)} dBFS`);
  }
});
