// Fun tiles on top of the floor: speed boosters and spring pads. They only nudge the ball's speed
// after the normal physics step, so how the ball rolls, bounces and lands stays exactly the same.
//   ^ v < >  booster: shoots you that way (^ is toward the far end of the tray)
//   J        spring pad: bounces you up, keeping your speed, so you can hop gaps and walls
//   O        whirlpool: swirls you round and tugs you to the middle; roll hard to get out
//   k        kelp patch: sticky, slows you right down
//   i        ice: no grip, you keep sliding
//   +        bonus clock: grab it for 5 more seconds
//   X        crab: scuttles side to side along its row and pinches you away
import * as THREE from '../vendor/three.module.min.js';
import { T } from './physics.js?v=1798899263';
import { mat, PALETTE } from './look.js?v=1798899263';

const DIRS = { '^': [0, -1], 'v': [0, 1], '<': [-1, 0], '>': [1, 0] };
export const BOOST_SPEED = 10.5, SPRING_UP = 7, SPRING_MIN_RUN = 4.2, SPRING_MAX_RUN = 5;

export function findPads(tray) {
  const pads = [];
  tray.rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (DIRS[ch]) pads.push({ kind: 'boost', x: c * T, z: r * T, dx: DIRS[ch][0], dz: DIRS[ch][1], t: 0 });
    else if (ch === 'J') pads.push({ kind: 'spring', x: c * T, z: r * T, t: 0 });
    else if (ch === 'O') pads.push({ kind: 'whirl', x: c * T, z: r * T, t: 0 });
    else if (ch === 'k') pads.push({ kind: 'kelp', x: c * T, z: r * T, t: 0 });
    else if (ch === 'i') pads.push({ kind: 'ice', x: c * T, z: r * T, t: 0 });
    else if (ch === '+') pads.push({ kind: 'clock', x: c * T, z: r * T, t: 0, got: false });
  }));
  return pads;
}

export const WHIRL_R = 1.2;
export const FLOOR_FRICTION = 0.55; // the physics step's rolling friction (physics.js), cancelled on ice
// call once per physics step for each ball; returns the pad that fired this step, if any
export function applyPads(pads, b, dt) {
  b.padCool = Math.max(0, (b.padCool || 0) - dt);
  const onFloor = b.p.y <= 0.85 && b.p.y >= 0;
  if (!onFloor) { b.inWhirl = false; return null; }
  let fired = null;
  for (const pd of pads) {
    const dx = b.p.x - pd.x, dz = b.p.z - pd.z;
    const lim = pd.kind === 'whirl' ? WHIRL_R : T / 2; // whirlpools reach a little past their tile, as a circle
    if (Math.abs(dx) > lim || Math.abs(dz) > lim) continue;
    if (pd.kind === 'kelp') { const k = 1 - 2.6 * dt; b.v.x *= k; b.v.z *= k; continue; }
    if (pd.kind === 'ice') { const k = 1 / (1 - FLOOR_FRICTION * dt); b.v.x *= k; b.v.z *= k; continue; }
    if (pd.kind === 'whirl') {
      const d = Math.hypot(dx, dz);
      if (d < WHIRL_R) {
        const tx = -dz / (d || 1), tz = dx / (d || 1);
        // the water pulls your speed toward a slow inward spiral; the faster you already roll, the less it grabs you
        const sp = Math.hypot(b.v.x, b.v.z), grip = Math.max(0, 1 - sp / 5.5);
        const wx = tx * 2.2 - dx * 2.0, wz = tz * 2.2 - dz * 2.0, k = Math.min(1, 3 * grip * dt);
        b.v.x += (wx - b.v.x) * k; b.v.z += (wz - b.v.z) * k;
        if (!b.inWhirl) { b.inWhirl = true; pd.t = 1; fired = pd; }
      }
      continue;
    }
    if (pd.kind === 'clock') {
      if (!pd.got && Math.hypot(dx, dz) < 0.9) { pd.got = true; pd.t = 1; fired = pd; }
      continue;
    }
    if (b.padCool > 0) continue;
    if (pd.kind === 'boost') {
      if (Math.abs(dx) > 0.85 || Math.abs(dz) > 0.85) continue;
      const along = b.v.x * pd.dx + b.v.z * pd.dz;
      if (along < -0.5) continue; // rolling back over a booster doesn't fling you, so you can't get stuck bouncing
      const side = { x: b.v.x - along * pd.dx, z: b.v.z - along * pd.dz };
      const v = Math.max(along, BOOST_SPEED);
      b.v.x = pd.dx * v + side.x * 0.5; b.v.z = pd.dz * v + side.z * 0.5;
      b.padCool = 0.35;
    } else if (pd.kind === 'spring') {
      if (Math.abs(dx) > 0.55 || Math.abs(dz) > 0.55) continue; // springs fire near their middle, so hops start from the same spot
      b.v.y = SPRING_UP; b.p.y = Math.max(b.p.y, 0.52);
      const run = Math.hypot(b.v.x, b.v.z); // keep hops a steady length, so the landing is always reachable
      const want = Math.max(SPRING_MIN_RUN, Math.min(SPRING_MAX_RUN, run));
      if (run > 0.5) { b.v.x *= want / run; b.v.z *= want / run; }
      b.padCool = 0.8;
    } else continue;
    pd.t = 1; fired = pd;
  }
  if (!pads.some(pd => pd.kind === 'whirl' && Math.hypot(b.p.x - pd.x, b.p.z - pd.z) < WHIRL_R)) b.inWhirl = false;
  return fired;
}

