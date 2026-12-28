// Boosters and spring pads in Node: the jump in Spring hop lane clears its gap, boosters speed you up.
import * as THREE from '../vendor/three.module.min.js';
const { buildTray, newBall, step, T, tiltFromStick } = await import('../js/physics.js');
const { findPads, applyPads, BOOST_SPEED } = await import('../js/pads.js');
const { LEVELS } = await import('../js/levels.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const lane = LEVELS.find(l => l.name === 'Spring hop lane');
for (const [speed, push] of [[2, 0.3], [3.5, 0.6], [6, 1]]) for (const [from, gapRow, land] of [[18, 15, 14], [8, 5, 4]]) {
  const tray = buildTray(lane), pads = findPads(tray), b = newBall(tray);
  b.p.x = 4 * T; b.p.z = from * T; b.v.z = -speed; // roll forward onto the spring slow, normal or fast
  let fell = false, maxY = 0, boosted = false, sprung = false;
  for (let i = 0; i < 120 * 5; i++) {
    const e = step(tray, b, tiltFromStick(0, push, 0), 1 / 120); const pd = applyPads(pads, b, 1 / 120);
    if (pd && pd.kind === 'boost') boosted = true; if (pd && pd.kind === 'spring') sprung = true;
    maxY = Math.max(maxY, b.p.y); if (e.fell) { fell = true; break; }
    if (sprung && b.p.z < gapRow * T - T / 2 && b.grounded) break;
  }
  ok(sprung && !fell && b.p.z < gapRow * T - T / 2 && b.grounded, `at ${speed} m/s tilting ${push}, jump from row ${from} over the gap at row ${gapRow}: sprung ${maxY.toFixed(1)} high, landed at row ${(b.p.z / T).toFixed(1)}${fell ? ' (fell)' : ''}${b.grounded ? '' : ' (in the air)'}`);
}
// booster on Kelp speedway shoots you forward at full speed
const kelp = buildTray(LEVELS.find(l => l.name === 'Kelp speedway')), kp = findPads(kelp), kb = newBall(kelp);
kb.p.x = 6 * T; kb.p.z = 7 * T; kb.v.x = 2; kb.v.z = 0; let hit = null;
for (let i = 0; i < 600 && !hit; i++) { step(kelp, kb, { x: 0, z: 0 }, 1 / 120); hit = applyPads(kp, kb, 1 / 120); }
ok(hit && hit.kind === 'boost' && kb.v.x >= BOOST_SPEED - 0.01, `booster sets speed to ${kb.v.x.toFixed(1)}`);
const p2 = findPads(kelp); ok(p2.filter(p => p.kind === 'boost').length === 8, 'Kelp speedway winds through 8 boosters');
const back = newBall(kelp); back.p.x = 6 * T; back.p.z = 7 * T; back.v.x = -3; back.v.z = 0;
ok(!applyPads(kp, back, 1 / 120) && back.v.x === -3, 'rolling backward over a booster does nothing');
process.exit(fails ? 1 : 0);
