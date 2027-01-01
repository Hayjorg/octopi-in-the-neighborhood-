// Octopi in the Neighborhood physics: one ball on a tray built from square tiles. No engine needed for flat trays.
// Everything here is in the tray's own frame (floor top at y = 0). Tilting the tray tilts gravity.
// Pure functions and plain objects, so tests run in Node with no browser.

export const T = 2;            // tile size
export const R = 0.5;          // ball radius
export const MAX_TILT = 18 * Math.PI / 180;
const G = 9.8, FLOOR_BOTTOM = -0.6, WALL_TOP = 1.2, POST_R = 0.45, POST_TOP = 1.0;
const MAX_SPEED = 14, FALL_Y = -8;
// Ball feel. Raise GRIP for tighter turns and braking, raise SETTLE to stop sooner on a flat tray.
const TILT_RATE = 18;         // how fast the tray chases the stick, per second (about 55 ms behind)
const ROLL_DRAG = 0.55;       // slows the ball in every direction; this sets the top speed
const GRIP = 1.6;             // extra slowing, at full tilt, of any motion that isn't downhill
const SETTLE = 0.9;           // steady slowing on a flat tray, so the ball comes to a real stop
const SETTLE_TILT = 3 * Math.PI / 180; // SETTLE fades to nothing by this tilt
const FLAT = 0.001;           // radians; below this the tray counts as flat

export function buildTray(level) {
  const rows = level.rows, H = rows.length, W = Math.max(...rows.map(r => r.length));
  const grid = [], pearls = [], checkpoints = [], posts = [];
  let start = null, goal = null;
  for (let r = 0; r < H; r++) {
    grid.push([]);
    for (let c = 0; c < W; c++) {
      const ch = rows[r][c] || ' ';
      const kind = ch === ' ' ? 0 : ch === 'W' ? 2 : 1; // 0 open water, 1 floor, 2 wall
      grid[r].push(kind);
      const x = c * T, z = r * T;
      if (ch === 'S') start = { x, y: R, z };
      if (ch === 'G') goal = { x, z };
      if (ch === 'o') pearls.push({ x, z, got: false });
      if (ch === 'C') checkpoints.push({ x, z, r });
      if (ch === 'B') posts.push({ x, z });
    }
  }
  return { name: level.name, time: level.time, rows, W, H, grid, pearls, checkpoints, posts, start, goal };
}

export function newBall(tray) {
  const s = tray.checkpointAt || tray.start;
  return { p: { x: s.x, y: R, z: s.z }, v: { x: 0, y: 0, z: 0 }, grounded: false, hit: 0 };
}

// Turn a stick (-1..1 right, -1..1 forward) and a camera heading into a tilt vector in the tray frame.
// Forward on the stick means "the far side, as the camera sees it, goes down".
export function tiltFromStick(sx, sy, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let tx = sx * rx + sy * fx, tz = sx * rz + sy * fz;
  const m = Math.hypot(tx, tz);
  if (m > 1) { tx /= m; tz /= m; }
  return { x: tx * MAX_TILT, z: tz * MAX_TILT }; // each part in radians
}

// Move the tray's tilt toward the target. Run once per physics step, so it feels the same at any frame rate.
export function easeTilt(cur, target, dt) {
  const e = 1 - Math.exp(-TILT_RATE * dt);
  cur.x += (target.x - cur.x) * e; cur.z += (target.z - cur.z) * e;
}

// Rolling resistance on the floor. Downhill motion only gets ROLL_DRAG, so even a tiny tilt starts the ball.
// No grip or settling on slick spots: ice ('i' tiles, where pads.js also cancels ROLL_DRAG) and whirlpools.
function rollResist(v, tilt, dt, slick) {
  const k = 1 - ROLL_DRAG * dt, a = Math.hypot(tilt.x, tilt.z);
  v.x *= k; v.z *= k;
  if (slick) return;
  let dx = 0, dz = 0; // downhill part of the velocity; none on a flat tray
  if (a > FLAT) {
    const ux = tilt.x / a, uz = tilt.z / a, down = Math.max(0, v.x * ux + v.z * uz);
    dx = down * ux; dz = down * uz;
  }
  const ox = v.x - dx, oz = v.z - dz, off = Math.hypot(ox, oz);
  if (off < 1e-9) return;
  const slow = SETTLE * Math.max(0, 1 - a / SETTLE_TILT) * dt;
  const keep = Math.max(0, off * (1 - GRIP * Math.min(1, a / MAX_TILT) * dt) - slow) / off;
  v.x = dx + ox * keep; v.z = dz + oz * keep;
}

export function gravity(tilt) {
  const a = Math.hypot(tilt.x, tilt.z);
  if (a < 1e-6) return { x: 0, y: -G, z: 0 };
  const s = Math.sin(a) * G / a;
  return { x: tilt.x * s, y: -Math.cos(a) * G, z: tilt.z * s };
}

function solidAt(tray, r, c) {
  if (r < 0 || c < 0 || r >= tray.H || c >= tray.W) return 0;
  return tray.grid[r][c];
}

