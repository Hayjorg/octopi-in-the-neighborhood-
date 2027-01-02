// Squidge: a small spotted octopus (look D in the concept sheet) who rides inside the ball. Built from spheres, animated in code (no clips).
// The body stays upright while the ball spins around it; the tentacles trail behind the roll,
// stretch out at speed and splay against the glass on a bump.
import * as THREE from '../vendor/three.module.min.js';
import { mat, PALETTE } from './look.js?v=1798899263';

const tmpN = new THREE.Vector3();
const ARMS = 8, SEGS = 9, INNER = 0.43; // keep every part inside the glass (ball radius 0.5)

// One arm bead: skin on top, pale pink underneath, with a round sucker in the middle. Painted into the
// vertices, and all beads of one octopus are drawn in a single call. Local +x points away from the body.
function armBead(color) {
  const geo = new THREE.SphereGeometry(1, 18, 14), pos = geo.attributes.position, out = new Float32Array(pos.count * 3);
  const skin = new THREE.Color(color), pale = new THREE.Color(PALETTE.shell), sucker = skin.clone().lerp(pale, 0.35);
  const under = new THREE.Vector3(0.93, -0.37, 0).normalize(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const a = n.fromBufferAttribute(pos, i).angleTo(under);
    (a < 0.4 ? sucker : a < 1.0 ? pale : skin).toArray(out, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}

export function makeSquidge(color = 0xff7a6b) {
  const group = new THREE.Group(), rig = new THREE.Group(); group.add(rig); // rig slides inside the ball
  const skin = mat({ color, roughness: 0.55 });
  const spots = mat({ color: new THREE.Color(color).multiplyScalar(0.62), roughness: 0.6 });
  const white = mat({ color: 0xffffff, roughness: 0.3 });
  const dark = mat({ color: 0x1b1530, roughness: 0.4 });
  const cheek = mat({ color: 0xff9fb0, roughness: 0.7, transparent: true, opacity: 0.85 });

  const body = new THREE.Group(); rig.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), skin);
  head.scale.set(1, 1.2, 0.98); head.position.y = 0.06; body.add(head);
  const hatSpot = new THREE.Group(); hatSpot.position.y = 0.29; body.add(hatSpot); // hats sit here
  // flat spots on the skin: [turn around the head (0 = face), height 0..1, size], big ones at the back and sides
  const spotGeo = new THREE.SphereGeometry(1, 12, 8);
  for (const [turn, h, s] of [[0.55, 0.72, 0.034], [0.15, 0.84, 0.02], [-0.7, 0.66, 0.026], [1.5, 0.45, 0.042], [2.2, 0.72, 0.03], [2.9, 0.4, 0.046], [-2.5, 0.66, 0.036], [-1.7, 0.35, 0.034], [-1.5, 0.78, 0.018]]) {
    const r = Math.sqrt(1 - h * h), d = new THREE.Mesh(spotGeo, spots), nx = Math.sin(turn) * r, nz = -Math.cos(turn) * r;
    d.position.set(nx * 0.2, 0.06 + h * 0.24, nz * 0.196); d.scale.set(s, s, 0.008);
    d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tmpN.set(nx / 0.2, h / 0.24, nz / 0.196).normalize()); body.add(d);
  }
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * 0.075, 0.07, -0.16); body.add(e);
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), white); e.add(w);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), dark); p.position.z = -0.035; e.add(p);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), white); glint.position.set(0.008, 0.01, -0.024); p.add(glint);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6), cheek); blush.scale.set(1, 0.55, 0.4); blush.position.set(sx * 0.12, 0.0, -0.15); body.add(blush);
    eyes.push({ e, p });
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12, Math.PI), dark);
  mouth.rotation.set(0, 0, Math.PI); mouth.position.set(0, 0.0, -0.185); body.add(mouth);

  // tentacles: chains of shrinking beads; each bead chases a target that leans away from the roll
  const arms = [];
  const bead = armBead(color), beads = new THREE.InstancedMesh(bead, mat({ color: 0xffffff, vertexColors: true }), ARMS * SEGS);
  beads.frustumCulled = false; rig.add(beads); // the beads move every frame, so skip the stale bounds check
  const beadM = new THREE.Matrix4(), beadS = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (let a = 0; a < ARMS; a++) {
    const ang = (a / ARMS) * Math.PI * 2 + Math.PI / ARMS;
    const segs = [];
    for (let s = 0; s < SEGS; s++) {
      segs.push({ r: 0.062 * (1 - s / (SEGS + 4)), pos: new THREE.Vector3(Math.cos(ang) * 0.1, -0.08 - s * 0.028, Math.sin(ang) * 0.1) });
    }
    arms.push({ i: a, q: new THREE.Quaternion().setFromAxisAngle(Y, -ang), ang, segs, phase: a * 0.9 });
  }

  let t = 0, splat = 0, dizzy = 0, blinkT = 2 + Math.random() * 3, idleT = 0, lookAt = 0, turn = 0;
  const prevVel = new THREE.Vector3(), accel = new THREE.Vector3(), slosh = new THREE.Vector3(), sloshV = new THREE.Vector3(), want = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  // vel: ball velocity in the upright frame Squidge lives in. hit: bump size this frame.
  function update(dt, vel, hit, fp) {
    t += dt;
    const speed = Math.hypot(vel.x, vel.z);
    if (hit > 2.5) splat = Math.min(1, splat + hit * 0.15);
    splat = Math.max(0, splat - dt * 1.8);
    dizzy = Math.max(0, dizzy - dt);
    // Squidge slides around inside the ball: pushed back when it speeds up, forward when it brakes
    if (dt > 0) { want.set(vel.x - prevVel.x, 0, vel.z - prevVel.z).divideScalar(dt); accel.lerp(want, Math.min(1, dt * 8)); }
    prevVel.copy(vel);
    want.set(-accel.x * 0.012 - vel.x * 0.004, 0, -accel.z * 0.012 - vel.z * 0.004);
    if (want.length() > 0.11) want.setLength(0.11);
    sloshV.addScaledVector(want.sub(slosh), dt * 70).multiplyScalar(Math.max(0, 1 - dt * 9));
    slosh.addScaledVector(sloshV, dt);
    rig.position.set(slosh.x, -Math.hypot(slosh.x, slosh.z) * 0.45, slosh.z);
    // when the ball rests, Squidge gets curious and looks around; when it rolls, faces front again
    idleT = speed < 0.4 ? idleT + dt : 0;
    if (idleT > 1.5 && Math.random() < dt * 0.6) lookAt = (Math.random() - 0.5) * 2.4;
    if (idleT <= 1.5) lookAt = 0;
    turn += (lookAt - turn) * Math.min(1, dt * 3);
    rig.rotation.y = turn;
    // blink now and then
    blinkT -= dt; const blink = blinkT < 0.12 ? 0.12 : 1; if (blinkT < 0) blinkT = 2 + Math.random() * 3.5;
    // body leans into the roll and bobs; a bump squashes it
    body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, -vel.z * 0.03, Math.min(1, dt * 6));
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, vel.x * 0.03, Math.min(1, dt * 6));
    body.position.y = Math.sin(t * (3 + speed)) * 0.012 * Math.min(1, speed / 3) - splat * 0.04;
    body.scale.set(1 + splat * 0.18, 1 - splat * 0.2, 1 + splat * 0.18);
    // face: bigger eyes at speed, a dizzy swirl after a fall
    const wide = 1 + Math.min(0.5, speed / 18) + splat * 0.3;
    for (const [i, { e, p }] of eyes.entries()) {
      e.scale.set(wide, wide * blink, wide);
      if (dizzy > 0) { const k = t * 9 + i * Math.PI; p.position.x = Math.cos(k) * 0.015; p.position.y = Math.sin(k) * 0.015; }
      else { p.position.x = THREE.MathUtils.clamp(vel.x * 0.003, -0.015, 0.015); p.position.y = 0; }
    }
    mouth.scale.set(1 + Math.min(1, speed / 10), 1 + Math.min(1.5, speed / 6), 1);
    // tentacles
    const trailX = -vel.x * 0.012, trailZ = -vel.z * 0.012;
    for (const arm of arms) {
      const ox = Math.cos(arm.ang), oz = Math.sin(arm.ang);
      for (let s = 0; s < SEGS; s++) {
        const k = (s + 1) / SEGS, seg = arm.segs[s];
        const spread = 0.1 + k * (0.19 + splat * 0.13 + Math.min(0.1, speed * 0.008));
        const wave = Math.sin(t * (4 + speed * 0.8) + arm.phase + k * 4) * (0.02 + Math.min(0.04, speed * 0.005)) * k; // paddles faster at speed
        const curl = Math.max(0, k - 0.6) * 0.19 * (1 - splat); // tips curl up
        tmp.set(ox * (spread + curl) + trailX * k * k * 4 + wave * oz, -0.09 - k * (0.2 - splat * 0.12) + speed * 0.004 * k + curl * 1.6, oz * (spread + curl) + trailZ * k * k * 4 - wave * ox);
        if (tmp.length() > INNER + 0.02 - seg.r) tmp.setLength(INNER + 0.02 - seg.r);
        seg.pos.lerp(tmp, Math.min(1, dt * (14 - k * 9)));
        beads.setMatrixAt(arm.i * SEGS + s, beadM.compose(seg.pos, arm.q, beadS.setScalar(seg.r)));
      }
    }
    beads.instanceMatrix.needsUpdate = true;
    group.visible = !fp;
  }
  return { group, update, hatSpot, dizzy(sec = 1.6) { dizzy = sec; }, splat(v = 1) { splat = Math.min(1, splat + v); } };
}
