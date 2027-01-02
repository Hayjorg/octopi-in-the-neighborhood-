// Octopi in the Neighborhood: the big-screen game. Tilt the tray, roll Squidge home.
import * as THREE from '../vendor/three.module.min.js';
import { mat, PALETTE, glassMat } from './look.js?v=1798899263';
import { LEVELS } from './levels.js?v=1798899263';
import { T, R, buildTray, newBall, step, tiltFromStick, easeTilt } from './physics.js?v=1798899263';
import { makeSquidge } from './squidge.js?v=1798899263';
import { joinRoom, canPair, makeCode } from './net.js?v=1798899263';
import { tiltReader, lockScreen } from './tilt.js?v=1798899263';
import { makeJuice } from './juice.js?v=1798899263';
import { makeQuirks, HATS, HAT_PRICE } from './quirks.js?v=1798899263';
import { findPads, applyPads, padMeshes, animatePads, findCrabs, moveCrabs, crabHit, crabMeshes, animateCrabs } from './pads.js?v=1798899263';
import { makeSound } from './sound.js?v=1798899263';
import { makeRace, RACERS, sumoRows, shrinkRaft, GRAB_ROWS, GRAB_TIME, SHELL_ROWS, SHELL_TIME } from './race.js?v=1798899263';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const store = {
  get(k, d) { try { const v = localStorage.getItem('octopi.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('octopi.' + k, JSON.stringify(v)); } catch (e) {} }
};
const settings = Object.assign({ view: 'third', fov: 85, horizon: true, comfort: true, sound: true, music: true, bots: 'normal', ghost: true }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);

/* ---------- scene ---------- */
const canvas = $('view');
const makeRenderer = window.__OCTOPI_RENDERER__ || (c => new THREE.WebGLRenderer({ canvas: c, antialias: true }));
const renderer = makeRenderer(canvas);
// quality: start lighter on phones, then step down if frames run slow (checked every 2 seconds)
const quality = { ratio: Math.min((Math.min(screen.width || 1e4, screen.height || 1e4) < 600) ? 1.5 : 2, window.devicePixelRatio || 1), slow: 0, frames: 0, t: 0 };
renderer.setPixelRatio(quality.ratio);
function tuneQuality(dt) {
  quality.frames++; quality.t += dt; if (dt > 1 / 45) quality.slow++;
  if (quality.t < 2) return;
  if (quality.slow / quality.frames > 0.3 && quality.ratio > 1) {
    quality.ratio = Math.max(1, quality.ratio - 0.5); renderer.setPixelRatio(quality.ratio); resize();
    if (quality.ratio === 1 && sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  }
  quality.slow = quality.frames = 0; quality.t = 0;
}
renderer.shadowMap.enabled = true;
const SEA = 0x0c6b86;
const scene = new THREE.Scene();
scene.background = new THREE.Color(SEA);
scene.fog = new THREE.Fog(SEA, 22, 80);
const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.03, 300);
scene.add(new THREE.HemisphereLight(0xd8f7ff, 0x0e3f52, 1.15));
const sun = new THREE.DirectionalLight(0xfff0d2, 1.7);
sun.position.set(5, 14, 6); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
scene.add(sun, sun.target);

const pivot = new THREE.Group(), inner = new THREE.Group(), trayG = new THREE.Group();
scene.add(pivot); pivot.add(inner); inner.add(trayG);

// the neighborhood far below: shell houses on the sea floor, and rising bubbles
const town = new THREE.Group(); scene.add(town);
const neighbors = [], seabedMat = mat({ color: 0x2a8f8f, roughness: 1 }), houseMats = [];
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), seabedMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -16; town.add(floor);
  const shellColors = [0xffb4a2, 0xf6d186, 0xb5e48c, 0xcdb4db, 0x9bf6ff, 0xffc6ff];
  const dome = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), door = new THREE.CircleGeometry(0.32, 16);
  const doorMat = mat({ color: 0x23324a });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = 14 + rnd() * 34, s = 2.2 + rnd() * 2.8;
    const h = new THREE.Mesh(dome, mat({ color: shellColors[i % shellColors.length], roughness: 0.7 }));
    houseMats.push(h.material); h.scale.set(s, s * (0.8 + rnd() * 0.5), s); h.position.set(Math.cos(a) * d + 6, -16, Math.sin(a) * d + 10); town.add(h);
    const dr = new THREE.Mesh(door, doorMat); dr.scale.setScalar(s * 0.9);
    dr.position.set(h.position.x - Math.cos(a) * s * 0.98, -16 + s * 0.3, h.position.z - Math.sin(a) * s * 0.98);
    dr.lookAt(h.position.x - Math.cos(a) * 10, dr.position.y, h.position.z - Math.sin(a) * 10); town.add(dr);
  }
  // the neighbors: a few octopi hanging out by their front doors, waving as you roll past
  const neighborColors = [0x9b5de5, 0x00bbf9, 0xf15bb5, 0xfee440, 0x00f5d4, 0xff9f1c];
  for (let i = 0; i < 6; i++) {
    const nb = makeSquidge(neighborColors[i]), a = (i / 6) * Math.PI * 2 + 0.4, d = 12 + (i % 3) * 7;
    nb.group.scale.setScalar(4); nb.group.position.set(Math.cos(a) * d + 6, -16 + 1.9, Math.sin(a) * d + 10);
    nb.group.lookAt(6, -16 + 1.9, 10); nb.group.rotateY(Math.PI);
    town.add(nb.group); neighbors.push({ nb, phase: i * 1.3, colorHex: '#' + neighborColors[i].toString(16).padStart(6, '0') });
  }
  const kelp = new THREE.CylinderGeometry(0.12, 0.2, 1, 6), kelpMat = mat({ color: 0x3d9a5b });
  for (let i = 0; i < 40; i++) {
    const k = new THREE.Mesh(kelp, kelpMat), hgt = 4 + rnd() * 8;
    k.scale.y = hgt; k.position.set((rnd() - 0.4) * 90, -16 + hgt / 2, (rnd() - 0.3) * 90); k.rotation.z = (rnd() - 0.5) * 0.3; town.add(k);
  }
}
const bubbleGeo = new THREE.BufferGeometry(), BN = 260, bubblePos = new Float32Array(BN * 3);
for (let i = 0; i < BN; i++) { bubblePos[i * 3] = (Math.random() - 0.5) * 60; bubblePos[i * 3 + 1] = -16 + Math.random() * 30; bubblePos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
const bubbles = new THREE.Points(bubbleGeo, new THREE.PointsMaterial({ color: 0xe8fbff, size: 0.12, transparent: true, opacity: 0.55, depthWrite: false }));
town.add(bubbles);

/* ---------- the ball and Squidge ---------- */
const ballG = new THREE.Group(); inner.add(ballG);
// the ghost: a see-through ball that replays your fastest run of this tray (kept on the device)
const GHOST_HZ = 15;
const ghostMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 14), new THREE.MeshBasicMaterial({ color: 0xbde0fe, transparent: true, opacity: 0.32, depthWrite: false }));
ghostMesh.visible = false; inner.add(ghostMesh);
const ghost = { rec: [], t: 0, play: null, next: 0 };
const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24),
  glassMat());
glass.castShadow = true; ballG.add(glass);
const seam = new THREE.Mesh(new THREE.TorusGeometry(R * 0.995, 0.012, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
ballG.add(seam);
for (let i = 0; i < 7; i++) {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.02 + Math.random() * 0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
  b.position.setFromSphericalCoords(R * 0.88, Math.random() * Math.PI, Math.random() * Math.PI * 2); ballG.add(b);
}
const squidge = makeSquidge(0xff7a6b);
const pod = new THREE.Group(); pod.add(squidge.group); inner.add(pod);
squidge.group.traverse(o => { o.castShadow = false; });
const race = makeRace({ inner });
// the golden shell for the Golden shell mode: floats over whoever holds it
const goldShell = new THREE.Group(); goldShell.visible = false; inner.add(goldShell);
{
  const gm = mat({ color: PALETTE.gold, emissive: 0x7a5a00, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.3 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), gm); dome.scale.set(1, 0.6, 1.2); goldShell.add(dome);
  for (let k = -2; k <= 2; k++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 6, 20, Math.PI), gm); rib.rotation.y = k * 0.3; rib.scale.set(1, 0.62, 1.2); goldShell.add(rib); }
  const glow = new THREE.PointLight(0xffd166, 1.2, 4); glow.position.y = 0.3; goldShell.add(glow);
}
const juice = makeJuice(inner);

