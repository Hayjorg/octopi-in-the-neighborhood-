// Phone held flat like a tray, screen up. Reads absolute tilt from the orientation sensor and
// turns it into a stick: x = right, y = forward (far edge down), each -1..1.
// Recenter saves the current pose as flat. Sensitivity = degrees of phone tilt for a full tray tilt.
export function tiltReader() {
  let beta = 0, gamma = 0, got = false, base = { r: 0, f: 0 }, needCenter = true;
  const o = { sens: 25, dead: 2, flipX: false, flipY: false, live: false };
  function raw() {
    const a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) % 360;
    const ang = (a + 360) % 360;
    if (ang === 90) return { r: beta, f: gamma };
    if (ang === 180) return { r: -gamma, f: beta };
    if (ang === 270) return { r: -beta, f: -gamma };
    return { r: gamma, f: -beta };
  }
  function onOri(e) {
    if (e.beta == null || e.gamma == null) return;
    beta = e.beta; gamma = e.gamma; got = true; o.live = true;
    if (needCenter) { base = raw(); needCenter = false; }
  }
  const shape = (deg) => {
    const m = Math.abs(deg) - o.dead;
    if (m <= 0) return 0;
    let v = Math.min(1, m / Math.max(5, o.sens - o.dead));
    v = v * (0.55 + 0.45 * v);
    return Math.sign(deg) * v;
  };
  o.start = async () => {
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === 'function') { if (await D.requestPermission() !== 'granted') return false; }
    } catch (e) { return false; }
    window.addEventListener('deviceorientation', onOri);
    // turning the phone between upright and sideways swaps the axes, so take the new pose as flat
    const reflat = () => { needCenter = true; };
    try { screen.orientation && screen.orientation.addEventListener('change', reflat); } catch (e) {}
    window.addEventListener('orientationchange', reflat);
    await new Promise(r => setTimeout(r, 900));
    return got;
  };
  o.recenter = () => { if (got) base = raw(); else needCenter = true; };
  o.read = () => {
    if (!got) return { x: 0, y: 0 };
    const p = raw();
    let dr = p.r - base.r, df = p.f - base.f;
    if (dr > 180) dr -= 360; if (dr < -180) dr += 360;
    return { x: shape(dr) * (o.flipX ? -1 : 1), y: shape(df) * (o.flipY ? -1 : 1) };
  };
  return o;
}