// Push the ball out of one box; returns the push normal's y, or null if no contact.
function hitBox(b, x0, y0, z0, x1, y1, z1, bounce, out) {
  const p = b.p;
  const cx = Math.max(x0, Math.min(p.x, x1)), cy = Math.max(y0, Math.min(p.y, y1)), cz = Math.max(z0, Math.min(p.z, z1));
  let dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
  let d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= R * R) return null;
  let d = Math.sqrt(d2);
  if (d < 1e-6) { dx = 0; dy = 1; dz = 0; d = 0; } else { dx /= d; dy /= d; dz /= d; }
  const push = R - d;
  p.x += dx * push; p.y += dy * push; p.z += dz * push;
  const vn = b.v.x * dx + b.v.y * dy + b.v.z * dz;
  if (vn < 0) {
    const e = dy > 0.6 && -vn < 2.5 ? 0 : bounce;
    b.v.x -= (1 + e) * vn * dx; b.v.y -= (1 + e) * vn * dy; b.v.z -= (1 + e) * vn * dz;
    out.impact = Math.max(out.impact, -vn);
  }
  return dy;
}

// Advance one fixed step. Returns events: { impact, post, pearl, checkpoint, goal, fell }.
export function step(tray, b, tilt, dt) {
  const ev = { impact: 0, post: 0, pearl: null, checkpoint: null, goal: false, fell: false };
  const g = gravity(tilt);
  b.v.x += g.x * dt; b.v.y += g.y * dt; b.v.z += g.z * dt;
  const sp = Math.hypot(b.v.x, b.v.z);
  if (sp > MAX_SPEED) { b.v.x *= MAX_SPEED / sp; b.v.z *= MAX_SPEED / sp; }
  b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;

  b.grounded = false;
  const c0 = Math.floor((b.p.x + T / 2) / T), r0 = Math.floor((b.p.z + T / 2) / T);
  for (let pass = 0; pass < 2; pass++) {
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
      const k = solidAt(tray, r, c);
      if (!k) continue;
      const x0 = c * T - T / 2, z0 = r * T - T / 2;
      const ny = hitBox(b, x0, FLOOR_BOTTOM, z0, x0 + T, k === 2 ? WALL_TOP : 0, z0 + T, k === 2 ? 0.3 : 0.1, ev);
      if (ny !== null && ny > 0.6) b.grounded = true;
    }
  }
  // bumper posts: springy, they kick the ball away
  for (const q of tray.posts) {
    if (b.p.y > POST_TOP + R) continue;
    const dx = b.p.x - q.x, dz = b.p.z - q.z, d = Math.hypot(dx, dz), min = R + POST_R;
    if (d >= min || d < 1e-6) continue;
    const nx = dx / d, nz = dz / d;
    b.p.x = q.x + nx * min; b.p.z = q.z + nz * min;
    const vn = b.v.x * nx + b.v.z * nz;
    const kick = Math.max(3, -vn * 1.3);
    b.v.x += (kick - vn) * nx; b.v.z += (kick - vn) * nz;
    ev.post = Math.max(ev.post, kick);
  }
  // rolling resistance on the floor, a little air drag otherwise
  if (b.grounded) rollResist(b.v, tilt, dt, (tray.rows[r0] || '')[c0] === 'i' || b.inWhirl);
  else { b.v.x *= 1 - 0.05 * dt; b.v.z *= 1 - 0.05 * dt; }

  if (b.p.y > -0.5) {
    for (const pe of tray.pearls) if (!pe.got && Math.hypot(b.p.x - pe.x, b.p.z - pe.z) < 0.9) { pe.got = true; ev.pearl = pe; }
    for (const cp of tray.checkpoints) if (tray.checkpointAt !== cp && Math.hypot(b.p.x - cp.x, b.p.z - cp.z) < 1.1) { tray.checkpointAt = cp; ev.checkpoint = cp; }
    if (tray.goal && Math.hypot(b.p.x - tray.goal.x, b.p.z - tray.goal.z) < 0.85) ev.goal = true;
  }
  if (b.p.y < FALL_Y) ev.fell = true;
  b.hit = Math.max(b.hit * (1 - 6 * dt), ev.impact, ev.post);
  return ev;
}

// Shortest tile path from start to goal (used by tests and the demo bot).
export function tilePath(tray) {
  const key = (r, c) => r * 1000 + c, sr = Math.round(tray.start.z / T), sc = Math.round(tray.start.x / T);
  const gr = Math.round(tray.goal.z / T), gc = Math.round(tray.goal.x / T);
  const prev = new Map([[key(sr, sc), null]]), q = [[sr, sc]];
  while (q.length) {
    const [r, c] = q.shift();
    if (r === gr && c === gc) break;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (solidAt(tray, nr, nc) !== 1 || prev.has(key(nr, nc))) continue;
      prev.set(key(nr, nc), [r, c]); q.push([nr, nc]);
    }
  }
  const out = []; let cur = [gr, gc];
  if (!prev.has(key(gr, gc))) return out;
  while (cur) { out.unshift({ x: cur[1] * T, z: cur[0] * T }); cur = prev.get(key(cur[0], cur[1])); }
  return out;
}

// A careful autopilot: steers toward the next tile centre at a walking pace. Returns a stick (yaw 0).
export function autopilot(path, b, state) {
  let i = state.i || 0;
  while (i < path.length - 1 && Math.hypot(b.p.x - path[i].x, b.p.z - path[i].z) < 0.6) i++;
  state.i = i;
  const t = path[i], dx = t.x - b.p.x, dz = t.z - b.p.z, d = Math.hypot(dx, dz) || 1;
  const want = Math.min(3, d * 1.5);
  const vx = dx / d * want - b.v.x, vz = dz / d * want - b.v.z;
  const k = 0.35;
  // yaw 0: stick right = +x, stick forward = -z
  return { sx: Math.max(-1, Math.min(1, vx * k)), sy: Math.max(-1, Math.min(1, -vz * k)) };
}