/* ---------- painted pictures ---------- */
// Loaded once each and shared, so never dispose them. Until (or unless) the file loads, things keep their plain color.
const texCache = {};
function floorTexture(name, done) {
  if (texCache[name]) { done(texCache[name]); return; }
  new THREE.TextureLoader().load('textures/' + name, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[name] = t; done(t); }, undefined, () => {});
}
// put a picture on a material; color tints it, repeat tiles it (only for pictures used in one place)
function paint(m, name, color = 0xffffff, repeat = null) {
  if (window.__OCTOPI_RENDERER__) return;
  floorTexture(name, tex => {
    if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat[0], repeat[1]); tex.needsUpdate = true; }
    m.map = tex; m.color.set(color); m.needsUpdate = true;
  });
}
paint(seabedMat, 'seabed.jpg', 0x66d0d6, [40, 40]);
houseMats.forEach(m => paint(m, 'shell_house.jpg', m.color.getHex(), [2, 1]));

/* ---------- trays ---------- */
const THEMES = [
  { floor: 0xead7a8, edge: 0xd9bf86, wall: 0x7a5a42, post: 0xff8c69, tex: 'sand.jpg', wallTex: 'wall.jpg' },
  { floor: 0xc08a5b, edge: 0xa8744a, wall: 0x6b4a33, post: 0xffd166, tex: 'planks.jpg', wallTex: 'wall_pier.jpg' },
  { floor: 0x86654a, edge: 0x6f5039, wall: 0xc9a24a, post: 0x8ecae6, tex: 'wreck.jpg', wallTex: 'wall_wreck.jpg' },
  { floor: 0x7fb98a, edge: 0x6faa7b, wall: 0x5b6b4a, post: 0xffd166, tex: 'kelp.jpg', wallTex: 'wall_kelp.jpg' },
  { floor: 0xffc8dd, edge: 0xf3b4cc, wall: 0x9a6a78, post: 0x3a86ff, tex: 'reef.jpg', wallTex: 'wall.jpg' },
];
// which look each tray gets, in the order of LEVELS (sand, pier, wreck, kelp, reef)
const TRAY_LOOK = [0, 1, 2, 3, 4, 1, 4, 3, 0, 2];
const lookOf = li => TRAY_LOOK[li % TRAY_LOOK.length];
// take a tray's old meshes off the graphics card: shapes, materials, and any texture copy made just for them
function freeMeshes(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { if (m.userData.ownMap && m.map) m.map.dispose(); m.dispose(); } // shared pictures in texCache stay
    if (o.isInstancedMesh) o.dispose();
  });
}
let tray = null, ball = null, pearlMeshes = [], clam = null, boxes = [];
function buildMeshes(look) {
  for (const c of [...trayG.children]) { trayG.remove(c); freeMeshes(c); }
  const th = THEMES[look];
  const floors = [], walls = [];
  for (let r = 0; r < tray.H; r++) for (let c = 0; c < tray.W; c++) { if (tray.grid[r][c] === 1) floors.push([r, c]); if (tray.grid[r][c] === 2) walls.push([r, c]); }
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  const fl = new THREE.InstancedMesh(new THREE.BoxGeometry(T, 0.6, T), mat({ roughness: 0.85 }), Math.max(1, floors.length));
  floors.forEach(([r, c], i) => { m4.makeTranslation(c * T, -0.3, r * T); fl.setMatrixAt(i, m4); fl.setColorAt(i, col.set((r + c) % 2 ? th.floor : th.edge)); });
  fl.count = floors.length; fl.receiveShadow = true; trayG.add(fl);
  if (th.tex && !window.__OCTOPI_RENDERER__) floorTexture(th.tex, tex => { // painted texture, when the file is there
    if (!fl.parent) return;
    fl.material.map = tex; fl.material.needsUpdate = true;
    const tint = th.tint || [0xffffff, 0xeeeeee];
    floors.forEach(([r, c], i) => fl.setColorAt(i, col.set(tint[(r + c) % 2])));
    fl.instanceColor.needsUpdate = true;
  });
  if (walls.length) {
    const wl = new THREE.InstancedMesh(new THREE.BoxGeometry(T, 1.8, T), mat({ color: th.wall, roughness: 0.7 }), walls.length);
    walls.forEach(([r, c], i) => { m4.makeTranslation(c * T, 0.3, r * T); wl.setMatrixAt(i, m4); });
    wl.receiveShadow = true; wl.castShadow = true; trayG.add(wl);
    if (th.wallTex && !window.__OCTOPI_RENDERER__) floorTexture(th.wallTex, tex => { // painted walls; plain color until (or unless) the file loads
      if (!wl.parent) return;
      wl.material.map = tex; wl.material.color.set(0xffffff); wl.material.needsUpdate = true;
    });
  }
  for (const q of tray.posts) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 1, 18), mat({ color: th.post, roughness: 0.5 }));
    p.position.set(q.x, 0.5, q.z); p.castShadow = true; trayG.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat({ color: 0xffffff, roughness: 0.4 }));
    cap.position.set(q.x, 1, q.z); trayG.add(cap);
  }
  pearlMeshes = tray.pearls.map(pe => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), mat({ color: 0xfdf6ff, roughness: 0.15, metalness: 0.3, emissive: 0x332a44 }));
    m.position.set(pe.x, 0.45, pe.z); m.castShadow = true; trayG.add(m); return m;
  });
  for (const cp of tray.checkpoints) { // a little neighborhood mailbox marks the checkpoint
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.06, 8, 32), mat({ color: 0x2ec4b6, emissive: 0x0c4a45 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(cp.x, 0.03, cp.z); trayG.add(ring);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), mat({ color: 0x5b4636 }));
    post.position.set(cp.x + 0.85, 0.35, cp.z); trayG.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.36), mat({ color: 0x3a86ff }));
    box.position.set(cp.x + 0.85, 0.78, cp.z); trayG.add(box);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.08), mat({ color: 0xff595e }));
    flag.position.set(cp.x + 0.98, 0.84, cp.z + 0.1); trayG.add(flag); cp.flag = flag;
  }
  clam = null;
  if (tray.goal) { // the open clam: Squidge's front door
    clam = new THREE.Group(); clam.position.set(tray.goal.x, 0, tray.goal.z); trayG.add(clam);
    const shellMat = mat({ color: 0xffc8dd, roughness: 0.5, side: THREE.DoubleSide });
    const half = new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const lower = new THREE.Mesh(half, shellMat); lower.scale.y = 0.35; lower.position.y = 0.3; clam.add(lower);
    const hinge = new THREE.Group(); hinge.position.set(0, 0.3, -0.8); clam.add(hinge);
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
    upper.scale.y = 0.45; upper.position.z = 0.8; hinge.add(upper);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), mat({ color: 0xfff3b0, emissive: 0xffd166, emissiveIntensity: 1.2 }));
    glow.position.y = 0.32; clam.add(glow);
    clam.userData = { hinge, glow };
  }
  tray.pads = findPads(tray); padMeshes(tray.pads, trayG, paint); // boosters, springs, whirlpools, kelp, ice, clocks
  tray.crabs = findCrabs(tray); crabMeshes(tray.crabs, trayG);
  boxes = [fl];
}

/* ---------- sound: all made by the synth in sound.js ---------- */
const sound = makeSound(settings), sfx = sound.sfx, audio = sound.audio;
const quirks = makeQuirks({ squidge, inner, neighbors, sfx, flash });
function blub() { if (!state.race && (state.mode === 'play' || state.mode === 'ready')) { audio(); if (quirks.blub(ballG.position)) buzz(80); } }

