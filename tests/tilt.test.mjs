// Run: node tests/tilt.test.mjs  (fake orientation events, phone held flat in landscape)
const handlers = [];
globalThis.window = { addEventListener: (t, f) => { if (t === 'deviceorientation') handlers.push(f); }, DeviceOrientationEvent: function () {} };
globalThis.screen = { orientation: { angle: 90 } };
const { tiltReader } = await import('../js/tilt.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const t = tiltReader();
const p = t.start(); handlers.forEach(h => h({ beta: 3, gamma: -4 })); await p; // resting pose, not quite flat
ok(t.live, 'reads orientation');
let r = t.read(); ok(r.x === 0 && r.y === 0, 'resting pose is flat after the automatic recenter');
handlers.forEach(h => h({ beta: 3 + 30, gamma: -4 })); r = t.read();
ok(r.x === 1 && r.y === 0, 'landscape: right side down gives full right');
handlers.forEach(h => h({ beta: 3, gamma: -4 + 13.5 })); r = t.read();
ok(r.y > 0.3 && r.y < 0.8 && r.x === 0, 'landscape: far side down gives partial forward ' + r.y.toFixed(2));
handlers.forEach(h => h({ beta: 4, gamma: -3 })); r = t.read();
ok(r.x === 0 && r.y === 0, 'small wobble stays inside the dead zone');
handlers.forEach(h => h({ beta: 3 + 12, gamma: -4 + 3 })); r = t.read();
ok(Math.abs(r.y / r.x - 3 / 12) < 1e-9, 'the stick points exactly the way the phone leans');
globalThis.screen.orientation.angle = 0; t.recenter(); handlers.forEach(h => h({ beta: -20, gamma: 0 })); r = t.read();
ok(r.y > 0.5, 'portrait: top edge down gives forward');
// the screen flips upside down by itself mid-tilt: steering must not reverse
globalThis.screen.orientation.angle = 90; t.recenter(); handlers.forEach(h => h({ beta: 25, gamma: 0 })); const before = t.read();
globalThis.screen.orientation.angle = 270; const after = t.read();
ok(before.x > 0.5 && after.x === before.x && after.y === before.y, 'screen flipping by itself does not flip the steering');
t.recenter(); handlers.forEach(h => h({ beta: 25, gamma: 0 })); ok(t.read().x === 0, 'Recenter takes the new pose as flat');
handlers.forEach(h => h({ beta: 25 - 20, gamma: 0 })); ok(t.read().x > 0.5, 'after Recenter in the flipped screen, right side down still steers right');
// Upright hold: the phone's top edge is forward even while the screen shows sideways
t.setHold('upright'); handlers.forEach(h => h({ beta: 0, gamma: 0 })); t.recenter(); handlers.forEach(h => h({ beta: -20, gamma: 0 }));
ok(t.read().y > 0.5, 'Upright hold: top edge down gives forward even on a sideways screen');
process.exit(fails ? 1 : 0);
