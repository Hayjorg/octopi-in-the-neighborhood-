// Sound for Octopi in the Neighborhood: every noise and note is made here with the Web Audio synth,
// so there are no sound files to download or license. Music is a little made-up seaside tune.
export function makeSound(settings) {
  let ac = null, master = null, sfxBus = null, musicBus = null, rollGain = null, noise = null;
  const S = {};

  function audio() {
    if (ac || !settings.sound) { if (ac && ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
      master = ac.createGain(); master.gain.value = 0.9; master.connect(comp).connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.connect(master);
      musicBus = ac.createGain(); musicBus.gain.value = settings.music === false ? 0 : 0.5; musicBus.connect(master);
      const len = ac.sampleRate * 2; noise = ac.createBuffer(1, len, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
      rollGain = ac.createGain(); rollGain.gain.value = 0;
      src.connect(lp).connect(rollGain).connect(sfxBus); src.start();
      startMusic();
    } catch (e) { ac = null; }
  }

  function tone(f, dur = 0.15, type = 'sine', vol = 0.2, to = null, delay = 0, bus = sfxBus) {
    if (!ac || !settings.sound) return;
    const t0 = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(bus); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  // a short burst of filtered noise: splashes, whooshes, the crowd
  function hiss(dur, from, to, vol = 0.2, type = 'bandpass', delay = 0) {
    if (!ac || !settings.sound) return;
    const t0 = ac.currentTime + delay, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise; f.type = type; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(sfxBus); src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
  }

  const sfx = {
    bump: v => tone(90 + v * 8, 0.12, 'sine', Math.min(0.35, v * 0.05)),
    post: () => { tone(520, 0.1, 'square', 0.07); tone(780, 0.12, 'triangle', 0.1, null, 0.04); },
    pearl: () => { tone(880, 0.12, 'triangle', 0.15); tone(1320, 0.2, 'triangle', 0.12, null, 0.07); tone(1760, 0.18, 'sine', 0.05, null, 0.13); },
    check: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.13, null, i * 0.08)),
    fall: () => { tone(700, 0.7, 'sine', 0.16, 120); hiss(0.5, 2400, 500, 0.12, 'bandpass', 0.45); },
    splash: () => { hiss(0.55, 3000, 400, 0.22); tone(180, 0.25, 'sine', 0.12, 60, 0.02); },
    goal: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, null, i * 0.09)); sfx.cheer(0.25); },
    tick: () => tone(1200, 0.05, 'square', 0.05),
    go: () => { tone(784, 0.12, 'triangle', 0.15); tone(1568, 0.3, 'triangle', 0.13, null, 0.1); },
    boing: () => { tone(180, 0.35, 'triangle', 0.18, 720); tone(360, 0.25, 'sine', 0.08, 1100, 0.04); },
    swirl: () => { tone(500, 0.6, 'sine', 0.1, 180); hiss(0.6, 1800, 300, 0.08); },
    pinch: () => { tone(1400, 0.04, 'square', 0.07); tone(1100, 0.04, 'square', 0.07, null, 0.07); },
    whoosh: () => hiss(0.35, 500, 2600, 0.12),
    click: () => tone(660, 0.05, 'triangle', 0.08),
    shrink: () => { tone(220, 0.5, 'sawtooth', 0.05, 110); hiss(0.5, 800, 200, 0.08, 'lowpass'); },
    cheer: (delay = 0) => { for (let i = 0; i < 5; i++) hiss(0.6 + Math.random() * 0.3, 900 + Math.random() * 600, 1400, 0.05, 'bandpass', delay + i * 0.05); },
    blub: () => { tone(220, 0.35, 'sine', 0.25, 70); tone(330, 0.2, 'triangle', 0.08, 140, 0.05); tone(900, 0.08, 'sine', 0.06, 1400, 0.25); },
    chatter: () => { const b = 300 + Math.random() * 300; for (let i = 0; i < 3; i++) tone(b * (0.8 + Math.random() * 0.5), 0.07, 'triangle', 0.05, null, i * 0.08); },
  };

  /* ---------- music: a gentle seaside loop, notes picked on the fly from one scale ---------- */
  const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: always sounds friendly
  const MOODS = { title: { bpm: 84, root: 57, busy: 0.35 }, play: { bpm: 100, root: 60, busy: 0.55 }, party: { bpm: 118, root: 62, busy: 0.7 } };
  let mood = 'title', nextT = 0, beat = 0, timer = null, melodyIdx = 5;
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  const note = (deg, oct, root) => root + SCALE[((deg % 5) + 5) % 5] + 12 * (oct + Math.floor(deg / 5));
  function startMusic() {
    if (timer || !ac) return;
    nextT = ac.currentTime + 0.1;
    timer = setInterval(schedule, 60);
  }
  function schedule() {
    if (!ac || !settings.sound) return;
    const m = MOODS[mood] || MOODS.title, step = 60 / m.bpm / 2; // eighth notes
    while (nextT < ac.currentTime + 0.25) {
      const d = nextT - ac.currentTime, bar = Math.floor(beat / 8) % 4, chord = [0, 3, 4, 2][bar];
      if (beat % 4 === 0) tone(midi(note(chord, -1, m.root - 12)), step * 3.5, 'sine', 0.16, null, d, musicBus); // bass
      if (beat % 8 === 4) tone(midi(note(chord + 2, -1, m.root)), step * 2, 'triangle', 0.05, null, d, musicBus); // offbeat chord tone
      if (Math.random() < m.busy) { // marimba-ish melody that wanders around the chord
        melodyIdx = Math.max(2, Math.min(11, melodyIdx + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
        if (beat % 2 === 0 && Math.random() < 0.5) melodyIdx += (chord - (melodyIdx % 5)) > 0 ? 1 : 0;
        tone(midi(note(melodyIdx, 0, m.root)), step * 1.6, 'triangle', 0.07, null, d, musicBus);
      }
      if (beat % 2 === 1 && Math.random() < 0.6) { // a soft shaker
        const t0 = nextT, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = noise; f.type = 'highpass'; f.frequency.value = 6000; g.gain.setValueAtTime(0.025, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.05);
        src.connect(f).connect(g).connect(musicBus); src.start(t0, Math.random()); src.stop(t0 + 0.06);
      }
      nextT += step; beat++;
    }
  }

  S.audio = audio; S.tone = tone; S.sfx = sfx;
  S.roll = level => { if (rollGain && ac) rollGain.gain.setTargetAtTime(level, ac.currentTime, 0.05); };
  S.mood = m => { if (MOODS[m]) mood = m; };
  S.musicOn = on => { if (musicBus && ac) musicBus.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.3); };
  S.duck = (sec = 1.2) => { if (musicBus && ac && settings.music !== false) { const t = ac.currentTime; musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(0.15, t); musicBus.gain.linearRampToValueAtTime(0.5, t + sec); } };
  S.mute = off => { if (master && ac) master.gain.setTargetAtTime(off ? 0 : 0.9, ac.currentTime, 0.05); };
  return S;
}