/* ---------- input ---------- */
const keys = new Set();
addEventListener('keydown', e => {
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  keys.add(e.code); audio();
  if (e.repeat) return; // holding a key down doesn't repeat its button
  if (e.code === 'KeyV') toggleView();
  if (e.code === 'KeyB') blub();
  if (e.code === 'KeyH') quirks.nextHat();
  if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
  if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (state.paused) togglePause(); else go(); }
  if (e.code === 'KeyR' && state.mode === 'play') respawn(false);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const drag = { on: false, x0: 0, y0: 0, sx: 0, sy: 0, id: null };
canvas.addEventListener('pointerdown', e => { audio(); drag.on = true; drag.id = e.pointerId; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.sx = drag.sy = 0; try { canvas.setPointerCapture(e.pointerId); } catch (er) {} });
canvas.addEventListener('pointermove', e => { if (!drag.on || e.pointerId !== drag.id) return; drag.sx = clamp((e.clientX - drag.x0) / 70, -1, 1); drag.sy = clamp(-(e.clientY - drag.y0) / 70, -1, 1); });
const dragEnd = e => { if (e.pointerId !== drag.id) return; drag.on = false; drag.sx = drag.sy = 0; };
canvas.addEventListener('pointerup', dragEnd); canvas.addEventListener('pointercancel', dragEnd);
const selfTilt = tiltReader();
selfTilt.onTurn = () => flash('Screen turned: steering is the same. Recenter to change it.');
// any touch screen with a motion sensor API gets the tilt button (Android Chrome can report a fine pointer,
// for example with "Desktop site" on, so check touch support too)
const mq = q => !!(window.matchMedia && matchMedia(q).matches);
const smallScreen = Math.min(screen.width || 1e4, screen.height || 1e4) < 600; // a phone, not a TV or laptop
const tiltOK = !!window.DeviceOrientationEvent && (mq('(pointer: coarse)') || mq('(any-pointer: coarse)') || (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window);
const phones = new Map(); // id -> { x, y, last, vw, go }
const padPrev = []; // each gamepad's buttons last frame
// gamepad buttons work everywhere: solo, party rounds, results and the pause card (A = Play, Y = view)
function padButtons() {
  for (const gp of (navigator.getGamepads && navigator.getGamepads()) || []) {
    if (!gp || !gp.buttons) continue;
    const was = padPrev[gp.index] || {}, b0 = !!(gp.buttons[0] && gp.buttons[0].pressed), b3 = !!(gp.buttons[3] && gp.buttons[3].pressed);
    padPrev[gp.index] = { b0, b3 };
    if (b0 && !was.b0) go(); if (b3 && !was.b3) toggleView();
  }
}
function readStick() {
  let x = 0, y = 0, src = 'keys';
  const k = c => keys.has(c) ? 1 : 0;
  x += k('ArrowRight') + k('KeyD') - k('ArrowLeft') - k('KeyA');
  y += k('ArrowUp') + k('KeyW') - k('ArrowDown') - k('KeyS');
  if (drag.on) { x += drag.sx; y += drag.sy; src = 'drag'; }
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads || []) {
    if (!gp || !gp.axes || gp.axes.length < 2) continue;
    const ax = Math.abs(gp.axes[0]) > 0.15 ? gp.axes[0] : 0, ay = Math.abs(gp.axes[1]) > 0.15 ? -gp.axes[1] : 0;
    if (ax || ay) src = 'gamepad';
    x += ax; y += ay;
    break;
  }
  if (selfTilt.live) { const s = selfTilt.read(); x += s.x; y += s.y; src = 'tilt'; }
  const t = performance.now();
  let ph = null; for (const p of phones.values()) if (t - p.last < 1500 && (!ph || p.last > ph.last)) ph = p; // newest phone steers
  if (ph) { x += ph.x; y += ph.y; src = 'phone'; }
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), src };
}

/* ---------- pairing (only on the GitHub version; the claude.ai preview can't open network links) ---------- */
let room = null, code = '';
const phoneUrl = () => new URL('phone.html#' + code, location.href).href;
function setupPairing() {
  if (!canPair()) { $('pairBox').innerHTML = '<p>Phone tilt works on the GitHub Pages version of this game, where this card shows a QR code to scan. In this preview, play with the arrow keys, a gamepad, or by dragging on the screen.</p>'; return; }
  const kept = store.get('code', null);
  code = kept && Date.now() - kept.t < 6 * 3600e3 ? kept.code : makeCode();
  store.set('code', { code, t: Date.now() });
  $('pCode').textContent = code;
  $('pUrl').textContent = phoneUrl();
  try { if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(phoneUrl()); q.make(); $('pQR').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } } catch (e) {}
  room = joinRoom(code, 'tv', onPad, () => renderPairState());
  setInterval(() => { seatWaiting(); if (room) room.send({ k: 'tv', mode: state.mode, lvl: state.li, seats: phoneOrder.slice(0, 4), info: tvInfo(), paused: !!state.paused }); renderPairState(); }, 900);
}
// one short line for the phones, so players looking down at their controller know what's going on
function tvInfo() {
  if (state.paused) return 'Paused';
  if (!tray) return '';
  if (state.race) {
    if (state.shell) { const h = race.shell.holder; return state.mode === 'raceDone' ? 'Golden shell: round over' : `Golden shell · ${Math.max(0, Math.ceil(SHELL_TIME - race.time))} s left${h ? ` · ${h.name} has it` : ''}`; }
    const name = state.grab ? 'Pearl grab' : state.sumo ? 'Sumo raft' : `Race: ${tray.name}`;
    const left = state.grab ? ` · ${Math.max(0, Math.ceil(GRAB_TIME - race.time))} s left` : state.sumo ? ` · ${race.players.filter(p => !p.done).length} aboard` : '';
    return state.mode === 'raceDone' ? `${name}: round over` : name + left;
  }
  if (state.mode === 'title') return 'On the title screen';
  if (state.mode === 'picker' || state.mode === 'shop') return 'Choosing on the big screen';
  if (state.mode === 'clear') return `${tray.name} cleared!`;
  return `${state.li + 1}. ${tray.name} · ${Math.max(0, Math.ceil(state.timeLeft))} s · pearls ${state.pearls}/${tray.pearls.length}`;
}
function onPad(m) {
  if (typeof m.id !== 'string' || m.id.length > 40) return;
  if (m.k === 'ping' && Number.isFinite(m.t)) { room.send({ k: 'pong', id: m.id, t: m.t }); return; }
  if (m.k !== 'pad') return;
  let p = phones.get(m.id);
  const fresh = !p;
  if (!p) { p = { vw: m.vw | 0, go: m.go | 0, ht: m.ht | 0, bb: m.bb | 0, ps: m.ps | 0 }; phones.set(m.id, p); }
  p.x = clamp(+m.x || 0, -1, 1); p.y = clamp(+m.y || 0, -1, 1); p.last = performance.now();
  if ((m.vw | 0) > p.vw) toggleView(); p.vw = m.vw | 0;
  if ((m.go | 0) > p.go) go(); p.go = m.go | 0;
  if ((m.ht | 0) > p.ht) quirks.nextHat(); p.ht = m.ht | 0;
  if ((m.bb | 0) > p.bb) blub(); p.bb = m.bb | 0;
  if ((m.ps | 0) > (p.ps | 0)) togglePause(); p.ps = m.ps | 0;
  if (fresh) takeSeat(m.id);
  if (fresh) { flash(`Phone ${phoneOrder.indexOf(m.id) + 1} joined.`); sfx.check(); renderPairState(); }
}
// A phone that has been silent this long has left, and a new or waiting phone may take its seat.
// Until someone does, it keeps the seat, so a short dropout or a locked screen costs nothing.
const SEAT_HOLD = 15000;
const hasLeft = id => { const p = phones.get(id); return !p || performance.now() - p.last > SEAT_HOLD; };
function takeSeat(id) {
  if (phoneOrder.includes(id)) return;
  const i = phoneOrder.slice(0, 4).findIndex(hasLeft);
  if (i < 0) { phoneOrder.push(id); return; }
  phones.delete(phoneOrder[i]); phoneOrder[i] = id;
}
function seatWaiting() { // phones past the fourth are waiting: drop those that left, then fill any free seat
  for (let i = phoneOrder.length - 1; i >= 4; i--) if (hasLeft(phoneOrder[i])) phones.delete(phoneOrder.splice(i, 1)[0]);
  while (phoneOrder.length > 4 && phoneOrder.slice(0, 4).some(hasLeft)) {
    const id = phoneOrder.splice(4, 1)[0]; takeSeat(id); flash(`Phone ${phoneOrder.indexOf(id) + 1} joined.`);
  }
}
function buzz(ms, seat) { if (!room) return; const id = seat == null ? undefined : phoneOrder[seat]; if (seat != null && !id) return; room.send({ k: 'buzz', ms, id }); }
function renderPairState() {
  if (!canPair()) return;
  const t = performance.now(), n = [...phones.values()].filter(p => t - p.last < 3000).length;
  const ps = $('pSeats'); if (ps && ps.dataset.n !== String(n)) { ps.dataset.n = n; ps.innerHTML = RACERS.map((r, i) => `<span class="seat${i < n ? ' on' : ''}" style="--c:#${r.color.toString(16).padStart(6, '0')}">${i < n ? r.name : 'P' + (i + 1)}</span>`).join(''); }
  $('pState').textContent = navigator.onLine === false && !n ? 'No internet, so phones can\'t pair right now. This phone can still play by tilting, and keyboards and gamepads work.' : !room || !room.up ? 'Connecting to the pairing server…' : n ? `${n} phone${n > 1 ? 's' : ''} connected.` : 'Ready for phones.';
}

/* ---------- game flow ---------- */
const state = { mode: 'title', li: 0, timeLeft: 60, pearls: 0, total: 0, readyT: 0, lastTick: 0 };
let tiltCur = { x: 0, z: 0 }, yaw = 0, yawVel = 0, camYaw = 0, lookAhead = new THREE.Vector3(), anchor = new THREE.Vector3(), acc = 0;
// The ball is drawn between its last two physics steps, so it glides at any screen refresh rate.
const drawP = new THREE.Vector3(), prevP = new THREE.Vector3(), moved = new THREE.Vector3();
function placeBall() { drawP.copy(ball.p); prevP.copy(ball.p); anchor.copy(drawP); acc = 0; }
const camPos = new THREE.Vector3(0, 4, 7), camLook = new THREE.Vector3();
const DT = 1 / 120;

