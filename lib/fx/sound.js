/**
 * Sound manager: named events (hit, heal, charge, victory, tap, rest) mapped
 * to files in public/assets/sounds/manifest.json. Everything is optional:
 * with sound off, no AudioContext is created and nothing loads.
 *
 * Web: Web Audio, created on the first play after a user gesture. On iPhone
 * the ring/silent switch mutes Web Audio, so the device's silent mode is
 * respected. Mobile build: swap in an expo-av player with
 * playsInSilentModeIOS: false; the event names stay the same.
 *
 * Mixing: every sound plays into a bus (sfx or ui) that feeds one master
 * gain, so the volume setting acts on groups, never on single clips. The
 * 0..1 volume slider is squared before it becomes gain, which spreads the
 * audible change across the whole slider (a linear slider puts most of it in
 * the bottom fifth); 0 is true silence. Sounds that repeat a lot (hits) get
 * a small random pitch and level offset so the tenth hit does not sound
 * exactly like the first. Clips are mastered with peaks at or below -1 dBFS
 * (tests/sound.test.js checks the files).
 */
/** Which bus each sound plays on. Anything not listed is sfx. */
const BUSES = { tap: 'ui' };
/** Bus levels relative to master (UI clicks sit under the battle sounds). */
const BUS_GAIN = { sfx: 1, ui: 0.7 };
/** Per-sound variation: pitch +-, and level reduced by up to `gain`. */
const VARIATION = { hit: { pitch: 0.06, gain: 0.15 }, tap: { pitch: 0.04, gain: 0 } };
/** Clip level into its bus (the clips are quiet placeholders; headroom stays). */
const CLIP_GAIN = 0.6;

/** 0..1 slider -> linear gain (squared); 0 or less is silence. */
function sliderToGain(slider) {
  const v = Math.min(1, Math.max(0, Number(slider) || 0));
  return v * v;
}

const busFor = (name) => BUSES[name] || 'sfx';

/** Playback rate and level multiplier for one play of `name`. `rand` returns 0..1. */
function variationFor(name, rand = Math.random) {
  const v = VARIATION[name];
  if (!v) return { rate: 1, gain: 1 };
  return { rate: 1 + (rand() * 2 - 1) * v.pitch, gain: 1 - rand() * v.gain };
}

function createSoundManager({ manifest, enabled = false, volume = 1 } = {}) {
  let on = enabled;
  let level = sliderToGain(volume);
  let ctx = null;
  let master = null;
  const buses = {};
  const buffers = {};
  const loading = {};

  const supported = () => typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);

  function context() {
    if (!ctx && supported()) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = level;
      master.connect(ctx.destination);
      for (const [bus, g] of Object.entries(BUS_GAIN)) {
        buses[bus] = ctx.createGain();
        buses[bus].gain.value = g;
        buses[bus].connect(master);
      }
    }
    return ctx;
  }

  async function load(name) {
    const entry = manifest && manifest.sounds && manifest.sounds[name];
    if (!entry) return null;
    if (buffers[name]) return buffers[name];
    if (!loading[name]) {
      loading[name] = fetch(`${manifest.baseUrl}${entry.path}`)
        .then((r) => r.arrayBuffer())
        .then((data) => new Promise((resolve, reject) => context().decodeAudioData(data, resolve, reject)))
        .then((b) => (buffers[name] = b))
        .catch(() => null);
    }
    return loading[name];
  }

  return {
    get enabled() {
      return on;
    },
    get volume() {
      return level;
    },
    setEnabled(value) {
      on = !!value;
      if (!on && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    },
    /** Master volume from the 0..1 settings slider. */
    setVolume(slider) {
      level = sliderToGain(slider);
      if (master) master.gain.value = level;
    },
    /** Play a named sound. Silent (and free) when sound is off, at zero volume or unsupported. */
    async play(name) {
      if (!on || level <= 0 || !supported()) return false;
      const c = context();
      if (c.state === 'suspended') await c.resume().catch(() => {});
      const buffer = await load(name);
      if (!buffer || !on) return false;
      const vary = variationFor(name);
      const src = c.createBufferSource();
      const gain = c.createGain();
      gain.gain.value = CLIP_GAIN * vary.gain;
      src.buffer = buffer;
      src.playbackRate.value = vary.rate;
      src.connect(gain).connect(buses[busFor(name)] || master);
      src.start();
      return true;
    },
  };
}

module.exports = { createSoundManager, sliderToGain, busFor, variationFor, BUSES, VARIATION };
