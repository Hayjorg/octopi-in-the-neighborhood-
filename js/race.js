// Race mode: up to 4 octopi on one tray, each with its own tilt. Empty seats go to neighbor bots.
// Uses the same physics as solo (one step per ball), so it never changes how the ball handles.
import * as THREE from '../vendor/three.module.min.js';
import { T, R, newBall, step, tiltFromStick, tilePath, autopilot } from './physics.js?v=1798519082';
import { applyPads, crabHit } from './pads.js?v=1798519082';
import { makeSquidge } from './squidge.js?v=1798519082';
import { PALETTE } from './look.js?v=1798519082';

export const RACERS = [
  { name: 'Squidge', color: PALETTE.coral },
  { name: 'Mint', color: PALETTE.mint },
  { name: 'Lemon', color: PALETTE.lemon },
  { name: 'Grape', color: PALETTE.grape },
];
const DT = 1 / 120;

// a floating label over each octopus, so everyone can find themselves on a big screen
function nameTag(color) {
  let cv = null, ctx = null;
  try { cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; ctx = cv.getContext('2d'); } catch (e) {}
  const tex = ctx ? new THREE.CanvasTexture(cv) : null;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  sp.scale.set(1.6, 0.6, 1); sp.renderOrder = 12;
  sp.userData.set = text => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0'); ctx.strokeStyle = '#063b4c'; ctx.lineWidth = 8;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(8, 8, 240, 80, 36); else ctx.rect(8, 8, 240, 80); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#063b4c'; ctx.font = 'bold 48px "Baloo 2", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 50, 220); tex.needsUpdate = true;
  };
  return sp;
}