function startLevel(i) {
  sound.mood('play');
  $('hPearls').parentElement.hidden = false;
  if (state.race) leaveParty();
  state.li = i; tray = buildTray(LEVELS[i]); tray.checkpointAt = null; ball = newBall(tray);
  buildMeshes(lookOf(i));
  state.timeLeft = tray.time; state.pearls = 0; state.mode = 'ready'; state.readyT = 1.4;
  ghost.rec = []; ghost.t = 0; ghost.next = 0; ghost.play = store.get('ghost' + i, null);
  tiltCur = { x: 0, z: 0 }; yaw = 0; yawVel = 0; camYaw = 0; placeBall();
  camPos.set(0, 3.4, 6.5);
  hidePanel(); flash(LEVELS[i].name);
  hud();
}
function respawn(penalty = true) {
  Object.assign(ball, newBall(tray));
  placeBall();
  tiltCur = { x: 0, z: 0 };
  if (!tray.checkpointAt) { yaw = 0; camYaw = 0; } yawVel = 0;
  if (penalty) { state.timeLeft = Math.max(0, state.timeLeft - 3); flash('Splash! Back to the mailbox, minus 3 seconds.'); }
  squidge.dizzy(1.8);
}
function go() {
  if (state.paused) { togglePause(false); return; }
  audio();
  if (state.mode === 'title' || state.mode === 'finish') { state.total = 0; startLevel(state.mode === 'title' ? (state.li || 0) : 0); }
  else if (state.mode === 'clear') { if (state.li + 1 < LEVELS.length) startLevel(state.li + 1); else finish(); }
  else if (state.mode === 'timeup') startLevel(state.li);
  else if (state.mode === 'picker' || state.mode === 'shop') toTitle();
  else if (state.mode === 'raceDone') { if (state.shell) startShell(); else if (state.grab) startGrab(); else if (state.sumo) startSumo(); else startRace((state.li + 1) % LEVELS.length); }
}
function finish() {
  state.mode = 'finish';
  const best = Math.max(store.get('best', 0), state.total); store.set('best', best);
  showPanel('Squidge made it home', `Total score <b>${state.total}</b>. Best on this device: ${best}.`, 'Play again');
}
// medals per tray, kept on this device: gold = every pearl with lots of time left, silver = every pearl or a quick run, bronze = home
const MEDALS = ['', 'bronze', 'silver', 'gold'], MEDAL_ICON = ['', '🥉', '🥈', '🥇'];
function medalFor(timeLeft, pearls, total, time) {
  const all = pearls >= total, quick = timeLeft >= time * 0.4;
  return all && quick ? 3 : (all || quick) ? 2 : 1;
}
// the pearl bank: every pearl you bring home (solo trays, and player 1's pearls in party rounds) is yours to spend on hats
const bank = () => store.get('bank', 0) || 0;
const pearlsText = n => `${n} pearl${n === 1 ? '' : 's'}`;
const addBank = n => { if (n > 0) store.set('bank', bank() + n); };
function showShop() {
  state.mode = 'shop';
  const rows = HATS.map((h, i) => {
    const own = quirks.owns(i), on = quirks.hatIdx === i, price = HAT_PRICE[i] || 0;
    const act = on ? '<button class="hat" disabled>Wearing</button>' : own ? `<button class="hat" data-i="${i}" data-act="wear">Wear</button>` : `<button class="hat${bank() >= price ? '' : ' poor'}" data-i="${i}" data-act="buy">${price} pearls</button>`;
    return `<div class="hrow"><b>${h.name}</b>${act}</div>`; }).join('');
  showPanel('Hat shop', `<p>You have <b>${pearlsText(bank())}</b>. Pearls you bring home on any tray, or grab as player 1 in party games, go in here.</p><div class="hats">${rows}</div>`, 'Back');
}
function ghostStep(dt) {
  ghost.t += dt;
  if (ghost.t >= ghost.next) { ghost.next += 1 / GHOST_HZ; ghost.rec.push([+ball.p.x.toFixed(2), +ball.p.y.toFixed(2), +ball.p.z.toFixed(2)]); }
}
function saveGhost() {
  const old = ghost.play;
  if (old && old.time <= ghost.t) return false;
  ghost.rec.push([+ball.p.x.toFixed(2), +ball.p.y.toFixed(2), +ball.p.z.toFixed(2)]);
  store.set('ghost' + state.li, { time: +ghost.t.toFixed(2), pts: ghost.rec });
  return true;
}
function showGhost() {
  const g = ghost.play, on = settings.ghost && g && g.pts && g.pts.length > 1 && !state.race && (state.mode === 'play' || state.mode === 'ready');
  ghostMesh.visible = !!on; if (!on) return;
  const f = Math.min(g.pts.length - 1, ghost.t * GHOST_HZ), i = Math.floor(f), k = f - i, a = g.pts[i], b = g.pts[Math.min(i + 1, g.pts.length - 1)];
  ghostMesh.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
}
function trayBest(li) { return (store.get('trays', {}) || {})[li] || null; }
function clearLevel() {
  state.mode = 'clear';
  const ghostNew = saveGhost();
  const pts = Math.ceil(state.timeLeft) * 10 + state.pearls * 50;
  state.total += pts;
  sound.duck(); sfx.goal(); buzz(250); squidge.splat(0.6); quirks.event('clear'); if (tray.goal) juice.confetti(tray.goal.x, 0.5, tray.goal.z);
  addBank(state.pearls);
  const medal = medalFor(state.timeLeft, state.pearls, tray.pearls.length, tray.time);
  const all = store.get('trays', {}) || {}, old = all[state.li];
  const better = !old || pts > old.pts;
  if (better) { all[state.li] = { pts, medal: Math.max(medal, old ? old.medal : 0), left: Math.ceil(state.timeLeft), pearls: state.pearls }; store.set('trays', all); }
  else if (medal > old.medal) { old.medal = medal; store.set('trays', all); }
  const last = state.li + 1 >= LEVELS.length;
  const how = medal === 3 ? 'Every pearl and loads of time to spare.' : medal === 2 ? (state.pearls >= tray.pearls.length ? 'Every pearl. Go quicker for gold.' : 'Quick! Grab every pearl for gold.') : 'Grab every pearl with time to spare for gold.';
  showPanel(`${MEDAL_ICON[medal]} ${tray.name} cleared`, `${Math.ceil(state.timeLeft)} seconds left and ${state.pearls} of ${tray.pearls.length} pearls: <b>${pts}</b> points${better && old ? ' (new best!)' : ''}. Total ${state.total}.${ghostNew ? ' Fastest run yet, so your ghost will race you next time.' : ''}<br><span class="small">${MEDALS[medal][0].toUpperCase() + MEDALS[medal].slice(1)} medal. ${how}</span>`, last ? 'See total' : 'Next tray');
}
function showPicker() {
  state.mode = 'picker'; sfx.click();
  const cards = LEVELS.map((L, i) => { const b = trayBest(i);
    return `<button class="tray" data-li="${i}"><b>${i + 1}. ${L.name}</b><span>${b ? `${MEDAL_ICON[b.medal]} best ${b.pts}` : 'not cleared yet'}</span></button>`; }).join('');
  const golds = LEVELS.filter((L, i) => (trayBest(i) || {}).medal === 3).length;
  showPanel('Pick a tray', `<div class="trays">${cards}</div><p class="small">${golds} of ${LEVELS.length} gold medals.</p>`, 'Back');
}
// boosters and springs: a sound, a sparkle, a buzz, and a one-time tip the first time you meet each kind
const padSeen = {};
function padFx(pd, b, seat) {
  if (pd.kind === 'boost') { sfx.whoosh(); juice.sparkle(b.p.x, 0.3, b.p.z); buzz(40, seat); }
  else if (pd.kind === 'spring') { sfx.boing(); juice.dust(b.p.x, 0.1, b.p.z, 5); buzz(70, seat); }
  else if (pd.kind === 'whirl') { sfx.swirl(); buzz(90, seat); }
  else if (pd.kind === 'clock') { sfx.check(); juice.sparkle(pd.x, 0.6, pd.z); buzz(40, seat); if (!state.race) { state.timeLeft += 5; flash('+5 seconds'); } }
  tipOnce(pd.kind);
}
const TIPS = { boost: 'Booster! Zoom!', spring: 'Spring pad! Hop the gaps', whirl: 'Whirlpool! Roll hard to get out', kelp: 'Sticky kelp slows you down', ice: 'Ice! No grip here', clock: 'Bonus clock: +5 seconds', crab: 'Watch out for the crab!' };
function tipOnce(kind) { if (!padSeen[kind] && !state.race && TIPS[kind]) { padSeen[kind] = true; if (kind !== 'clock') flash(TIPS[kind]); } }
function crabFx(b, seat) { sfx.pinch(); juice.shake(0.15); squidge.splat(0.7); buzz(120, seat); tipOnce('crab'); }
// kelp and ice have no moment to react to, so their tip shows when you first roll onto one
function floorTip() {
  const r = Math.round(ball.p.z / T), c = Math.round(ball.p.x / T), ch = tray.rows[r] && tray.rows[r][c];
  if (ch === 'k') tipOnce('kelp'); else if (ch === 'i') tipOnce('ice');
}
/* ---------- pause ---------- */
const canPause = () => state.mode === 'play' || state.mode === 'ready';
function togglePause(force) {
  const on = force === undefined ? !state.paused : force;
  if (on && !canPause()) return;
  state.paused = on; $('pause').hidden = !on;
  sound.roll(0); sound.musicOn(!on && settings.music);
  if (on) { sfx.click(); $('resumeBtn').focus(); } else { fadeIn(); }
}
function restartRound() {
  togglePause(false);
  if (state.grab) startGrab(); else if (state.sumo) startSumo(); else if (state.race) startRace(state.li); else startLevel(state.li);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && canPause()) togglePause(true); });
