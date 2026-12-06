/*
 * Procedural 8-bit audio: a tiny jsfxr-like synth for sound effects and a
 * step sequencer for chiptune music. No audio files needed.
 */
const Audio8 = (() => {
  let ac = null;
  let master, sfxBus, musicBus, noiseBuf;
  const waves = {};
  let muted = false;
  let musicOn = CONFIG.musicEnabled;

  /** Must be called from a user gesture (key press / touch) to unlock audio. */
  function init() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = muted ? 0 : CONFIG.masterVolume;
    master.connect(ac.destination);
    sfxBus = ac.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    musicBus = ac.createGain();
    musicBus.gain.value = musicOn ? 0.45 : 0;
    musicBus.connect(master);
    // White noise buffer
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Pulse waves with NES-like duty cycles
    [0.125, 0.25].forEach((duty) => {
      const n = 32;
      const re = new Float32Array(n);
      const im = new Float32Array(n);
      for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      waves['pulse' + Math.round(duty * 100)] = ac.createPeriodicWave(re, im);
    });
    if (pendingSong) Music.play(pendingSong, true);
  }

  function setWave(osc, type) {
    if (waves[type]) osc.setPeriodicWave(waves[type]);
    else osc.type = type;
  }

  /** Generic tone with pitch slide, envelope and optional vibrato. */
  function tone({ type = 'square', f = 440, f2 = null, dur = 0.1, vol = 0.25, attack = 0.004, when = 0, vib = 0, bus = null }) {
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    setWave(osc, type);
    osc.frequency.setValueAtTime(f, t0);
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    if (vib) {
      const lfo = ac.createOscillator();
      const lg = ac.createGain();
      lfo.frequency.value = 12;
      lg.gain.value = vib;
      lfo.connect(lg).connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(bus || sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Filtered noise burst. */
  function noise({ dur = 0.1, vol = 0.25, f = 2000, f2 = null, filter = 'bandpass', q = 1, when = 0, bus = null }) {
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const flt = ac.createBiquadFilter();
    flt.type = filter;
    flt.frequency.setValueAtTime(f, t0);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    flt.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(g).connect(bus || sfxBus);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  const notes = (seq, opts = {}) =>
    seq.forEach(([f, t, d]) => tone({ type: opts.type || 'pulse25', f, dur: d || 0.12, vol: opts.vol || 0.2, when: t }));

  // ---- Sound effect library ----
  const sfx = {
    blip: () => tone({ type: 'pulse25', f: 880 + Math.random() * 60, dur: 0.035, vol: 0.08 }),
    select: () => tone({ type: 'pulse25', f: 660, f2: 990, dur: 0.06, vol: 0.15 }),
    confirm: () => notes([[880, 0], [1320, 0.06]], { vol: 0.16 }),
    cancel: () => tone({ type: 'pulse25', f: 500, f2: 300, dur: 0.1, vol: 0.15 }),
    error: () => {
      tone({ type: 'square', f: 140, dur: 0.18, vol: 0.18 });
      tone({ type: 'square', f: 110, dur: 0.22, vol: 0.18, when: 0.12 });
    },
    step: () => noise({ dur: 0.04, vol: 0.06, f: 900, filter: 'lowpass' }),
    glide: () => noise({ dur: 0.18, vol: 0.035, f: 3000, f2: 1200, filter: 'bandpass', q: 2 }),
    alert: () => {
      for (let i = 0; i < 3; i++) {
        tone({ type: 'square', f: 880, f2: 1200, dur: 0.12, vol: 0.18, when: i * 0.16 });
      }
    },
    bolt: () => {
      tone({ type: 'square', f: 1800, f2: 600, dur: 0.08, vol: 0.18 });
      noise({ dur: 0.12, vol: 0.25, f: 4000, filter: 'highpass' });
      tone({ type: 'triangle', f: 2400, dur: 0.25, vol: 0.12, when: 0.03 });
    },
    ratchet: () => {
      for (let i = 0; i < 4; i++) noise({ dur: 0.03, vol: 0.2, f: 3000, filter: 'highpass', when: i * 0.05 });
    },
    laser: () => {
      tone({ type: 'sawtooth', f: 1600, f2: 200, dur: 1.4, vol: 0.18, vib: 40 });
      tone({ type: 'pulse12', f: 800, f2: 100, dur: 1.4, vol: 0.14, vib: 25 });
      noise({ dur: 1.4, vol: 0.15, f: 6000, f2: 500, filter: 'bandpass' });
    },
    charge: () => tone({ type: 'pulse25', f: 120, f2: 1800, dur: 1.1, vol: 0.14, vib: 30 }),
    zap: () => {
      for (let i = 0; i < 5; i++) tone({ type: 'square', f: 1400 - i * 150, f2: 300, dur: 0.06, vol: 0.14, when: i * 0.07 });
      noise({ dur: 0.35, vol: 0.12, f: 5000, filter: 'highpass' });
    },
    whistle: (n = 1) => {
      for (let i = 0; i < n; i++) tone({ type: 'pulse12', f: 2300, f2: 2200, dur: n > 1 ? 0.14 : 0.45, vol: 0.13, vib: 60, when: i * 0.2 });
    },
    tyreFall: () => tone({ type: 'triangle', f: 1200, f2: 200, dur: 0.9, vol: 0.1 }),
    thud: () => {
      tone({ type: 'triangle', f: 90, f2: 40, dur: 0.25, vol: 0.3 });
      noise({ dur: 0.2, vol: 0.2, f: 500, filter: 'lowpass' });
    },
    fanfare: () =>
      notes(
        [[523, 0, 0.12], [523, 0.13, 0.12], [523, 0.26, 0.12], [523, 0.4, 0.3], [415, 0.75, 0.3], [466, 1.1, 0.3], [523, 1.45, 0.2], [466, 1.68, 0.12], [523, 1.82, 0.7]],
        { vol: 0.2 }
      ),
    relic: () => {
      notes([[784, 0], [988, 0.08], [1175, 0.16], [1568, 0.24, 0.4]], { vol: 0.18 });
      notes([[392, 0, 0.5], [494, 0.24, 0.5]], { type: 'triangle', vol: 0.2 });
    },
    pickup: () => notes([[660, 0], [880, 0.05], [1320, 0.1, 0.2]], { vol: 0.17 }),
    door: () => {
      noise({ dur: 0.6, vol: 0.2, f: 400, f2: 150, filter: 'lowpass' });
      tone({ type: 'square', f: 90, f2: 60, dur: 0.5, vol: 0.12 });
    },
    hit: () => {
      noise({ dur: 0.15, vol: 0.35, f: 1200, f2: 200, filter: 'lowpass' });
      tone({ type: 'square', f: 200, f2: 60, dur: 0.15, vol: 0.2 });
    },
    bigHit: () => {
      noise({ dur: 0.5, vol: 0.45, f: 2000, f2: 80, filter: 'lowpass' });
      tone({ type: 'square', f: 150, f2: 40, dur: 0.4, vol: 0.25 });
    },
    boost: () => tone({ type: 'pulse25', f: 300, f2: 1500, dur: 0.25, vol: 0.18 }),
    splash: () => noise({ dur: 0.3, vol: 0.25, f: 600, f2: 200, filter: 'lowpass' }),
    beep: (hi) => tone({ type: 'pulse25', f: hi ? 1320 : 660, dur: hi ? 0.35 : 0.12, vol: 0.2 }),
    bonk: () => tone({ type: 'triangle', f: 220, f2: 110, dur: 0.08, vol: 0.18 }),
    sparkle: () => notes([[1760, 0, 0.05], [2093, 0.04, 0.05], [2637, 0.08, 0.08]], { vol: 0.08 }),
    faint: () => tone({ type: 'square', f: 600, f2: 60, dur: 1.2, vol: 0.2 }),
    key: () => tone({ type: 'pulse25', f: 1200, dur: 0.05, vol: 0.12 }),
    heart: () => notes([[70, 0, 0.1], [55, 0.16, 0.14]], { type: 'triangle', vol: 0.4 }),
    bead: (i = 0) => tone({ type: 'triangle', f: [784, 392, 523, 659][i], dur: 0.22, vol: 0.28 }),
    confused: () => notes([[600, 0], [500, 0.1], [700, 0.2], [450, 0.3]], { type: 'triangle', vol: 0.2 }),
    crowd: () => noise({ dur: 0.8, vol: 0.12, f: 1500, f2: 800, filter: 'bandpass', q: 0.5 }),
  };

  // ---- Music sequencer ----
  const NOTE_IDX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function freqOf(name) {
    const m = /^([A-G]#?)(\d)$/.exec(name);
    if (!m) return 0;
    const midi = 12 * (parseInt(m[2], 10) + 1) + NOTE_IDX[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  let pendingSong = null;
  const Music = {
    current: null,
    timer: null,
    play(name, force) {
      if (!force && this.current === name) return;
      this.stop();
      this.current = name;
      pendingSong = name;
      if (!ac || !SONGS[name]) return;
      const song = SONGS[name];
      const tracks = song.tracks.map((tr) => ({ ...tr, tokens: tr.notes.trim().split(/\s+/) }));
      const len = Math.max(...tracks.map((t) => t.tokens.length));
      const stepDur = 60 / song.bpm / 4;
      let step = 0;
      let next = ac.currentTime + 0.08;
      const tick = () => {
        while (next < ac.currentTime + 0.15) {
          tracks.forEach((tr) => {
            const tok = tr.tokens[step % tr.tokens.length];
            if (!tok || tok === '.' || tok === '-') return;
            const when = next - ac.currentTime;
            if (tr.drums) {
              if (tok === 'k') tone({ type: 'sine', f: 160, f2: 45, dur: 0.12, vol: 0.5 * tr.vol, when, bus: musicBus });
              if (tok === 's') noise({ dur: 0.1, vol: 0.35 * tr.vol, f: 1800, filter: 'bandpass', when, bus: musicBus });
              if (tok === 'h') noise({ dur: 0.03, vol: 0.18 * tr.vol, f: 8000, filter: 'highpass', when, bus: musicBus });
              return;
            }
            let hold = 1;
            while (tr.tokens[(step + hold) % tr.tokens.length] === '-' && hold < 16) hold++;
            tone({ type: tr.wave, f: freqOf(tok), dur: hold * stepDur * 0.92, vol: tr.vol, when, bus: musicBus });
          });
          step++;
          if (step >= len && !song.loop) {
            this.stop();
            return;
          }
          next += stepDur;
        }
      };
      this.timer = setInterval(tick, 25);
      tick();
    },
    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.current = null;
      pendingSong = null;
    },
  };

  const SONGS = {
    title: {
      bpm: 132,
      loop: true,
      tracks: [
        {
          wave: 'pulse25', vol: 0.09,
          notes: `A4 - - . C5 - E5 - D5 - C5 - A4 - - . G4 - - . A4 - C5 - D5 - E5 - - - . .
                  A4 - - . C5 - E5 - G5 - E5 - D5 - C5 - D5 - - - C5 - - - A4 - - - - - . .`,
        },
        {
          wave: 'triangle', vol: 0.22,
          notes: `A2 . A2 . A3 . A2 . A2 . A2 . A3 . A2 . G2 . G2 . G3 . G2 . G2 . G2 . G3 . G2 .
                  F2 . F2 . F3 . F2 . F2 . F2 . F3 . F2 . G2 . G2 . G3 . G2 . G2 . G2 . G3 . B2 .`,
        },
        { drums: true, vol: 0.7, notes: 'k . h . s . h . k k h . s . h h' },
      ],
    },
    level: {
      bpm: 104,
      loop: true,
      tracks: [
        {
          wave: 'pulse12', vol: 0.06,
          notes: `E5 - - - . . . . D5 - B4 - . . . . G4 - A4 - B4 - - - . . . . . . . .
                  E5 - - - . . G5 - F#5 - E5 - . . D5 - B4 - - - A4 - G4 - - - . . . .`,
        },
        {
          wave: 'triangle', vol: 0.22,
          notes: `E2 . E3 . E2 . G2 . E2 . E3 . A2 . B2 . E2 . E3 . E2 . G2 . E2 . D3 . B2 . A2 .`,
        },
        { drums: true, vol: 0.5, notes: 'k . . . h . . . s . . . h . . h' },
      ],
    },
    derby: {
      bpm: 160,
      loop: true,
      tracks: [
        {
          wave: 'pulse25', vol: 0.08,
          notes: `E5 . E5 G5 . E5 A5 . G5 . E5 . D5 . E5 . E5 . E5 G5 . E5 B5 . A5 . G5 . E5 . D5 .
                  C5 . C5 E5 . C5 G5 . E5 . C5 . D5 . E5 . D5 . D5 F#5 . D5 A5 . F#5 . D5 . B4 . D5 .`,
        },
        {
          wave: 'triangle', vol: 0.24,
          notes: `E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3
                  C2 C3 C2 C3 C2 C3 C2 C3 C2 C3 C2 C3 C2 C3 C2 C3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3`,
        },
        { drums: true, vol: 0.7, notes: 'k . h . s . h . k . h k s . h h' },
      ],
    },
    boss: {
      bpm: 150,
      loop: true,
      tracks: [
        {
          wave: 'pulse25', vol: 0.08,
          notes: `E5 . . E5 . . D#5 . E5 . G5 . F#5 . D#5 . E5 . . E5 . . B4 . C5 . B4 . A4 . B4 .
                  E5 . . E5 . . D#5 . E5 . G5 . A5 . B5 . C6 - - - B5 - - - A5 - G5 - F#5 - D#5 -`,
        },
        {
          wave: 'triangle', vol: 0.25,
          notes: `E2 E2 E3 E2 E2 E3 E2 F2 E2 E2 E3 E2 E2 E3 F2 F#2 E2 E2 E3 E2 E2 E3 E2 F2 E2 E2 E3 E2 G2 F#2 F2 D#2
                  C2 C2 C3 C2 C2 C3 C2 C#2 C2 C2 C3 C2 C2 C3 C2 C#2 B1 B1 B2 B1 B1 B2 B1 C2 B1 B1 B2 B1 D#2 F#2 A2 B2`,
        },
        { drums: true, vol: 0.75, notes: 'k . h k s . h . k . h k s . s s' },
      ],
    },
    victory: {
      bpm: 120,
      loop: true,
      tracks: [
        {
          wave: 'pulse25', vol: 0.09,
          notes: `C5 . E5 . G5 . C6 - - - G5 . C6 - - - A5 . F5 . A5 . C6 - - - A5 . F5 - - -
                  G5 . E5 . G5 . C6 - - - D6 . E6 - - - D6 . C6 . B5 . C6 - - - - - - - . . . .`,
        },
        {
          wave: 'triangle', vol: 0.22,
          notes: `C3 . G2 . C3 . G2 . C3 . G2 . C3 . E3 . F2 . C3 . F2 . C3 . F2 . C3 . F2 . A2 .
                  G2 . D3 . G2 . D3 . G2 . D3 . G2 . B2 . C3 . G2 . C3 . G2 . C3 . E3 . G3 . C3 .`,
        },
        { drums: true, vol: 0.6, notes: 'k . h . s . h . k . h . s . h h' },
      ],
    },
  };

  function setMuted(m) {
    muted = m;
    if (master) master.gain.value = muted ? 0 : CONFIG.masterVolume;
  }
  function setMusic(on) {
    musicOn = on;
    if (musicBus) musicBus.gain.value = on ? 0.45 : 0;
  }

  return {
    init,
    sfx: new Proxy(sfx, { get: (o, k) => (...a) => { if (ac && o[k]) o[k](...a); } }),
    music: Music,
    get muted() { return muted; },
    set muted(v) { setMuted(v); },
    get musicOn() { return musicOn; },
    set musicOn(v) { setMusic(v); },
  };
})();
const SFX = Audio8.sfx;