/* ---------- crabs: they walk their row between the ends of the floor and pinch you away ---------- */
export function findCrabs(tray) {
  const crabs = [];
  tray.rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch !== 'X') return;
    let a = c, b = c;
    while (a - 1 >= 0 && tray.grid[r][a - 1] === 1) a--;
    while (b + 1 < tray.W && tray.grid[r][b + 1] === 1) b++;
    crabs.push({ x: c * T, z: r * T, min: a * T, max: b * T, dir: 1, speed: 1.3, t: Math.random() * 6, pinch: 0 });
  }));
  return crabs;
}
export function moveCrabs(crabs, dt) {
  for (const cr of crabs) {
    cr.t += dt; cr.pinch = Math.max(0, cr.pinch - dt);
    if (cr.pinch > 0.3) continue; // stops for a moment after a pinch
    cr.x += cr.dir * cr.speed * dt;
    if (cr.x > cr.max) { cr.x = cr.max; cr.dir = -1; } else if (cr.x < cr.min) { cr.x = cr.min; cr.dir = 1; }
  }
}
export const CRAB_R = 0.4;
// a ball touching a crab gets pushed straight away from it; returns the crab, if any
export function crabHit(crabs, b) {
  if (b.p.y > 1.2 || b.p.y < 0) return null; // no pinching a ball that's already falling
  for (const cr of crabs) {
    const dx = b.p.x - cr.x, dz = b.p.z - cr.z, d = Math.hypot(dx, dz), min = 0.5 + CRAB_R;
    if (d >= min || d < 1e-6) continue;
    const nx = dx / d, nz = dz / d;
    b.p.x = cr.x + nx * min; b.p.z = cr.z + nz * min;
    const vn = b.v.x * nx + b.v.z * nz, kick = Math.max(4.5, -vn * 1.2);
    b.v.x += (kick - vn) * nx; b.v.z += (kick - vn) * nz;
    cr.pinch = 0.6;
    return cr;
  }
  return null;
}

// meshes: glowing arrow plates and coil springs, all made in code
// paint(material, picture) puts a painted picture on a tile once it loads; without it they stay plain
export function padMeshes(pads, parent, paint = () => {}) {
  const plate = new THREE.BoxGeometry(T * 0.86, 0.06, T * 0.86);
  const chevron = new THREE.Shape(); chevron.moveTo(-0.45, -0.1); chevron.lineTo(0, 0.35); chevron.lineTo(0.45, -0.1); chevron.lineTo(0.45, -0.35); chevron.lineTo(0, 0.1); chevron.lineTo(-0.45, -0.35); chevron.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevron);
  for (const pd of pads) {
    const g = new THREE.Group(); g.position.set(pd.x, 0.01, pd.z); parent.add(g); pd.mesh = g;
    if (pd.kind === 'boost') {
      const base = new THREE.Mesh(plate, mat({ color: 0x1d6f86 })); base.position.y = 0.03; base.receiveShadow = true; g.add(base);
      g.rotation.y = Math.atan2(-pd.dx, -pd.dz); // the chevrons point the way you get shot
      pd.chevs = [];
      for (let k = 0; k < 2; k++) {
        const m = new THREE.Mesh(chevGeo, mat({ color: PALETTE.lemon, emissive: 0x8a6d00, emissiveIntensity: 0.8 }));
        m.rotation.x = -Math.PI / 2; m.position.set(0, 0.07, 0.35 - k * 0.7); g.add(m); pd.chevs.push(m);
      }
    } else if (pd.kind === 'whirl') {
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.05, 32), mat({ color: 0x0b4f6c })); pool.position.y = 0.03; g.add(pool); paint(pool.material, 'whirlpool.jpg');
      const swirl = new THREE.Group(); g.add(swirl); pd.swirl = swirl;
      for (let k = 0; k < 3; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3 + k * 0.25, 0.035, 6, 24, Math.PI * 1.3), mat({ color: 0x9bf6ff, emissive: 0x1b6f80 })); ring.rotation.x = -Math.PI / 2; ring.rotation.z = k * 2; ring.position.y = 0.07; swirl.add(ring); }
    } else if (pd.kind === 'kelp') {
      const bed = new THREE.Mesh(plate, mat({ color: 0x2d6a3e })); bed.position.y = 0.03; g.add(bed); paint(bed.material, 'kelp_patch.jpg');
      pd.fronds = [];
      for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5 + (k % 3) * 0.15, 5), mat({ color: k % 2 ? PALETTE.kelp : PALETTE.kelpDark })); f.position.set(Math.cos(k * 2.4) * 0.6, 0.3, Math.sin(k * 2.4) * 0.6); g.add(f); pd.fronds.push(f); }
    } else if (pd.kind === 'ice') {
      const sheet = new THREE.Mesh(plate, mat({ color: 0xd8f3ff, transparent: true, opacity: 0.85, roughness: 0.05 })); sheet.position.y = 0.035; g.add(sheet); paint(sheet.material, 'ice.jpg');
      for (let k = 0; k < 3; k++) { const crack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.01, 0.03), mat({ color: 0xffffff })); crack.rotation.y = k * 1.1; crack.position.set((k - 1) * 0.35, 0.07, (k % 2) * 0.3 - 0.15); g.add(crack); }
    } else if (pd.kind === 'clock') {
      const clock = new THREE.Group(); clock.position.y = 0.6; g.add(clock); pd.clock = clock;
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 24), mat({ color: 0xffffff })); face.rotation.x = Math.PI / 2; clock.add(face);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 24), mat({ color: PALETTE.gold, emissive: 0x6b4e00 })); clock.add(rim);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.1), mat({ color: PALETTE.navy })); hand.position.y = 0.08; clock.add(hand);
      const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.1), mat({ color: PALETTE.navy })); hand2.position.x = 0.06; clock.add(hand2);
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.78, 0.12, 24), mat({ color: 0x5b4636 })); base.position.y = 0.06; g.add(base);
      const coil = new THREE.Group(); g.add(coil); pd.coil = coil;
      for (let k = 0; k < 3; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 24), mat({ color: 0xcfd8dc, metalness: 0.4, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.16 + k * 0.08; coil.add(ring); }
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 24), mat({ color: PALETTE.coral })); top.position.y = 0.4; coil.add(top);
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 20), mat({ color: 0xffffff })); dot.position.y = 0.41; coil.add(dot);
    }
  }
}