// the title card shows the four ways to play as big tiles with a line about each
const TILES = { go: ['Play', `Solo: roll Squidge home across ${LEVELS.length} trays`], trayBtn: ['Pick a tray', 'Replay any tray and chase gold medals'], shopBtn: ['Hat shop', () => `You have ${pearlsText(bank())} to spend`], raceBtn: ['Race', 'Up to 4 players, first home wins'], sumoBtn: ['Sumo raft', 'Shove the others off, last aboard wins'], grabBtn: ['Pearl grab', 'Most pearls in 60 seconds wins'], shellBtn: ['Golden shell', 'Hold the shell longest; bump to steal it'] };
function showPanel(title, text, btn) { $('pTitle').textContent = title; $('pText').innerHTML = text; $('go').textContent = btn; $('panel').hidden = false; const t = state.mode === 'title'; $('menuBtn').hidden = t; $('raceBtn').hidden = !(t || state.mode === 'raceDone'); $('raceBtn').textContent = t ? 'Race (up to 4 players)' : (state.sumo || state.grab || state.shell) ? 'Race instead' : 'Race this tray again'; $('sumoBtn').hidden = !t; $('grabBtn').hidden = !t; $('shellBtn').hidden = !t; $('trayBtn').hidden = !t; $('shopBtn').hidden = !t; $('phoneCard').hidden = !t || smallScreen; $('pairBox').hidden = !t; $('how').hidden = !t; $('tiltRow').hidden = !t || !tiltOK;
  $('panel').classList.toggle('title', t);
  if (t) for (const id in TILES) { const line = TILES[id][1]; $(id).innerHTML = `${id === 'go' && btn !== 'Play' ? btn : TILES[id][0]}<small>${typeof line === 'function' ? line() : line}</small>`; }
}
function fadeIn() { sfx.whoosh(); const f = $('fade'); if (!f) return; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function hidePanel() { fadeIn(); $('panel').hidden = true; $('phoneCard').hidden = true; }
let flashT = 0;
function flash(msg) { $('flash').textContent = msg; $('flash').classList.add('on'); flashT = 2.2; }
function hud() {
  $('hTray').textContent = tray ? `${state.li + 1}. ${tray.name}` : '';
  $('hTime').textContent = Math.max(0, Math.ceil(state.timeLeft));
  $('hTime').classList.toggle('low', state.timeLeft <= 10 && state.mode === 'play');
  $('hPearls').textContent = tray ? `${state.pearls} / ${tray.pearls.length}` : '';
}
function toggleView() { settings.view = settings.view === 'first' ? 'third' : 'first'; saveSettings(); syncSettings(); flash(settings.view === 'first' ? 'Inside the ball' : 'Behind the ball'); }

/* ---------- per-frame update ---------- */
const qTilt = new THREE.Quaternion(), qInv = new THREE.Quaternion(), qYaw = new THREE.Quaternion(), axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const v3 = new THREE.Vector3(), ballWorld = new THREE.Vector3(), fwd = new THREE.Vector3();
// pearls, clam, flags, neighbors, bubbles: shared by solo and race
function ambient(dt, playing) {
  const t = performance.now() / 1000;
  if (tray.pads) animatePads(tray.pads, dt, t);
  showGhost();
  if (tray.crabs) { if (playing) moveCrabs(tray.crabs, dt); animateCrabs(tray.crabs); }
  tray.pearls.forEach((pe, i) => { const m = pearlMeshes[i]; m.visible = !pe.got; m.position.set(pe.x, 0.45 + Math.sin(t * 2.5 + i) * 0.06, pe.z); });
  if (clam) { clam.userData.hinge.rotation.x = -0.75 - Math.sin(t * 1.6) * 0.15; clam.userData.glow.scale.setScalar(1 + Math.sin(t * 4) * 0.12); }
  for (const cp of tray.checkpoints) if (cp.flag) cp.flag.rotation.z = (tray.checkpointAt === cp || cp.hit) ? -1.2 : 0;
  for (const { nb, phase } of neighbors) { const k = t * 1.4 + phase; v3.set(Math.sin(k) * 3, 0, Math.cos(k * 0.7) * 2); nb.update(dt, v3, 0, false); }
  quirks.update(dt, t, playing);
  for (let i = 0; i < BN; i++) { let y = bubblePos[i * 3 + 1] + dt * (0.6 + (i % 5) * 0.15); if (y > 14) y = -16; bubblePos[i * 3 + 1] = y; }
  bubbleGeo.attributes.position.needsUpdate = true;
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) $('flash').classList.remove('on'); }
}

