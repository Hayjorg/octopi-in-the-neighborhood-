// Run: node tests/tilt.test.mjs  (fake orientation events, phone held flat in landscape)
const handlers = [];
globalThis.window = { addEventListener: (t, f) => handlers.push(f), DeviceOrientationEvent: function () {} };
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
process.exit(fails ? 1 : 0);
