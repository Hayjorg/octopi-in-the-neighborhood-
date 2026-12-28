// Run: node tests/physics.test.mjs
import { LEVELS } from '../js/levels.js';
import { buildTray, newBall, step, tiltFromStick, tilePath, autopilot, R } from '../js/physics.js';

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const DT = 1 / 120;

{ // a ball on a flat tray stays put
  const tray = buildTray(LEVELS[0]), b = newBall(tray);
  for (let i = 0; i < 600; i++) step(tray, b, { x: 0, z: 0 }, DT);
  ok(Math.hypot(b.p.x - tray.start.x, b.p.z - tray.start.z) < 0.01 && Math.abs(b.p.y - R) < 0.02, 'ball sits still on a flat tray');
}
{ // tilting forward (stick up, camera heading 0) rolls the ball toward the far end (-z)
  const tray = buildTray(LEVELS[0]), b = newBall(tray), z0 = b.p.z;
  for (let i = 0; i < 60; i++) step(tray, b, tiltFromStick(0, 1, 0), DT);
  ok(b.p.z < z0 - 0.3 && Math.abs(b.p.x - tray.start.x) < 0.01, 'stick forward rolls the ball forward');
}
{ // tilting right rolls right, and rolling off the side makes the ball fall
  const tray = buildTray(LEVELS[1]), b = newBall(tray);
  let fell = false;
  for (let i = 0; i < 1200 && !fell; i++) fell = step(tray, b, tiltFromStick(1, 0, 0), DT).fell;
  ok(fell, 'rolling off the edge counts as a fall');
}
{ // camera heading turns the stick: with the camera turned 90 degrees, forward rolls along +x... or -x
  const tray = buildTray(LEVELS[0]), b = newBall(tray), x0 = b.p.x;
  for (let i = 0; i < 60; i++) step(tray, b, tiltFromStick(0, 1, Math.PI / 2), DT);
  ok(Math.abs(b.p.x - x0) > 0.3 && Math.abs(b.p.z - tray.start.z) < 0.01, 'stick follows the camera heading');
}
{ // walls bounce the ball back
  const tray = buildTray(LEVELS[2]), b = newBall(tray);
  let maxX = -1e9;
  for (let i = 0; i < 600; i++) { step(tray, b, tiltFromStick(-1, 0, 0), DT); }
  ok(b.p.x > 0.5 && b.p.y > 0, 'wall stops the ball from leaving the deck');
}
// every tray can be finished in time by a careful player
for (const L of LEVELS) {
  const tray = buildTray(L), b = newBall(tray), path = tilePath(tray), st = {};
  let t = 0, done = false, falls = 0;
  while (t < L.time && !done) {
    const s = autopilot(path, b, st);
    const ev = step(tray, b, tiltFromStick(s.sx, s.sy, 0), DT);
    if (ev.fell) { falls++; Object.assign(b, newBall(tray)); st.i = 0; }
    done = ev.goal; t += DT;
  }
  ok(path.length > 0 && done && falls === 0, `${L.name}: finished in ${t.toFixed(1)} s of ${L.time} s, ${falls} falls, ${path.length} tiles`);
}
process.exit(fails ? 1 : 0);