/* ---------- race mode ---------- */
const phoneOrder = []; // phone ids in the order they joined: phone 1 is seat 1, and so on
let joinedIJKL = false;
function stickFor(i) {
  let x = 0, y = 0; const k = c => keys.has(c) ? 1 : 0;
  if (i === 0) {
    x += k('ArrowRight') + k('KeyD') - k('ArrowLeft') - k('KeyA'); y += k('ArrowUp') + k('KeyW') - k('ArrowDown') - k('KeyS');
    if (drag.on) { x += drag.sx; y += drag.sy; }
    if (selfTilt.live) { const s2 = selfTilt.read(); x += s2.x; y += s2.y; }
  }
  if (i === 1) { x += k('KeyL') - k('KeyJ'); y += k('KeyI') - k('KeyK'); }
  const pads = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(g => g && g.axes && g.axes.length >= 2);
  const gp = pads[i];
  if (gp) { x += Math.abs(gp.axes[0]) > 0.15 ? gp.axes[0] : 0; y += Math.abs(gp.axes[1]) > 0.15 ? -gp.axes[1] : 0; }
  const ph = phones.get(phoneOrder[i]);
  if (ph && performance.now() - ph.last < 1500) { x += ph.x; y += ph.y; }
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
}
function humanSeats() {
  const out = [0], t = performance.now();
  const pads = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(g => g && g.axes && g.axes.length >= 2);
  for (let i = 1; i < 4; i++) {
    const ph = phones.get(phoneOrder[i]);
    if ((ph && t - ph.last < 3000) || pads[i] || (i === 1 && joinedIJKL)) out.push(i);
  }
  return out;
}
const SUMO_R = 5;
const partyFocus = new THREE.Vector3(); let partyH = 14;
// the sumo raft is drawn as a round wooden disc with a rope rim (the tiles stay for the physics)
function raftDisc() {
  const fl = boxes[0]; if (fl) fl.visible = false;
  const m = (tray.W - 1) / 2 * T, rad = (tray.sumoR + 0.5) * T;
  const top = mat({ color: PALETTE.plank });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.97, 0.6, 48), [mat({ color: PALETTE.plankDark }), top, mat({ color: PALETTE.plankDark })]);
  disc.position.set(m, -0.3, m); disc.receiveShadow = true; trayG.add(disc);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.12, 8, 64), mat({ color: PALETTE.sand }));
  rope.rotation.x = Math.PI / 2; rope.position.set(m, 0.02, m); trayG.add(rope);
  if (!window.__OCTOPI_RENDERER__) floorTexture('raft.jpg', tex => { if (!disc.parent) return; const t2 = tex.clone(); t2.needsUpdate = true; t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(tray.sumoR, tray.sumoR); top.map = t2; top.color.set(0xffffff); top.userData.ownMap = true; top.needsUpdate = true; });
}
// the four party modes share one start: build the yard, seat the players, count down
const PARTY = {
  race: li => ({ level: LEVELS[li], theme: lookOf(li), msg: `Race: ${LEVELS[li].name}` }),
  sumo: () => ({ level: { name: 'Sumo raft', time: 180, rows: sumoRows(SUMO_R) }, theme: 1, msg: 'Sumo raft: last octopus aboard wins', setup: () => { tray.sumoR = SUMO_R; raftDisc(); } }),
  grab: () => ({ level: { name: 'Pearl grab', time: GRAB_TIME, rows: GRAB_ROWS }, theme: 0, msg: 'Pearl grab: most pearls in 60 seconds wins' }),
  shell: () => ({ level: { name: 'Golden shell', time: SHELL_TIME, rows: SHELL_ROWS }, theme: 2, msg: 'Golden shell: hold it longest. Bump the holder to steal it!' }),
};
function startParty(kind, li = 0) {
  const c = PARTY[kind](li);
  resetStats(); sound.mood('party');
  Object.assign(state, { race: true, sumo: kind === 'sumo', grab: kind === 'grab', shell: kind === 'shell', li });
  tray = buildTray(c.level); tray.checkpointAt = null; ball = newBall(tray); buildMeshes(c.theme); if (c.setup) c.setup();
  ballG.visible = pod.visible = false;
  race.start(tray, humanSeats(), kind, settings.bots);
  Object.assign(state, { mode: 'ready', readyT: 3, countShown: 0, lastTick: 0, beat: 0 });
  hidePanel(); flash(c.msg); hud();
}
const startSumo = () => startParty('sumo'), startGrab = () => startParty('grab'), startShell = () => startParty('shell'), startRace = i => startParty('race', i);
// back to solo or the title: put the party away and bring Squidge's own ball back
function leaveParty() { Object.assign(state, { race: false, sumo: false, grab: false, shell: false }); race.stop(); ballG.visible = pod.visible = true; }
// a running scoreboard across party rounds: 3 points for 1st, 2 for 2nd, 1 for 3rd, kept until the page reloads
const tally = RACERS.map(() => 0); let rounds = 0;
const hex = c => '#' + c.toString(16).padStart(6, '0');
const who = p => p.human ? 'player ' + (p.i + 1) : 'neighbor';
function scoreRound(res) { res.forEach((p, n) => { tally[p.i] += [3, 2, 1][n] || 0; }); rounds++; }
function boardHtml() {
  const max = Math.max(1, ...tally);
  const rows = race.players.slice().sort((a, b) => tally[b.i] - tally[a.i]).map(p =>
    `<div class="brow"><b style="color:${hex(p.color)}">${p.name}</b><span class="bar"><i style="width:${Math.round(tally[p.i] / max * 100)}%;background:${hex(p.color)}"></i></span><em>${tally[p.i]}</em></div>`).join('');
  return `<div class="board"><div class="bh">Scores after ${rounds} round${rounds === 1 ? '' : 's'} <button class="link" id="clearScores">Clear</button></div>${rows}</div>`;
}
// round awards: count the silly moments each round, then hand out a couple of titles at the end
let roundStats = [];
const resetStats = () => { roundStats = RACERS.map(() => ({ pinch: 0, fall: 0, clonk: 0, boost: 0, spring: 0 })); };
resetStats();
function tally2(e) {
  const add = (p, k) => { if (p && roundStats[p.i]) roundStats[p.i][k]++; };
  if (e.k === 'pinch') add(e.p, 'pinch'); else if (e.k === 'fall' || e.k === 'out') add(e.p, 'fall');
  else if (e.k === 'boost') add(e.p, 'boost'); else if (e.k === 'spring') add(e.p, 'spring');
  else if (e.k === 'clonk') { add(e.a, 'clonk'); add(e.b, 'clonk'); }
}
const AWARDS = [['clonk', 'Bumper car', 'bumps'], ['pinch', 'Crab snack', 'pinches'], ['fall', 'Frequent swimmer', 'splashes'], ['boost', 'Speed demon', 'boosts'], ['spring', 'Bouncy castle', 'hops']];
function awardsHtml() {
  const out = [];
  for (const [k, title, what] of AWARDS) {
    let best = null; race.players.forEach(p => { const n = roundStats[p.i][k]; if (n >= 2 && (!best || n > roundStats[best.i][k])) best = p; });
    if (best) out.push(`<span><b>${title}:</b> ${best.name} (${roundStats[best.i][k]} ${what})</span>`);
  }
  return out.length ? `<div class="awards">${out.slice(0, 3).join('')}</div>` : '';
}
function endRace() {
  state.mode = 'raceDone';
  race.crown(); // places for sumo survivors and pearl grab first, then read the order
  const res = race.results();
  const win = res[0];
  if (win && win.ball) juice.confetti(win.ball.p.x, 0.5, win.ball.p.z);
  sound.duck(); sfx.goal(); quirks.event('clear'); buzz(250);
  scoreRound(res);
  if (race.players[0].human) addBank(race.players[0].pearls);
  const line = (p, n) => {
    const medal = ['🥇', '🥈', '🥉'][n] || '';
    const extra = state.shell ? ` · held it ${Math.floor(p.shellT)} s` : state.sumo ? (p.out ? '' : ', still aboard') : state.grab ? ` · ${p.pearls} pearls` : `${p.place ? '' : ', still rolling'} · ${p.pearls} pearls`;
    return `<li><span class="medal">${medal}</span><b style="color:${hex(p.color)}">${n + 1}. ${p.name}</b> (${who(p)})${extra}</li>`;
  };
  const list = `<ol class="res">${res.map(line).join('')}</ol>` + awardsHtml() + boardHtml();
  if (state.shell) showPanel(win.human ? `${win.name} kept the golden shell longest!` : `${win.name} the neighbor kept the shell longest`, list, 'Shell again');
  else if (state.grab) showPanel(win.human ? `${win.name} grabbed the most pearls!` : `${win.name} the neighbor grabbed the most`, list, 'Grab again');
  else if (state.sumo) showPanel(win.human ? `${win.name} rules the raft!` : `${win.name} the neighbor rules the raft`, list, 'Sumo again');
  else showPanel(win.human ? `${win.name} wins!` : `${win.name} the neighbor wins`, list, 'Next race tray');
}
$('pText').addEventListener('click', e => {
  const tb = e.target && e.target.closest && e.target.closest('button.tray');
  if (tb) { audio(); state.total = 0; startLevel(+tb.dataset.li); return; }
  const hb = e.target && e.target.closest && e.target.closest('button.hat');
  if (hb && hb.dataset.i) {
    const i = +hb.dataset.i;
    if (hb.dataset.act === 'buy') { const left = quirks.buy(i, bank()); if (left < 0) { flash(`You need ${pearlsText(HAT_PRICE[i] - bank())} more`); sfx.bump(3); return; } store.set('bank', left); sfx.goal(); flash(`New hat: ${HATS[i].name}!`); }
    else { quirks.wearHat(i); sfx.pearl(); }
    showShop(); return;
  }
  if (e.target && e.target.id === 'clearScores') { tally.fill(0); rounds = 0; sfx.click(); const b = $('pText').querySelector('.board'); if (b) b.remove(); }
});
function raceFrame(dt) {
  if (state.mode === 'ready') {
    state.readyT -= dt;
    const n = Math.ceil(state.readyT);
    if (n !== state.countShown && n > 0 && n <= 3) { state.countShown = n; flash(String(n)); sfx.tick(); }
    if (state.readyT <= 0) { state.mode = 'play'; flash('Go!'); sfx.go(); }
  }
  if (state.mode === 'play' && !joinedIJKL && ['KeyI', 'KeyJ', 'KeyK', 'KeyL'].some(c => keys.has(c))) {
    joinedIJKL = true; const p = race.players[1]; if (!p.done) { p.human = true; p.tag.userData.set('P2'); flash('Player 2 joined on I J K L'); }
  }
  const evs = race.update(dt, state.mode === 'play', stickFor);
  for (const e of evs) {
    tally2(e);
    if (e.k === 'pearl') { sfx.pearl(); if (e.p.human) buzz(25, e.p.i); juice.sparkle(e.p.ball.p.x, 0.45, e.p.ball.p.z); }
    else if (e.k === 'boost' || e.k === 'spring' || e.k === 'whirl' || e.k === 'clock') { if (e.p.human) padFx(e.pad, e.p.ball, e.p.i); else if (e.k === 'spring') sfx.boing(); }
    else if (e.k === 'shellGet') { flash(`${e.p.name} has the golden shell!`); sfx.pearl(); juice.sparkle(e.p.ball.p.x, 0.8, e.p.ball.p.z); if (e.p.human) buzz(150, e.p.i); }
    else if (e.k === 'shellSteal') { flash(`${e.p.name} stole the shell from ${e.from.name}!`); sfx.goal(); juice.shake(0.15); juice.sparkle(e.p.ball.p.x, 0.8, e.p.ball.p.z); if (e.p.human) buzz(200, e.p.i); if (e.from.human) buzz(300, e.from.i); }
    else if (e.k === 'pinch') { if (e.p.human) crabFx(e.p.ball, e.p.i); else sfx.pinch(); }
    else if (e.k === 'check') sfx.check();
    else if (e.k === 'bump') sfx.bump(e.v);
    else if (e.k === 'clonk') { sfx.post(); if (e.humans) buzz(40); /* everyone feels a clonk */ juice.shake(Math.min(0.3, e.v * 0.04)); }
    else if (e.k === 'fall') { juice.splash(e.p.ball.p.x, -1, e.p.ball.p.z); sfx.splash(); if (e.p.human) { buzz(200, e.p.i); sfx.fall(); quirks.event('fall'); } }
    else if (e.k === 'home') { juice.confetti(e.p.ball.p.x, 0.5, e.p.ball.p.z); sfx.goal(); if (e.p.human) buzz(300, e.p.i); flash(`${e.p.name} is home! Place ${e.p.place}`); }
    else if (e.k === 'shrinkSoon') { flash('The raft is shrinking!'); sfx.tick(); }
    else if (e.k === 'shrink') { buildMeshes(1); raftDisc(); sfx.shrink(); juice.shake(0.12); }
    else if (e.k === 'wave') { flash(e.n === 1 ? 'Waves are rocking the raft!' : 'Big wave!'); sfx.whoosh(); sfx.splash(); juice.shake(0.2 + Math.min(0.2, e.n * 0.04)); buzz(120); }
    else if (e.k === 'out') { juice.splash(e.p.ball.p.x, -1.5, e.p.ball.p.z); juice.shake(0.18); sfx.splash(); flash(`${e.p.name} fell off the raft!`); quirks.event('fall'); if (e.p.human) buzz(250, e.p.i); }
  }

  if (state.mode === 'play' && race.over) endRace();
  // the tray stays flat; the camera looks over the whole thing
  const c = race.centre;
  pivot.quaternion.identity(); anchor.set(c.x, 0, c.z);
  inner.position.set(-c.x, 0, -c.z); town.position.set(-c.x, 0, -c.z);
  ambient(dt, state.mode === 'play');
  const fov = baseFov(); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  // the camera follows the octopi still in play: close when they bunch up, wider when they spread out
  const live = race.players.filter(p => !p.done);
  const pts = live.length ? live : race.players;
  v3.set(0, 0, 0); for (const p of pts) v3.add(new THREE.Vector3(p.ball.p.x - c.x, 0, p.ball.p.z - c.z)); v3.divideScalar(pts.length);
  let spread = 0; for (const p of pts) spread = Math.max(spread, Math.hypot(p.ball.p.x - c.x - v3.x, p.ball.p.z - c.z - v3.z));
  if (state.mode !== 'play') v3.set(0, 0, 0), spread = c.size * 0.45;
  partyFocus.lerp(v3, Math.min(1, dt * 2.5));
  const h = clamp(spread * 1.2 + 6.5, 8, c.size * 0.62 + 4);
  partyH += (h - partyH) * Math.min(1, dt * 2);
  camPos.set(partyFocus.x, partyH, partyFocus.z + partyH * 0.78);
  camera.position.copy(camPos); camera.up.set(0, 1, 0); camLook.set(partyFocus.x, 0, partyFocus.z + 0.5); camera.lookAt(camLook);
  $('fp').hidden = true;
  $('src').textContent = 'Race';
  $('hTime').textContent = Math.floor(race.time); $('hTime').classList.remove('low');
  if (state.grab) { const left = Math.max(0, GRAB_TIME - race.time); $('hTime').textContent = Math.ceil(left); $('hTime').classList.toggle('low', left <= 10);
    if (state.mode === 'play' && left <= 10 && Math.ceil(left) !== state.lastTick) { state.lastTick = Math.ceil(left); sfx.tick(); } }
  $('hTray').textContent = state.grab ? 'Pearl grab' : state.sumo ? `Sumo raft: ${race.players.filter(p => !p.done).length} aboard` : `Race: ${tray.name}`;
  const me = race.players[0]; $('hPearls').textContent = `${me.pearls}`; $('hPearls').parentElement.hidden = state.sumo;
  goldShell.visible = !!state.shell;
  if (state.shell) {
    const sh = race.shell, h = sh.holder, tt = performance.now() / 1000;
    goldShell.position.set(sh.x, (h ? h.ball.p.y + 1.85 : 0.45) + Math.sin(tt * 3) * 0.08, sh.z); goldShell.scale.setScalar(h ? 1.5 : 1.3); // above the name tag, so everyone can see who has it goldShell.rotation.y = tt * 1.5;
    const left = Math.max(0, SHELL_TIME - race.time); $('hTime').textContent = Math.ceil(left); $('hTime').classList.toggle('low', left <= 10);
    if (state.mode === 'play' && left <= 10 && Math.ceil(left) !== state.lastTick) { state.lastTick = Math.ceil(left); sfx.tick(); }
    $('hPearls').parentElement.hidden = true;
    $('hTray').textContent = h ? `Golden shell: ${h.name} has it (${Math.floor(h.shellT)} s)` : 'Golden shell: grab it!';
    if (h && h.human && state.mode === 'play' && (state.beat = (state.beat || 0) + dt) > 1) { state.beat = 0; buzz(60, h.i); } // the holder's phone beats like a heart
  }
  camera.position.add(juice.update(dt));
  renderer.render(scene, camera);
}
function toTitle() {
  state.paused = false; $('pause').hidden = true;
  sound.mood('title');
  leaveParty();
  state.mode = 'title'; tray = buildTray(LEVELS[state.li]); ball = newBall(tray); buildMeshes(lookOf(state.li));
  placeBall();
  showPanel('Octopi in the Neighborhood', 'Squidge the octopus is rolling home in a glass ball. Tilt the tray to reach the open clam before time runs out, and grab pearls on the way.', 'Play');
}