export function animatePads(pads, dt, t) {
  for (const pd of pads) {
    pd.t = Math.max(0, pd.t - dt * 3);
    if (pd.chevs) pd.chevs.forEach((m, k) => { const s = 0.55 + 0.45 * Math.max(pd.t, (Math.sin(t * 6 - k * 1.6) + 1) / 2); m.material.emissiveIntensity = s; });
    if (pd.swirl) pd.swirl.rotation.y = -t * 3;
    if (pd.fronds) pd.fronds.forEach((f, k) => { f.rotation.z = Math.sin(t * 1.8 + k) * 0.25; });
    if (pd.clock) { pd.clock.visible = !pd.got; pd.clock.rotation.y = t * 2; pd.clock.position.y = 0.6 + Math.sin(t * 3) * 0.08; }
    if (pd.coil) { const sq = pd.t > 0.6 ? 0.45 : 1 + Math.sin(pd.t * 14) * pd.t * 0.35; pd.coil.scale.y = sq; }
  }
}

// a little red crab, made in code: round shell, two claws, eyes on stalks, six legs
export function crabMeshes(crabs, parent) {
  const shell = mat({ color: PALETTE.coralDark || 0xd9534f }), light = mat({ color: PALETTE.coral }), eye = mat({ color: 0xffffff }), pupil = mat({ color: PALETTE.navy });
  for (const cr of crabs) {
    const g = new THREE.Group(); parent.add(g); cr.mesh = g;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 10), shell); body.scale.set(1.25, 0.55, 0.9); body.position.y = 0.25; body.castShadow = true; g.add(body);
    cr.claws = [];
    for (const sx of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(sx * 0.38, 0.3, -0.18); g.add(arm); cr.claws.push(arm);
      const claw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), light); claw.scale.set(1, 0.7, 1.2); claw.position.z = -0.12; arm.add(claw);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), shell); stalk.position.set(sx * 0.1, 0.45, -0.15); g.add(stalk);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eye); e.position.set(sx * 0.1, 0.56, -0.15); g.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), pupil); p.position.set(sx * 0.1, 0.56, -0.2); g.add(p);
      for (let k = 0; k < 3; k++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.3, 5), shell); leg.position.set(sx * 0.33, 0.12, -0.05 + k * 0.15); leg.rotation.z = sx * 1.0; g.add(leg); }
    }
  }
}
export function animateCrabs(crabs) {
  for (const cr of crabs) {
    if (!cr.mesh) continue;
    cr.mesh.position.set(cr.x, Math.abs(Math.sin(cr.t * 10)) * 0.04, cr.z);
    const snap = cr.pinch > 0 ? Math.sin(cr.pinch * 30) * 0.5 : Math.sin(cr.t * 3) * 0.15;
    cr.claws.forEach((c, k) => { c.rotation.y = (k ? -1 : 1) * snap; });
  }
}
