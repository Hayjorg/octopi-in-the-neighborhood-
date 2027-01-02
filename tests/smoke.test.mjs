// Smoke test of the whole game page in Node: real Three.js scene, a fake renderer, simulated phone tilt.
// Run: NODE_PATH=<dir with jsdom> node tests/smoke.test.mjs
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(process.env.JSDOM_FROM || import.meta.url);
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://hayjorg.github.io/test/', pretendToBeVisual: true });
const w = dom.window;
w.matchMedia = () => ({ matches: false, addEventListener() {} });
let rendered = 0;
w.__OCTOPI_RENDERER__ = () => ({ setPixelRatio() {}, setSize() {}, render() { rendered++; }, shadowMap: {} });
w.WebSocket = class { constructor() { setTimeout(() => this.onopen && this.onopen(), 0); } send(s) { (w.__sent ||= []).push(s); } close() {} };
for (const k of ['window', 'document', 'navigator', 'localStorage', 'location', 'screen', 'innerWidth', 'innerHeight', 'matchMedia', 'WebSocket', 'getComputedStyle']) {
  try { Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true }); } catch (e) {}
}
globalThis.addEventListener = w.addEventListener.bind(w);
globalThis.requestAnimationFrame = () => 0;
const errors = []; w.addEventListener('error', e => errors.push(e.message));
await import('../js/game.js');
const { buildTray, tilePath, autopilot } = await import('../js/physics.js');
const THREE = await import('../vendor/three.module.min.js');
const G = w.__octopi;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
ok(!!G && G.state.mode === 'title' && rendered === 0, 'page boots to the title screen');
ok(w.document.getElementById('panel').classList.contains('title') && /Last aboard/i.test(w.document.getElementById('sumoBtn').textContent), 'title shows mode tiles with a line each');
ok(w.document.getElementById('pCode').textContent.length === 4, 'pairing code shows on the GitHub host');
G.go(); for (let i = 0; i < 100; i++) G.frame(1 / 60);
ok(G.state.mode === 'play', 'play starts after the ready pause');
G.keys.add('ArrowUp'); const z0 = G.ball.p.z; for (let i = 0; i < 30; i++) G.frame(1 / 60); G.keys.delete('ArrowUp');
ok(G.ball.p.z < z0 - 0.1, 'arrow up rolls the ball forward');
ok(G.quirks.personas().join(',') === 'Barnaby,Pip,Coral Mae,Sunny,Fizz,Toffee', 'six neighbors each have a name');
const hat0 = G.quirks.hatName; G.quirks.nextHat(); ok(G.quirks.hatName !== hat0, 'hat swaps to ' + G.quirks.hatName);
G.blub(); for (let i = 0; i < 30; i++) G.frame(1 / 60);
G.onPad({ k: 'pad', id: 'hatphone', x: 0, y: 0, vw: 0, go: 0, ht: 0, bb: 0 }); G.onPad({ k: 'pad', id: 'hatphone', x: 0, y: 0, vw: 0, go: 0, ht: 1, bb: 1 });
for (let i = 0; i < 120; i++) G.frame(1 / 60);
ok(true, 'ink blub and phone hat/blub buttons run');
ok(/Coral cul-de-sac · \d+ s · pearls/.test(G.tvInfo()), 'phones get a status line: ' + G.tvInfo());
G.togglePause(true); const pz = G.ball.p.z, tl = G.state.timeLeft; G.keys.add('ArrowUp'); for (let i = 0; i < 30; i++) G.frame(1 / 60); G.keys.delete('ArrowUp');
ok(G.state.paused && !w.document.getElementById('pause').hidden && G.ball.p.z === pz && G.state.timeLeft === tl, 'pause freezes the ball and the clock');
G.go(); for (let i = 0; i < 5; i++) G.frame(1 / 60); ok(!G.state.paused && w.document.getElementById('pause').hidden, 'Play on the phone resumes and hides the pause card');
G.onPad({ k: 'pad', id: 'hatphone', x: 0, y: 0, vw: 0, go: 0, ht: 1, bb: 1, ps: 1 });
ok(G.state.paused, 'Pause on a phone pauses the big screen'); G.togglePause(false);
G.toggleView(); for (let i = 0; i < 10; i++) G.frame(1 / 60);
ok(G.settings.view === 'first' && !w.document.getElementById('fp').hidden, 'first-person view turns on');
G.toggleView();
// finish every tray with a simulated phone that tilts toward the next tile
for (let li = 0; li < G.LEVELS_N; li++) {
  if (li > 0) { G.go(); for (let i = 0; i < 100; i++) G.frame(1 / 60); }
  const path = tilePath(G.tray), st = {}; let f = 0;
  while (G.state.mode === 'play' && f++ < 60 * 120) {
    const a = autopilot(path, G.ball, st), dx = a.sx, dz = -a.sy, y = G.yaw;
    const sx = dx * Math.cos(y) + dz * -Math.sin(y), sy = dx * -Math.sin(y) + dz * -Math.cos(y);
    G.onPad({ k: 'pad', id: 'testphone', x: sx, y: sy, vw: 0, go: 0 });
    G.frame(1 / 60);
  }
  ok(G.state.mode === 'clear', `tray ${li + 1} (${G.tray.name}) cleared with phone tilt, ${G.state.timeLeft.toFixed(1)} s left`);
}
G.go(); ok(G.state.mode === 'finish', 'last tray leads to the total score');
const gh = JSON.parse(w.localStorage.getItem('octopi.ghost0') || 'null');
ok(gh && gh.time > 1 && gh.pts.length > 10, `a ghost of the tray 1 run was saved (${gh && gh.pts.length} points, ${gh && gh.time} s)`);
G.toTitle(); G.state.li = 0; G.go(); for (let i = 0; i < 120; i++) G.frame(1 / 60);
ok(G.ghostMesh.visible && G.ghost.play && G.ghostMesh.position.distanceTo({ x: gh.pts[0][0], y: gh.pts[0][1], z: gh.pts[0][2] }) > 0.01, 'the ghost replays the saved run on the next try');
const saved = JSON.parse(w.localStorage.getItem('octopi.trays') || '{}');
ok(Object.keys(saved).length === G.LEVELS_N && Object.values(saved).every(b => b.medal >= 1), 'every cleared tray saved a medal');
const bank0 = G.bank(); ok(bank0 > 0, `pearls brought home go in the bank (${bank0})`);
G.toTitle(); G.showShop(); const buyBtn = w.document.querySelector('#pText button.hat[data-act=buy]');
const price = +buyBtn.textContent.match(/\d+/)[0]; buyBtn.click();
ok(bank0 >= price ? G.bank() === bank0 - price && G.quirks.hatIdx === +buyBtn.dataset.i : G.bank() === bank0, `buying a ${price}-pearl hat works when you can afford it`);
G.toTitle(); G.showPicker(); const cards = w.document.querySelectorAll('#pText button.tray');
ok(cards.length === G.LEVELS_N && /best/.test(cards[0].textContent), 'tray picker lists every tray with its best');
cards[2].click(); ok(G.state.li === 2 && G.state.mode === 'ready', 'picking a tray starts it');
G.toTitle();
// race: player 1 is steered by a simulated phone, three neighbor bots fill the other seats
G.startRace(0);
const rpath = tilePath(G.tray), rst = {}; let rf = 0;
while (G.state.mode !== 'raceDone' && rf++ < 60 * 130) {
  const me = G.race.players[0]; const a = autopilot(rpath, me.ball, rst);
  G.onPad({ k: 'pad', id: G.phoneOrder[0], x: a.sx, y: a.sy, vw: 0, go: 0, ht: 1, bb: 1 });
  G.frame(1 / 60);
}
const res = G.race.results();
ok(G.state.mode === 'raceDone' && res[0].place === 1, `race finished: winner ${res[0].name}, ${res.filter(p => p.place).length} of 4 home in ${G.race.time.toFixed(1)} s`);
ok(G.race.players[0].human && !G.race.players[2].human, 'seat 1 is the phone player, empty seats are neighbor bots');
G.go(); for (let i = 0; i < 30; i++) G.frame(1 / 60);
ok(G.state.race && G.tray.name === 'Mailbox pier', 'next race tray starts');
ok(G.race.players.every(p => p.ballG.visible && p.pod.visible), 'every racer is visible again in the next round');
G.toTitle(); G.frame(1 / 60); ok(G.state.mode === 'title' && !G.state.race, 'menu returns to the title');
// sumo raft: the player holds still; bots shove, the raft shrinks, someone wins
for (const [id, ph] of G.phones) if (id !== G.phoneOrder[0]) ph.last = -1e9;
G.startSumo(); const tiles0 = G.tray.grid.flat().filter(Boolean).length; let sf = 0;
while (G.state.mode !== 'raceDone' && sf++ < 60 * 200) { G.onPad({ k: 'pad', id: G.phoneOrder[0], x: 0, y: 0, vw: 0, go: 0, ht: 1, bb: 1 }); G.frame(1 / 60); }
const sres = G.race.results(), tiles1 = G.tray.grid.flat().filter(Boolean).length;
ok(G.state.mode === 'raceDone' && sres[0].place === 1 && new Set(sres.map(p => p.place)).size === 4, `sumo ended in ${G.race.time.toFixed(1)} s, winner ${sres[0].name}, places ${sres.map(p => p.place).join(',')}`);
const st2 = G.roundStats(), anyTwo = st2.some(x => Object.values(x).some(n => n >= 2));
ok(st2.reduce((a, x) => a + x.clonk + x.fall, 0) > 0 && (!anyTwo || !!w.document.querySelector('#pText .awards')), 'sumo counts bumps and splashes and hands out round awards: ' + (w.document.querySelector('#pText .awards')?.textContent || 'none'));
ok(tiles1 < tiles0, `raft shrank from ${tiles0} to ${tiles1} tiles`);
G.go(); for (let i = 0; i < 10; i++) G.frame(1 / 60); ok(G.state.sumo && G.state.race, 'Sumo again restarts the raft');
ok(G.race.players.every(p => p.ballG.visible && p.pod.visible), 'octopi knocked off last round are back on the raft');
// pearl grab: bots chase pearls for 60 seconds; pearls keep coming back
for (const [id, ph] of G.phones) if (id !== G.phoneOrder[0]) ph.last = -1e9; // only the test phone is still holding on
G.startGrab(); let gf = 0;
while (G.state.mode !== 'raceDone' && gf++ < 60 * 70) { G.onPad({ k: 'pad', id: G.phoneOrder[0], x: 0, y: 0, vw: 0, go: 0, ht: 1, bb: 1 }); G.frame(1 / 60); }
const board = w.document.querySelector('#pText .board');
ok(!!board && /after 3 rounds/.test(board.textContent) && board.querySelectorAll('.brow').length === 4, 'scoreboard shows 4 rows after 3 party rounds');
const gres = G.race.results(), total = gres.reduce((a, p) => a + p.pearls, 0);
ok(G.state.mode === 'raceDone' && total > G.tray.pearls.length && gres[0].pearls >= gres[3].pearls, `pearl grab ended at ${G.race.time.toFixed(0)} s with ${total} pearls grabbed (winner ${gres[0].name}, ${gres[0].pearls})`);
G.go(); for (let i = 0; i < 10; i++) G.frame(1 / 60); ok(G.state.grab, 'Grab again restarts');
// golden shell: someone grabs it, the bots chase and steal it, longest holder wins
for (const [id, ph] of G.phones) if (id !== G.phoneOrder[0]) ph.last = -1e9;
G.startShell(); let sf2 = 0, steals = 0;
while (G.state.mode !== 'raceDone' && sf2++ < 60 * 70) { G.onPad({ k: 'pad', id: G.phoneOrder[0], x: 0, y: 0, vw: 0, go: 0, ht: 1, bb: 1 }); G.frame(1 / 60); if (G.race.shell.holder && G.race.shell.cool > 1.1) steals++; }
const sres2 = G.race.results(), held = sres2.reduce((a, p) => a + p.shellT, 0);
ok(G.state.mode === 'raceDone' && held > 40 && sres2[0].shellT >= sres2[3].shellT, `golden shell ended: held ${held.toFixed(0)} s in total, winner ${sres2[0].name} with ${sres2[0].shellT.toFixed(0)} s, about ${Math.round(steals / 12)} steals`);
ok(/held it/.test(w.document.getElementById('pText').textContent), 'golden shell results show how long each held it');
G.go(); for (let i = 0; i < 10; i++) G.frame(1 / 60); ok(G.state.shell && G.state.race, 'Shell again restarts');
// gamepad: A resumes from pause and starts the next party round
const gpad = { index: 0, axes: [0, 0], buttons: [0, 1, 2, 3].map(() => ({ pressed: false })) };
w.navigator.getGamepads = () => [gpad];
const pressA = () => { gpad.buttons[0].pressed = true; G.frame(1 / 60); G.frame(1 / 60); gpad.buttons[0].pressed = false; G.frame(1 / 60); };
G.togglePause(true); pressA(); ok(!G.state.paused, 'A on a gamepad resumes from pause in a party round');
G.state.mode = 'raceDone'; pressA(); ok(G.state.mode === 'ready' && G.state.shell, 'A on a gamepad starts the next party round');
w.navigator.getGamepads = () => [];
// phone seats: a short dropout keeps its seat, a phone that left gives it up
G.phones.clear(); G.phoneOrder.length = 0;
const join = id => G.onPad({ k: 'pad', id, x: 0, y: 0 }), quiet = (id, s) => { G.phones.get(id).last = performance.now() - s * 1000; };
['a', 'b', 'c', 'd'].forEach(join); quiet('b', 5); join('e'); G.seatWaiting();
ok(G.phoneOrder.join() === 'a,b,c,d,e', 'a short dropout keeps its seat while a fifth phone waits');
quiet('b', 20); G.seatWaiting(); ok(G.phoneOrder.join() === 'a,e,c,d', 'the waiting phone gets the seat of one that left');
quiet('c', 20); join('f'); ok(G.phoneOrder.join() === 'a,e,f,d', 'a new phone gets the seat of one that left');
join('b'); ok(G.phoneOrder.join() === 'a,e,f,d,b', 'a phone that comes back late waits for a seat');
// graphics memory: every material and texture copy of an old tray is released; shared pictures stay
const freedSet = new Set(); let made = 0, copies = 0, shared = 0;
for (let n = 0; n < 20; n++) {
  const mats = new Set(); G.trayG.traverse(o => [].concat(o.material || []).forEach(m => mats.add(m)));
  made += mats.size; mats.forEach(m => m.addEventListener('dispose', () => freedSet.add(m)));
  const [own, other] = [...mats]; own.map = new THREE.Texture(); own.userData.ownMap = true; own.map.addEventListener('dispose', () => copies++);
  other.map = new THREE.Texture(); other.map.addEventListener('dispose', () => shared++);
  if (n % 2) G.startSumo(); else G.startRace(n % G.LEVELS_N);
}
ok(freedSet.size === made && copies === 20 && shared === 0, `20 tray rebuilds released ${freedSet.size} of ${made} materials and ${copies} of 20 texture copies`);
ok(rendered > 100, `rendered ${rendered} frames`);
ok(errors.length === 0, 'no page errors ' + errors.join('; '));
process.exit(fails ? 1 : 0);