function frame(dt) {
  tuneQuality(Math.min(dt, 0.2));
  dt = Math.min(dt, 0.05);
  padButtons();
  if (!tray || state.paused) { renderer.render(scene, camera); return; }
  if (state.mode === 'title') { yaw += dt * 0.12; camYaw += dt * 0.12; } // the title slowly circles the tray
  if (state.race) { raceFrame(Math.min(dt, 0.05)); return; }
  const st = readStick();
  const playing = state.mode === 'play';
  if (state.mode === 'ready') { state.readyT -= dt; if (state.readyT <= 0) state.mode = 'play'; }
  const target = playing ? tiltFromStick(st.x, st.y, camYaw) : { x: 0, z: 0 };
  if (keys.has('KeyQ')) { yaw += dt * 2; camYaw += dt * 2; } if (keys.has('KeyE')) { yaw -= dt * 2; camYaw -= dt * 2; }
  // physics in fixed steps; the tray's tilt eases after the stick inside the same steps
  moved.copy(drawP);
  if (playing || state.mode === 'clear') {
    acc += dt;
    let n = 0;
    while (acc >= DT && n++ < 8) {
      acc -= DT;
      easeTilt(tiltCur, target, DT);
      prevP.copy(ball.p);
      const ev = step(tray, ball, state.mode === 'clear' ? { x: 0, z: 0 } : tiltCur, DT);
      if (state.mode !== 'play') continue;
      const pd = tray.pads && applyPads(tray.pads, ball, DT);
      if (pd) padFx(pd, ball);
      if (tray.crabs.length && crabHit(tray.crabs, ball)) crabFx(ball);
      if (ev.impact > 2.5) { sfx.bump(ev.impact); if (ev.impact > 4) { juice.dust(ball.p.x, ball.p.y, ball.p.z, ev.impact); juice.shake(ev.impact * 0.03); } }
      if (ev.post) { sfx.post(); buzz(30); juice.pop(ball.p.x, ball.p.y, ball.p.z, THEMES[lookOf(state.li)].post); juice.shake(0.12); }
      if (ev.pearl) { state.pearls++; sfx.pearl(); buzz(20); juice.sparkle(ev.pearl.x, 0.45, ev.pearl.z); if (Math.random() < 0.4) quirks.event('pearl'); }
      if (ev.checkpoint) { sfx.check(); buzz(60); flash('Mailbox checkpoint'); }
      if (ev.fell) { sfx.fall(); sfx.splash(); buzz(200); juice.splash(ball.p.x, anchor.y - 1, ball.p.z); juice.shake(0.2); respawn(true); moved.copy(drawP); quirks.event('fall'); break; }
      if (ev.goal) { clearLevel(); break; }
    }
    drawP.lerpVectors(prevP, ball.p, clamp(acc / DT, 0, 1));
    if (playing) {
      floorTip(); ghostStep(dt);
      state.timeLeft -= dt;
      if (state.timeLeft <= 10 && Math.ceil(state.timeLeft) !== state.lastTick) { state.lastTick = Math.ceil(state.timeLeft); sfx.tick(); }
      if (state.timeLeft <= 0 && state.mode === 'play') { state.mode = 'timeup'; sfx.fall(); showPanel('Out of time', 'The neighbors left the porch light on. Try this tray again.', 'Retry'); }
    }
  } else easeTilt(tiltCur, target, dt);
  moved.subVectors(drawP, moved);
  // camera heading follows the roll when moving forward-ish
  const sp = Math.hypot(ball.v.x, ball.v.z);
  // a soft spring swings the heading behind the roll: no snapping, small wiggles ignored, no flip when you brake
  let pull = 0;
  if (playing && sp > 1.5) {
    const d = wrap(Math.atan2(-ball.v.x, -ball.v.z) - yaw);
    if (Math.abs(d) > 0.08 && Math.abs(d) < 2.2) pull = d * 2.4 * Math.min(1, sp / 6);
  }
  yawVel += (pull - 3.2 * yawVel) * dt;
  yaw = wrap(yaw + yawVel * dt);
  camYaw = wrap(camYaw + wrap(yaw - camYaw) * Math.min(1, dt * 4));
  // world: tilt the tray around the ball
  const a = Math.hypot(tiltCur.x, tiltCur.z);
  if (a > 1e-5) qTilt.setFromAxisAngle(axis.set(tiltCur.z / a, 0, -tiltCur.x / a), a); else qTilt.identity();
  pivot.quaternion.copy(qTilt);
  anchor.x = drawP.x; anchor.z = drawP.z;
  if (ball.grounded || drawP.y > -0.3) anchor.y += (drawP.y - anchor.y) * Math.min(1, dt * 12);
  inner.position.set(-anchor.x, -anchor.y, -anchor.z);
  town.position.set(-anchor.x, -anchor.y, -anchor.z);
  ballG.position.set(drawP.x, drawP.y, drawP.z);
  v3.set(moved.z, 0, -moved.x); // roll: spin axis = up x distance moved, so the glass never slips on the floor
  const turn = v3.length() / R;
  if (turn > 1e-6) { qYaw.setFromAxisAngle(v3.normalize(), turn); ballG.quaternion.premultiply(qYaw); }
  // Squidge stays upright in the world and faces the camera
  pod.position.copy(ballG.position);
  qInv.copy(qTilt).invert();
  qYaw.setFromAxisAngle(UP, yaw + Math.PI);
  pod.quaternion.copy(qInv).multiply(qYaw);
  v3.set(ball.v.x, 0, ball.v.z).applyAxisAngle(UP, -(yaw + Math.PI));
  const fp = settings.view === 'first';
  squidge.update(dt, v3, ball.hit, fp);
  glass.visible = seam.visible = !fp;
  ambient(dt, playing);
  // camera
  ballWorld.set(drawP.x - anchor.x, drawP.y - anchor.y, drawP.z - anchor.z).applyQuaternion(qTilt);
  fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const fov = fp ? settings.fov + (camera.aspect < 1 ? 12 : 0) : baseFov();
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (fp) {
    camPos.copy(ballWorld).y += 0.06;
    camera.position.copy(camPos);
    if (settings.horizon) { camera.up.set(0, 1, 0); camLook.copy(camPos).addScaledVector(fwd, 4).y -= 0.9; }
    else { camera.up.copy(UP).applyQuaternion(qTilt); v3.copy(fwd).applyQuaternion(qTilt); camLook.copy(camPos).addScaledVector(v3, 4).addScaledVector(camera.up, -0.9); }
  } else {
    const falling = !ball.grounded && drawP.y < -0.3;
    // the camera orbits on a circle (never cuts across), pulls back a little at speed and looks ahead of the roll
    v3.copy(fwd).multiplyScalar(-(6.5 + Math.min(1.5, sp * 0.12))); v3.y = 3.4 + Math.min(0.6, sp * 0.05);
    camPos.lerp(v3, Math.min(1, dt * 8));
    camera.position.copy(camPos); camera.up.set(0, 1, 0);
    v3.set(clamp(ball.v.x * 0.12, -1.5, 1.5), 0, clamp(ball.v.z * 0.12, -1.5, 1.5)).applyQuaternion(qTilt);
    lookAhead.lerp(v3, Math.min(1, dt * 3));
    if (falling) camLook.copy(ballWorld); else camLook.copy(fwd).multiplyScalar(1.6).add(lookAhead).setY(0.2);
  }
  camera.lookAt(camLook);
  $('fp').hidden = !fp; $('fp').classList.toggle('comfort', fp && settings.comfort && sp > 4);
  sound.roll(ball.grounded && playing ? Math.min(0.12, sp * 0.012) : 0);
  $('src').textContent = { keys: 'Keys', drag: 'Drag', gamepad: 'Gamepad', tilt: 'This device', phone: 'Phone' }[st.src];
  hud();
  camera.position.add(juice.update(dt));
  renderer.render(scene, camera);
}

