// Fun tiles on top of the floor: speed boosters and spring pads. They only nudge the ball's speed
// after the normal physics step, so how the ball rolls, bounces and lands stays exactly the same.
//   ^ v < >  booster: shoots you that way (^ is toward the far end of the tray)
//   J        spring pad: bounces you up, keeping your speed, so you can hop gaps and walls
import * as THREE from '../vendor/three.module.min.js';
import { T } from './physics.js?v=1798497333';
import { mat, PALETTE } from './look.js?v=1798497333';

const DIRS = { '^': [0, -1], 'v': [0, 1], '<': [-1, 0], '>': [1, 0] };
export const BOOST_SPEED = 10.5, SPRING_UP = 7, SPRING_MIN_RUN = 4.2, SPRING_MAX_RUN = 5;

export function findPads(tray) {
  const pads = [];
  tray.rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (DIRS[ch]) pads.push({ kind: 'boost', x: c * T, z: r * T, dx: DIRS[ch][0], dz: DIRS[ch][1], t: 0 });
    else if (ch === 'J') pads.push({ kind: 'spring', x: c * T, z: r * T, t: 0 });
  }));
  return pads;
}

// call once per physics step for each ball; returns the pad that fired, if any
export function applyPads(pads, b, dt) {
  b.padCool = Math.max(0, (b.padCool || 0) - dt);
  if (b.padCool > 0 || b.p.y > 0.85 || b.p.y < 0) return null;
  for (const pd of pads) {
    const reach = pd.kind === 'spring' ? 0.55 : 0.85; // springs fire near their middle, so hops start from the same spot
    if (Math.abs(b.p.x - pd.x) > reach || Math.abs(b.p.z - pd.z) > reach) continue;
    if (pd.kind === 'boost') {
      const along = b.v.x * pd.dx + b.v.z * pd.dz;
      if (along < -0.5) continue; // rolling back over a booster doesn't fling you, so you can't get stuck bouncing
      const side = { x: b.v.x - along * pd.dx, z: b.v.z - along * pd.dz };
      const v = Math.max(along, BOOST_SPEED);
      b.v.x = pd.dx * v + side.x * 0.5; b.v.z = pd.dz * v + side.z * 0.5;
      b.padCool = 0.35;
    } else {
      b.v.y = SPRING_UP; b.p.y = Math.max(b.p.y, 0.52);
      const run = Math.hypot(b.v.x, b.v.z); // keep hops a steady length, so the landing is always reachable
      const want = Math.max(SPRING_MIN_RUN, Math.min(SPRING_MAX_RUN, run));
      if (run > 0.5) { b.v.x *= want / run; b.v.z *= want / run; }
      b.padCool = 0.8;
    }
    pd.t = 1;
    return pd;
  }
  return null;
}

// meshes: glowing arrow plates and coil springs, all made in code
export function padMeshes(pads, parent) {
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
    if (pd.coil) { const sq = pd.t > 0.6 ? 0.45 : 1 + Math.sin(pd.t * 14) * pd.t * 0.35; pd.coil.scale.y = sq; }
  }
}
