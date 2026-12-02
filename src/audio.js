export function createAudio() {
  let ctx = null;
  let master = null;
  let ambientGain = null;
  let fxGain = null;
  let filter = null;
  let noiseBuffer = null;
  let enabled = false;
  let hidden = false;
  let wanted = 0.8;
  let sparkle = 0;
  let lastHover = 0;
  let phase = 'idle';

  function ramp(param, value, seconds = 0.4) {
    if (!ctx) return;
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + seconds);
  }

  function applyMaster(seconds = 0.4) {
    if (!master) return;
    ramp(master.gain, enabled && !hidden ? wanted : 0, seconds);
  }

  function makeNoise() {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.4;
    }
    return buffer;
  }

  function build() {
    master = ctx.createGain();
    master.gain.value = 0;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 2.6;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.28;
    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.2;
    fxGain = ctx.createGain();
    fxGain.gain.value = 1;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    filter.Q.value = 0.6;

    const drone = (freq, amount) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = amount;
      osc.connect(gain).connect(filter);
      osc.start();
      return { osc, gain };
    };

    drone(55, 0.45);
    const air = drone(110, 0.16);
    drone(164.81, 0.05);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain).connect(air.gain.gain);
    lfo.start();

    noiseBuffer = makeNoise();
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.28;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 420;
    noiseFilter.Q.value = 0.7;
    noise.connect(noiseFilter).connect(noiseGain).connect(filter);
    noise.start();

    filter.connect(ambientGain);
    ambientGain.connect(compressor);
    fxGain.connect(compressor);
    compressor.connect(master);
    master.connect(ctx.destination);
  }

  function tone({
    freq = 440,
    dur = 0.3,
    type = 'sine',
    gain = 0.04,
    slide = 0,
    attack = 0.02,
    destination = null,
  }) {
    if (!enabled || !ctx || hidden) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp).connect(destination || fxGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function noiseSweep(from, to, dur, gain) {
    if (!enabled || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.85;
    band.frequency.setValueAtTime(from, now);
    band.frequency.exponentialRampToValueAtTime(to, now + dur);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.08);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(band).connect(amp).connect(fxGain);
    source.start(now);
    source.stop(now + dur + 0.05);
  }

  const beds = {
    intro: { gain: 0.22, freq: 260 },
    realm: { gain: 0.48, freq: 520 },
    focus: { gain: 0.24, freq: 340 },
    finale: { gain: 0.62, freq: 760 },
  };

  return {
    get enabled() {
      return enabled;
    },
    async enable() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      if (!ctx) {
        ctx = new AudioContext();
        build();
      }
      if (ctx.state === 'suspended') await ctx.resume();
      enabled = true;
      applyMaster(0.6);
      if (phase === 'idle') this.bed('intro');
      return true;
    },
    disable() {
      enabled = false;
      applyMaster(0.25);
    },
    bed(next) {
      phase = next;
      if (!ambientGain || !filter || !enabled) return;
      const preset = beds[next] || beds.realm;
      ramp(ambientGain.gain, preset.gain, 1.1);
      ramp(filter.frequency, preset.freq, 1.3);
    },
    portal() {
      noiseSweep(160, 2200, 1.7, 0.05);
      tone({ freq: 110, dur: 1.5, type: 'sine', gain: 0.03, slide: 220, attack: 0.08 });
    },
    hover() {
      const now = performance.now();
      if (now - lastHover < 280) return;
      lastHover = now;
      tone({ freq: 980, dur: 0.09, gain: 0.016, slide: -80 });
    },
    select() {
      tone({ freq: 196, dur: 0.42, type: 'triangle', gain: 0.035, slide: 180, attack: 0.01 });
      tone({ freq: 392, dur: 0.28, type: 'sine', gain: 0.02, slide: 80 });
    },
    activate() {
      noiseSweep(300, 1600, 0.7, 0.035);
      tone({ freq: 320, dur: 0.45, type: 'sine', gain: 0.025, slide: 140 });
    },
    transform() {
      tone({ freq: 360, dur: 0.7, type: 'sine', gain: 0.02 });
      tone({ freq: 540, dur: 0.8, type: 'triangle', gain: 0.016, attack: 0.08 });
    },
    scan() {
      for (let i = 0; i < 4; i += 1) {
        setTimeout(() => tone({ freq: 720 + i * 40, dur: 0.08, gain: 0.014 }), i * 140);
      }
    },
    verified() {
      tone({ freq: 523.25, dur: 0.35, gain: 0.03 });
      tone({ freq: 659.25, dur: 0.42, gain: 0.024, attack: 0.04 });
    },
    reveal() {
      [220, 277.18, 329.63, 440].forEach((freq, index) => {
        tone({ freq, dur: 2.6, type: 'sine', gain: 0.03, attack: 0.22 + index * 0.04 });
      });
    },
    progress() {
      tone({ freq: 587, dur: 0.18, gain: 0.028 });
    },
    reassemble() {
      tone({ freq: 246.94, dur: 0.55, type: 'triangle', gain: 0.025, slide: -40 });
    },
    finale() {
      noiseSweep(80, 900, 3.2, 0.04);
      tone({ freq: 55, dur: 3.4, type: 'sine', gain: 0.04, slide: 55, attack: 0.4 });
    },
    finaleHit() {
      [110, 164.81, 220, 277.18, 329.63].forEach((freq, index) => {
        tone({ freq, dur: 4.2, type: 'sine', gain: 0.028, attack: 0.18 + index * 0.05 });
      });
    },
    review() {
      tone({ freq: 440, dur: 1.1, gain: 0.02, attack: 0.08 });
      tone({ freq: 554.37, dur: 1.2, gain: 0.016, attack: 0.12 });
    },
    setHidden(value) {
      hidden = value;
      applyMaster(0.35);
    },
    tick(dt) {
      if (!enabled || hidden || (phase !== 'realm' && phase !== 'intro')) return;
      sparkle += dt;
      if (sparkle > 11) {
        sparkle = 0;
        tone({ freq: 760 + Math.random() * 180, dur: 1.5, gain: 0.01, attack: 0.2 });
      }
    },
  };
}
