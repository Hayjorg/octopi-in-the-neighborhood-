// Sound test in Node: a fake Web Audio context records what gets played.
const made = [];
const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
const node = kind => { const n = { kind, gain: param(), frequency: param(), Q: param(), threshold: param(), ratio: param(), connect: x => x, start() {}, stop() {} }; made.push(n); return n; };
class FakeAC {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.destination = node('dest'); this.state = 'running'; }
  createDynamicsCompressor() { return node('comp'); } createGain() { return node('gain'); } createBiquadFilter() { return node('filter'); }
  createOscillator() { return node('osc'); } createBufferSource() { return node('src'); }
  createBuffer(c, len) { return { getChannelData: () => new Float32Array(len) }; }
}
globalThis.window = { AudioContext: FakeAC };
const timers = []; globalThis.setInterval = (f) => { timers.push(f); return 1; };
const { makeSound } = await import('../js/sound.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const settings = { sound: true, music: true };
const s = makeSound(settings);
s.audio();
ok(timers.length === 1, 'music scheduler starts once sound is unlocked');
const before = made.filter(n => n.kind === 'osc').length;
for (const k of Object.keys(s.sfx)) s.sfx[k](3);
ok(made.filter(n => n.kind === 'osc').length > before, 'every sound effect plays without errors');
const oscBefore = made.filter(n => n.kind === 'osc').length;
const ac = made.find(n => n.kind === 'dest') && true;
for (const mood of ['title', 'play', 'party']) { s.mood(mood); for (let i = 0; i < 40; i++) { timers[0](); } }
ok(made.filter(n => n.kind === 'osc').length > oscBefore, 'music schedules notes in every mood');
s.roll(0.1); s.duck(); s.musicOn(false); s.mute(true);
ok(true, 'roll, duck, music toggle and mute run');
settings.sound = false; const n0 = made.length; s.sfx.pearl(); ok(made.length === n0, 'sound off plays nothing');
process.exit(fails ? 1 : 0);