// Sumo raft: a round raft of tiles that shrinks ring by ring. No goal: last octopus aboard wins.
export function sumoRows(radius = 5) {
  const n = radius * 2 + 1, rows = [];
  for (let r = 0; r < n; r++) {
    let row = '';
    for (let c = 0; c < n; c++) row += Math.hypot(r - radius, c - radius) <= radius + 0.35 ? (r === radius && c === radius ? 'S' : '#') : ' ';
    rows.push(row);
  }
  return rows;
}
// remove tiles outside the new radius; returns true if anything changed
export function shrinkRaft(tray, radius) {
  const m = (tray.W - 1) / 2; let changed = false;
  for (let r = 0; r < tray.H; r++) for (let c = 0; c < tray.W; c++)
    if (tray.grid[r][c] && Math.hypot(r - m, c - m) > radius + 0.35) { tray.grid[r][c] = 0; changed = true; }
  tray.sumoR = radius;
  return changed;
}
// Pearl grab: a walled yard with two crabs; pearls keep popping up; most pearls in 60 seconds wins.
export const GRAB_ROWS = [
  'WWWWWWWWWWW',
  'W#o#####o#W',
  'W####X####W',
  'W##  #  ##W',
  'WX###o####W',
  'W##  #  ##W',
  'W#########W',
  'W#o##S##o#W',
  'WWWWWWWWWWW',
];
export const GRAB_TIME = 60;
export const SHRINK_EVERY = 9, WAVE_EVERY = 5;
// Golden shell: one shell in a walled yard. Grab it, hold it as long as you can; bump the holder to steal it.
export const SHELL_TIME = 60;
export const SHELL_ROWS = [
  'WWWWWWWWWWW',
  'W#########W',
  'W##B###B##W',
  'W#########W',
  'W####S####W',
  'W#########W',
  'W##B###B##W',
  'W#########W',
  'WWWWWWWWWWW',
];
// a shell bot: chase the shell or whoever has it; with the shell, run from the nearest octopus
export function shellBot(p, players, shell, tray) {
  const b = p.ball; let tx, tz;
  if (shell.holder === p) {
    let foe = null, best = 1e9;
    for (const o of players) { if (o === p) continue; const d = Math.hypot(o.ball.p.x - b.p.x, o.ball.p.z - b.p.z); if (d < best) { best = d; foe = o; } }
    const m = (tray.W - 1) / 2 * T, mz = (tray.H - 1) / 2 * T;
    const ax = b.p.x - foe.ball.p.x, az = b.p.z - foe.ball.p.z, al = Math.hypot(ax, az) || 1;
    tx = b.p.x + ax / al * 3 + (m - b.p.x) * 0.35; tz = b.p.z + az / al * 3 + (mz - b.p.z) * 0.35; // away, but not into a corner
  } else if (shell.holder) { tx = shell.holder.ball.p.x; tz = shell.holder.ball.p.z; }
  else { tx = shell.x; tz = shell.z; }
  const dx = tx - b.p.x, dz = tz - b.p.z, d = Math.hypot(dx, dz) || 1, want = Math.min(4.5, d * 1.5);
  const vx = dx / d * want - b.v.x, vz = dz / d * want - b.v.z;
  return { x: Math.max(-1, Math.min(1, vx * 0.35)), y: Math.max(-1, Math.min(1, -vz * 0.35)) };
}
// how fast neighbor bots are, by the Neighbors setting
export const SKILL = { easy: [0.5, 0.72], normal: [0.68, 0.95], tricky: [0.9, 1.1] };
// move a collected pearl to a random floor tile away from everyone
function respawnPearl(tray, pe, players) {
  for (let k = 0; k < 40; k++) {
    const r = 1 + ((Math.random() * (tray.H - 2)) | 0), c = 1 + ((Math.random() * (tray.W - 2)) | 0);
    if (tray.grid[r][c] !== 1) continue;
    const x = c * T, z = r * T;
    if (players.some(p => Math.hypot(p.ball.p.x - x, p.ball.p.z - z) < 3)) continue;
    if (tray.pearls.some(o => o !== pe && !o.got && Math.hypot(o.x - x, o.z - z) < 2.5)) continue;
    pe.x = x; pe.z = z; pe.got = false; return;
  }
  pe.got = false;
}
// a grab bot: roll to the best pearl, skipping ones another octopus is clearly closer to, so bots spread out
export function grabBot(p, tray, players) {
  const b = p.ball; let best = null, bc = 1e9;
  for (const pe of tray.pearls) {
    if (pe.got) continue;
    const d = Math.hypot(pe.x - b.p.x, pe.z - b.p.z);
    const rival = players.some(o => o !== p && !o.done && Math.hypot(pe.x - o.ball.p.x, pe.z - o.ball.p.z) < d - 1);
    const cost = d + (rival ? 5 : 0);
    if (cost < bc) { bc = cost; best = pe; }
  }
  if (!best) return { x: 0, y: 0 };
  const dx = best.x - b.p.x, dz = best.z - b.p.z, d = Math.hypot(dx, dz) || 1, want = Math.min(4, d * 1.4);
  const vx = dx / d * want - b.v.x, vz = dz / d * want - b.v.z;
  return { x: Math.max(-1, Math.min(1, vx * 0.35)), y: Math.max(-1, Math.min(1, -vz * 0.35)) };
}
// a sumo bot: chase the nearest octopus and shove it outward, but back off from the edge
export function sumoBot(p, players, tray) {
  const m = (tray.W - 1) / 2 * T, b = p.ball, edge = (tray.sumoR + 0.4) * T;
  const dc = Math.hypot(b.p.x - m, b.p.z - m);
  let tx = m, tz = m;
  if (!(p.bot.n > 0) || !p.bot.foe || p.bot.foe.done) { // a bot looks around about three times a second
    p.bot.n = 30 + ((Math.random() * 20) | 0);
    let best = 1e9; p.bot.foe = null;
    for (const o of players) { if (o === p || o.done) continue; const d = Math.hypot(o.ball.p.x - b.p.x, o.ball.p.z - b.p.z) + (o.human ? (p.huntBias || 0) : 0); if (d < best) { best = d; p.bot.foe = o; } }
  }
  p.bot.n--;
  const foe = p.bot.foe;
  if (foe && dc < edge - 1.8) { const ox = foe.ball.p.x - m, oz = foe.ball.p.z - m, ol = Math.hypot(ox, oz) || 1; tx = foe.ball.p.x + ox / ol * 0.8; tz = foe.ball.p.z + oz / ol * 0.8; }
  const dx = tx - b.p.x, dz = tz - b.p.z, d = Math.hypot(dx, dz) || 1, want = Math.min(4.5, d * 1.6);
  const vx = dx / d * want - b.v.x, vz = dz / d * want - b.v.z;
  return { x: Math.max(-1, Math.min(1, vx * 0.35)), y: Math.max(-1, Math.min(1, -vz * 0.35)) };
}

