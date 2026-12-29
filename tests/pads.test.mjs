// Boosters and spring pads in Node: the jump in Spring hop lane clears its gap, boosters speed you up.
import * as THREE from '../vendor/three.module.min.js';
const { buildTray, newBall, step, T, tiltFromStick } = await import('../js/physics.js');
const { findPads, applyPads, BOOST_SPEED, findCrabs, moveCrabs, crabHit } = await import('../js/pads.js');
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
// whirlpool: a slow ball gets swirled and kept; a fast one rolls out
const cove = buildTray(LEVELS.find(l => l.name === 'Whirlpool cove')), cp = findPads(cove);
const wp = cp.find(p => p.kind === 'whirl');
const run = (b, sec, tilt = { x: 0, z: 0 }) => { for (let i = 0; i < 120 * sec; i++) { step(cove, b, tilt, 1 / 120); applyPads(cp, b, 1 / 120); } };
const slow = newBall(cove); slow.p.x = wp.x + 0.6; slow.p.z = wp.z; run(slow, 2);
ok(Math.hypot(slow.p.x - wp.x, slow.p.z - wp.z) < 1.2 && Math.hypot(slow.v.x, slow.v.z) > 1, 'a whirlpool swirls a slow ball round and keeps it');
const fast = newBall(cove); fast.p.x = wp.x + 0.6; fast.p.z = wp.z; run(fast, 3.5, tiltFromStick(0, 1, 0));
ok(Math.hypot(fast.p.x - wp.x, fast.p.z - wp.z) > 1.5, 'tilting hard rolls you out of a whirlpool within a few seconds');
// kelp slows, ice keeps speed
const garden = buildTray(LEVELS.find(l => l.name === 'Frosty kelp garden')), gp = findPads(garden);
const onTile = (ch) => { const r = garden.rows.findIndex(row => row.includes(ch)); return { x: garden.rows[r].indexOf(ch) * T, z: r * T }; };
const speedAfter = (ch) => { const b = newBall(garden), at = onTile(ch); b.p.x = at.x; b.p.z = at.z; b.v.x = 0.6; for (let i = 0; i < 60; i++) { step(garden, b, { x: 0, z: 0 }, 1 / 120); applyPads(gp, b, 1 / 120); } return b.v.x; };
const kelpV = speedAfter('k'), iceV = speedAfter('i');
ok(kelpV < 0.4 && iceV > 0.59, `kelp slows you (${kelpV.toFixed(2)}), ice keeps your speed (${iceV.toFixed(2)})`);
// bonus clock: collected once
const clock = gp.find(p => p.kind === 'clock'), cb = newBall(garden); cb.p.x = clock.x; cb.p.z = clock.z;
const first = applyPads(gp, cb, 1 / 120), second = applyPads(gp, cb, 1 / 120);
ok(first === clock && clock.got && second !== clock, 'a bonus clock is collected once');
// crabs walk their row and pinch you away
const cc = buildTray(LEVELS.find(l => l.name === 'Crab crossing')), crabs = findCrabs(cc);
for (let i = 0; i < 600; i++) moveCrabs(crabs, 1 / 60);
ok(crabs.length === 4 && crabs.every(c => c.x >= c.min && c.x <= c.max && c.max > c.min), 'four crabs stay on their rows');
const cr = crabs[0], hb = newBall(cc); hb.p.x = cr.x + 0.5; hb.p.z = cr.z; hb.v.x = -2;
ok(crabHit(crabs, hb) === cr && hb.v.x >= 4.4, 'a crab pinches the ball away');
const edge = newBall(cove); edge.p.x = wp.x + 1.1; edge.p.z = wp.z; edge.v.x = 0; applyPads(cp, edge, 1 / 120);
ok(Math.abs(edge.v.z) > 0, 'a whirlpool pulls at its round edge, past its tile');
const sink = newBall(cc); sink.p.x = crabs[1].x + 0.5; sink.p.z = crabs[1].z; sink.p.y = -2; ok(crabHit(crabs, sink) === null, 'crabs leave a falling ball alone');
process.exit(fails ? 1 : 0);