/* ---------- settings ---------- */
function syncSettings() {
  $('sView').value = settings.view; $('sFov').value = settings.fov; $('sFovOut').textContent = settings.fov + '°';
  $('sHorizon').checked = settings.horizon; $('sComfort').checked = settings.comfort; $('sSound').checked = settings.sound; $('sMusic').checked = settings.music; $('sGhost').checked = settings.ghost; $('sBots').value = settings.bots;
  $('viewBtn').textContent = settings.view === 'first' ? 'Behind the ball' : 'Inside the ball';
}
$('sView').addEventListener('change', e => { settings.view = e.target.value; saveSettings(); syncSettings(); });
$('sFov').addEventListener('input', e => { settings.fov = +e.target.value; saveSettings(); syncSettings(); });
$('sHorizon').addEventListener('change', e => { settings.horizon = e.target.checked; saveSettings(); });
$('sComfort').addEventListener('change', e => { settings.comfort = e.target.checked; saveSettings(); });
$('sSound').addEventListener('change', e => { settings.sound = e.target.checked; saveSettings(); if (settings.sound) audio(); sound.mute(!settings.sound); });
$('sGhost').addEventListener('change', e => { settings.ghost = e.target.checked; saveSettings(); });
$('sBots').addEventListener('change', e => { settings.bots = e.target.value; saveSettings(); });
$('sMusic').addEventListener('change', e => { settings.music = e.target.checked; saveSettings(); audio(); sound.musicOn(settings.music); });
$('viewBtn').addEventListener('click', toggleView);
$('hatBtn').addEventListener('click', () => { audio(); quirks.nextHat(); });
$('blubBtn').addEventListener('click', blub);
$('setBtn').addEventListener('click', () => { $('settings').hidden = !$('settings').hidden; });
$('setClose').addEventListener('click', () => { $('settings').hidden = true; });
$('go').addEventListener('click', go);
$('raceBtn').addEventListener('click', () => { audio(); if (state.sumo && state.mode !== 'title') startSumo(); else startRace(state.mode === 'title' ? 0 : state.li); });
$('sumoBtn').addEventListener('click', () => { audio(); startSumo(); });
$('grabBtn').addEventListener('click', () => { audio(); startGrab(); });
$('shellBtn').addEventListener('click', () => { audio(); startShell(); });
$('trayBtn').addEventListener('click', () => { audio(); showPicker(); });
$('shopBtn').addEventListener('click', () => { audio(); showShop(); });
$('menuBtn').addEventListener('click', toTitle);
$('pauseBtn').addEventListener('click', () => togglePause());
$('resumeBtn').addEventListener('click', () => togglePause(false));
$('restartBtn').addEventListener('click', restartRound);
$('quitBtn').addEventListener('click', toTitle);
$('pSetBtn').addEventListener('click', () => { $('settings').hidden = false; });
$('phoneBtn').addEventListener('click', () => { $('phoneCard').hidden = !$('phoneCard').hidden; });
$('phoneClose').addEventListener('click', () => { $('phoneCard').hidden = true; });
$('tiltBtn').addEventListener('click', async () => {
  audio(); lockScreen();
  const ok = await selfTilt.start();
  $('tiltMsg').textContent = ok ? 'Tilt is on. Hold the phone flat, screen up.' : 'This browser didn\'t send tilt data, so drag on the screen instead.';
  $('recBtn').hidden = !ok;
  if (ok && state.mode === 'title') go(); // straight into the game
});
$('recBtn').addEventListener('click', () => selfTilt.recenter());


// upright phones see a narrow slice, so widen the view when the screen is taller than wide
const baseFov = () => camera.aspect < 1 ? 76 : 55;
function resize() {
  const w = innerWidth || 960, h = innerHeight || 540;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

/* ---------- boot ---------- */
function boot(data) {
  data = data || {};
  if (Number.isInteger(data.li) && data.li >= 0 && data.li < LEVELS.length) state.li = data.li;
  resize(); syncSettings(); setupPairing();
  tray = buildTray(LEVELS[state.li]); ball = newBall(tray); buildMeshes(lookOf(state.li));
  placeBall();
  showPanel('Octopi in the Neighborhood', 'Squidge the octopus is rolling home in a glass ball. Tilt the tray to reach the open clam before time runs out, and grab pearls on the way.', state.li ? `Play from tray ${state.li + 1}` : 'Play');
  hud();
  if (!window.__OCTOPI_RENDERER__) { let last = performance.now(); const loop = n => { frame((n - last) / 1000); last = n; requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
window.claude?.hot?.snapshot?.(() => ({ li: state.li }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
window.__octopi = { startShell, roundStats: () => roundStats, tvInfo, ghost, ghostMesh, showShop, bank, showPicker, LEVELS_N: LEVELS.length, togglePause, restartRound, quality, race, startRace, startSumo, startGrab, toTitle, phoneOrder, seatWaiting, trayG, quirks, blub, frame, state, go, get yaw() { return camYaw; }, get ball() { return ball; }, get tray() { return tray; }, keys, settings, toggleView, phones, onPad };