export function makeRace({ inner }) {
  const group = new THREE.Group(); inner.add(group); group.visible = false;
  const glassMat = new THREE.MeshPhongMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.2, shininess: 140, specular: 0xffffff, depthWrite: false });
  const glassGeo = new THREE.SphereGeometry(R, 28, 20);
  const players = RACERS.map((r, i) => {
    const ballG = new THREE.Group(); const glass = new THREE.Mesh(glassGeo, glassMat); glass.castShadow = true; ballG.add(glass);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.995, 0.02, 6, 40), new THREE.MeshBasicMaterial({ color: r.color })); ballG.add(ring);
    const sq = makeSquidge(r.color), pod = new THREE.Group(); pod.add(sq.group);
    const tag = nameTag(r.color); group.add(ballG, pod, tag);
    return { i, ...r, ballG, pod, sq, tag, ball: null, cp: null, done: false, place: 0, pearls: 0, human: false, bot: {}, botSpeed: 1, lastV: new THREE.Vector3() };
  });
  const shell = { holder: null, x: 0, z: 0, cool: 0 };
  let tray = null, path = [], t = 0, places = 0, firstHome = 0, mode = 'race', alive = 0, shrinkT = 0, warned = false, waveT = 0, waves = 0;
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

  function start(tr, humans, how = 'race', skill = 'normal') {
    const [lo, hi] = SKILL[skill] || SKILL.normal;
    mode = how; tray = tr; shell.holder = null; shell.cool = 0; shell.x = tr.start.x; shell.z = tr.start.z - 2 * T; shrinkT = SHRINK_EVERY; warned = false; waveT = WAVE_EVERY; waves = 0; path = mode === 'race' ? tilePath(tray) : []; t = 0; places = 0; firstHome = 0; group.visible = true; alive = players.length;
    const s = tray.start;
    players.forEach((p, i) => {
      tray.checkpointAt = null; p.ball = newBall(tray); p.cp = null;
      if (mode === 'grab') { p.ball.p.x = s.x + (i - 1.5) * 1.2; p.ball.p.z = s.z; }
      else if (mode === 'sumo') { const a = i * Math.PI / 2 + Math.PI / 4, r = (tray.sumoR - 1.2) * T; p.ball.p.x = s.x + Math.cos(a) * r; p.ball.p.z = s.z + Math.sin(a) * r; }
      else { p.ball.p.x = s.x + (i % 2 ? 0.6 : -0.6); p.ball.p.z = s.z + (i < 2 ? -0.5 : 0.6); } // a little starting grid
      p.out = false; p.shellT = 0;
      p.done = false; p.place = 0; p.pearls = 0; p.human = humans.includes(i);
      p.tag.userData.set(p.human ? `P${i + 1}` : p.name); p.tag.visible = true;
      p.bot = {}; p.botSpeed = lo + Math.random() * (hi - lo); p.huntBias = { easy: 2.5, normal: 0.8, tricky: -1.5 }[skill] ?? 0.8; p.catchUp = { easy: 0.12, normal: 0.08, tricky: 0.03 }[skill] ?? 0.08; // sumo: easy bots pick on each other
      p.ballG.visible = p.pod.visible = true; // everyone shows again at the start of each round
    });
  }
  function stop() { group.visible = false; tray = null; }

  // stickFor(i) -> {x, y} for a human seat. Returns events for sounds and messages.
  function update(dt, running, stickFor) {
    const ev = [];
    if (!tray) return ev;
    if (running) {
      t += dt;
      if (mode === 'sumo') { // the raft shrinks ring by ring; once it is tiny, waves start rocking it
        if (tray.sumoR > 1) {
          shrinkT -= dt;
          if (shrinkT < 2 && !warned) { warned = true; ev.push({ k: 'shrinkSoon' }); }
          if (shrinkT <= 0) { shrinkT = SHRINK_EVERY; warned = false; if (shrinkRaft(tray, tray.sumoR - 1)) ev.push({ k: 'shrink' }); }
        } else if ((waveT -= dt) <= 0) {
          waveT = WAVE_EVERY - Math.min(2, waves * 0.4); waves++;
          const a = Math.random() * Math.PI * 2, f = 1.6 + waves * 0.7;
          for (const p of players) { if (p.done) continue; p.ball.v.x += Math.cos(a) * f; p.ball.v.z += Math.sin(a) * f; p.sq.splat(0.4); }
          ev.push({ k: 'wave', n: waves });
        }
      }
      const steps = Math.min(8, Math.round(dt / DT) || 1);
      // catch-up: in pearl grab a bot far ahead of every player eases off, and one behind pushes harder
      const humanBest = Math.max(-1, ...players.filter(p => p.human).map(p => p.pearls));
      for (let n = 0; n < steps; n++) {
        for (const p of players) {
          if (p.done) continue;
          let st;
          if (p.human) st = stickFor(p.i);
          else if (mode === 'grab') { const a = grabBot(p, tray, players), k = p.botSpeed * (humanBest < 0 ? 1 : Math.max(0.55, Math.min(1.15, 1 - (p.pearls - humanBest) * p.catchUp))); st = { x: a.x * k, y: a.y * k }; }
          else if (mode === 'sumo') { const a = sumoBot(p, players, tray); st = { x: a.x * p.botSpeed, y: a.y * p.botSpeed }; }
          else if (mode === 'shell') { const a = shellBot(p, players, shell, tray); st = { x: a.x * p.botSpeed, y: a.y * p.botSpeed }; }
          else { const a = autopilot(path, p.ball, p.bot); st = { x: a.sx * p.botSpeed, y: a.sy * p.botSpeed }; }
          tray.checkpointAt = p.cp;
          const e = step(tray, p.ball, tiltFromStick(st.x, st.y, 0), DT);
          p.cp = tray.checkpointAt;
          const pd = tray.pads && applyPads(tray.pads, p.ball, DT);
          if (pd) ev.push({ k: pd.kind, p, pad: pd });
          if (tray.crabs && tray.crabs.length && crabHit(tray.crabs, p.ball)) ev.push({ k: 'pinch', p });
          if (e.pearl) { p.pearls++; ev.push({ k: 'pearl', p }); if (mode === 'grab') respawnPearl(tray, e.pearl, players); }
          if (e.checkpoint && p.human) ev.push({ k: 'check', p });
          if (e.impact > 2.5 && p.human) ev.push({ k: 'bump', p, v: e.impact });
          if (e.fell && mode === 'sumo') { p.done = true; p.out = true; p.place = alive; alive--; ev.push({ k: 'out', p }); continue; }
          if (e.fell) { tray.checkpointAt = p.cp; const nb = newBall(tray); Object.assign(p.ball, nb); p.bot.i = 0; p.sq.dizzy(1.6); ev.push({ k: 'fall', p }); }
          if (e.goal) { p.done = true; p.place = ++places; if (p.human && !firstHome) firstHome = t; ev.push({ k: 'home', p }); }
        }
        // balls bump into each other
        for (let a = 0; a < players.length; a++) for (let b = a + 1; b < players.length; b++) {
          const A = players[a], B = players[b];
          if (A.done || B.done) continue;
          const dx = B.ball.p.x - A.ball.p.x, dy = B.ball.p.y - A.ball.p.y, dz = B.ball.p.z - A.ball.p.z, d = Math.hypot(dx, dy, dz);
          if (d >= 2 * R || d < 1e-6) continue;
          const nx = dx / d, ny = dy / d, nz = dz / d, push = (2 * R - d) / 2;
          A.ball.p.x -= nx * push; A.ball.p.y -= ny * push; A.ball.p.z -= nz * push;
          B.ball.p.x += nx * push; B.ball.p.y += ny * push; B.ball.p.z += nz * push;
          const rv = (B.ball.v.x - A.ball.v.x) * nx + (B.ball.v.y - A.ball.v.y) * ny + (B.ball.v.z - A.ball.v.z) * nz;
          if (rv < 0) {
            const aIn = A.ball.v.x * nx + A.ball.v.z * nz, bIn = -(B.ball.v.x * nx + B.ball.v.z * nz); // how hard each charged in, before the bounce
            const j = -rv * (mode === 'sumo' ? 1.35 : 0.95); // sumo shoves harder
            A.ball.v.x -= nx * j; A.ball.v.y -= ny * j; A.ball.v.z -= nz * j;
            B.ball.v.x += nx * j; B.ball.v.y += ny * j; B.ball.v.z += nz * j;
            A.sq.splat(0.5); B.sq.splat(0.5);
            if (mode === 'shell' && shell.holder && shell.cool <= 0 && -rv > 1.2 && (A === shell.holder || B === shell.holder)) {
              const thief = A === shell.holder ? B : A;
              // only a ram steals it: the thief has to be the one charging in, not someone the holder ran into
              if ((thief === A ? aIn : bIn) > (thief === A ? bIn : aIn)) { ev.push({ k: 'shellSteal', p: thief, from: shell.holder }); shell.holder = thief; shell.cool = 1.2; }
            }
            if (-rv > 2) ev.push({ k: 'clonk', v: -rv, humans: A.human || B.human, a: A, b: B });
          }
        }
      }
      tray.checkpointAt = null;
      if (mode === 'shell') {
        shell.cool = Math.max(0, shell.cool - dt);
        if (shell.holder) { shell.holder.shellT += dt; shell.x = shell.holder.ball.p.x; shell.z = shell.holder.ball.p.z; }
        else for (const p of players) if (Math.hypot(p.ball.p.x - shell.x, p.ball.p.z - shell.z) < 0.9 && p.ball.p.y < 1.2) { shell.holder = p; shell.cool = 1; ev.push({ k: 'shellGet', p }); break; }
      }
    }
    // meshes
    for (const p of players) {
      const b = p.ball;
      p.ballG.position.set(b.p.x, b.p.y, b.p.z); p.pod.position.copy(p.ballG.position);
      v.set(b.v.z, 0, -b.v.x); const w = v.length() / R;
      if (w > 1e-4) { q.setFromAxisAngle(v.normalize(), w * dt); p.ballG.quaternion.premultiply(q); }
      p.pod.quaternion.setFromAxisAngle(UP, Math.PI); // face the camera
      v.set(b.v.x, 0, b.v.z).applyAxisAngle(UP, -Math.PI);
      p.sq.update(dt, v, b.hit, false);
      p.tag.position.set(b.p.x, b.p.y + 1.15, b.p.z);
      if (p.done) { p.ballG.visible = false; p.pod.visible = false; p.tag.visible = false; }
    }
    return ev;
  }
  return {
    start, stop, update, players, shell,
    get time() { return t; },
    get mode() { return mode; },
    // race: over when every player is home, 30 s after the first gets home, or at 2 minutes
    // sumo: over when one octopus is left, when every player has fallen off, or at 2 minutes
    get over() {
      if (!tray) return false;
      if (mode === 'grab') return t >= GRAB_TIME;
      if (mode === 'shell') return t >= SHELL_TIME;
      if (mode === 'sumo') return alive <= 1 || players.every(p => p.done || !p.human) || t > 120;
      return players.every(p => p.done || !p.human) || (firstHome && t - firstHome > 30) || t > 120;
    },
    crown() {
      if (mode === 'grab') { players.slice().sort((a, b) => b.pearls - a.pearls).forEach((p, i) => { p.place = i + 1; }); return; }
      if (mode === 'shell') { players.slice().sort((a, b) => b.shellT - a.shellT).forEach((p, i) => { p.place = i + 1; }); return; }
      if (mode !== 'sumo') return;
      const m = (tray.W - 1) / 2 * T;
      players.filter(p => !p.done).sort((a, b) => Math.hypot(a.ball.p.x - m, a.ball.p.z - m) - Math.hypot(b.ball.p.x - m, b.ball.p.z - m)).forEach((p, i) => { p.place = i + 1; });
    },
    get centre() { return tray ? { x: (tray.W - 1) * T / 2, z: (tray.H - 1) * T / 2, size: Math.max(tray.W, tray.H) * T } : { x: 0, z: 0, size: 20 }; },
    results() { return players.slice().sort((a, b) => (a.place || 99) - (b.place || 99) || b.pearls - a.pearls); },
  };
}
