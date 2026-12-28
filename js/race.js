// Race mode: up to 4 octopi on one tray, each with its own tilt. Empty seats go to neighbor bots.
// Uses the same physics as solo (one step per ball), so it never changes how the ball handles.
import * as THREE from '../vendor/three.module.min.js';
import { T, R, newBall, step, tiltFromStick, tilePath, autopilot } from './physics.js';
import { makeSquidge } from './squidge.js';
import { PALETTE } from './look.js';

export const RACERS = [
  { name: 'Squidge', color: PALETTE.coral },
  { name: 'Mint', color: PALETTE.mint },
  { name: 'Lemon', color: PALETTE.lemon },
  { name: 'Grape', color: PALETTE.grape },
];
const DT = 1 / 120;

export function makeRace({ inner }) {
  const group = new THREE.Group(); inner.add(group); group.visible = false;
  const glassMat = new THREE.MeshPhongMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.2, shininess: 140, specular: 0xffffff, depthWrite: false });
  const glassGeo = new THREE.SphereGeometry(R, 28, 20);
  const players = RACERS.map((r, i) => {
    const ballG = new THREE.Group(); const glass = new THREE.Mesh(glassGeo, glassMat); glass.castShadow = true; ballG.add(glass);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.995, 0.02, 6, 40), new THREE.MeshBasicMaterial({ color: r.color })); ballG.add(ring);
    const sq = makeSquidge(r.color), pod = new THREE.Group(); pod.add(sq.group);
    group.add(ballG, pod);
    return { i, ...r, ballG, pod, sq, ball: null, cp: null, done: false, place: 0, pearls: 0, human: false, bot: {}, botSpeed: 1, lastV: new THREE.Vector3() };
  });
  let tray = null, path = [], t = 0, places = 0, firstHome = 0;
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

  function start(tr, humans) {
    tray = tr; path = tilePath(tray); t = 0; places = 0; firstHome = 0; group.visible = true;
    const s = tray.start;
    players.forEach((p, i) => {
      tray.checkpointAt = null; p.ball = newBall(tray); p.cp = null;
      p.ball.p.x = s.x + (i % 2 ? 0.6 : -0.6); p.ball.p.z = s.z + (i < 2 ? -0.5 : 0.6); // a little starting grid
      p.done = false; p.place = 0; p.pearls = 0; p.human = humans.includes(i);
      p.bot = {}; p.botSpeed = 0.7 + Math.random() * 0.35; p.ballG.visible = p.pod.visible = true;
    });
  }
  function stop() { group.visible = false; tray = null; }

  // stickFor(i) -> {x, y} for a human seat. Returns events for sounds and messages.
  function update(dt, running, stickFor) {
    const ev = [];
    if (!tray) return ev;
    if (running) {
      t += dt;
      const steps = Math.min(8, Math.round(dt / DT) || 1);
      for (let n = 0; n < steps; n++) {
        for (const p of players) {
          if (p.done) continue;
          let st;
          if (p.human) st = stickFor(p.i);
          else { const a = autopilot(path, p.ball, p.bot); st = { x: a.sx * p.botSpeed, y: a.sy * p.botSpeed }; }
          tray.checkpointAt = p.cp;
          const e = step(tray, p.ball, tiltFromStick(st.x, st.y, 0), DT);
          p.cp = tray.checkpointAt;
          if (e.pearl) { p.pearls++; ev.push({ k: 'pearl', p }); }
          if (e.checkpoint && p.human) ev.push({ k: 'check', p });
          if (e.impact > 2.5 && p.human) ev.push({ k: 'bump', p, v: e.impact });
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
            const j = -rv * 0.95; // nearly elastic, a little extra bounce for fun
            A.ball.v.x -= nx * j; A.ball.v.y -= ny * j; A.ball.v.z -= nz * j;
            B.ball.v.x += nx * j; B.ball.v.y += ny * j; B.ball.v.z += nz * j;
            A.sq.splat(0.5); B.sq.splat(0.5);
            if (-rv > 2) ev.push({ k: 'clonk', v: -rv, humans: A.human || B.human });
          }
        }
      }
      tray.checkpointAt = null;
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
      if (p.done) { p.ballG.visible = false; p.pod.visible = false; }
    }
    return ev;
  }
  return {
    start, stop, update, players,
    get time() { return t; },
    // over when every player is home, 30 s after the first player gets home, or at 2 minutes
    get over() { return !!tray && (players.every(p => p.done || !p.human) || (firstHome && t - firstHome > 30) || t > 120); },
    get centre() { return tray ? { x: (tray.W - 1) * T / 2, z: (tray.H - 1) * T / 2, size: Math.max(tray.W, tray.H) * T } : { x: 0, z: 0, size: 20 }; },
    results() { return players.slice().sort((a, b) => (a.place || 99) - (b.place || 99) || b.pearls - a.pearls); },
  };
}
