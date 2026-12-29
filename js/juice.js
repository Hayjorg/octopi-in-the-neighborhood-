// Juice: sparkles, splashes, dust, confetti and camera shake. Small pooled meshes, no textures.
import * as THREE from '../vendor/three.module.min.js';
import { PALETTE } from './look.js?v=1798518973';

const N = 120;
export function makeJuice(parent) {
  const geo = new THREE.SphereGeometry(1, 6, 4);
  const pool = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
    m.visible = false; parent.add(m);
    pool.push({ m, v: new THREE.Vector3(), life: 0, max: 1, size: 0.1, grav: 0 });
  }
  let next = 0, shakeAmp = 0;
  const off = new THREE.Vector3();
  function emit(x, y, z, color, n, speed, up, size, life, grav) {
    for (let k = 0; k < n; k++) {
      const p = pool[next]; next = (next + 1) % N;
      p.m.position.set(x, y, z); p.m.material.color.setHex(Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color);
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      p.v.set(Math.cos(a) * s, up * (0.5 + Math.random() * 0.8), Math.sin(a) * s);
      p.life = p.max = life * (0.7 + Math.random() * 0.6); p.size = size * (0.6 + Math.random() * 0.8); p.grav = grav;
      p.m.visible = true;
    }
  }
  return {
    sparkle(x, y, z) { emit(x, y + 0.3, z, [PALETTE.pearl, PALETTE.gold, 0xffffff], 14, 2.2, 3, 0.07, 0.6, 6); },
    dust(x, y, z, v = 4) { emit(x, y - 0.4, z, [PALETTE.sand, PALETTE.sandDark], Math.min(12, 4 + v), 1.6, 1.2, 0.09, 0.5, 3); },
    pop(x, y, z, color) { emit(x, y, z, [color, 0xffffff], 10, 3, 2, 0.08, 0.45, 5); },
    splash(x, y, z) { emit(x, y, z, [0xbdf3ff, 0xe6fbff, PALETTE.sky], 24, 3.2, 5, 0.1, 0.9, 9); },
    confetti(x, y, z) { emit(x, y + 1.5, z, [PALETTE.coral, PALETTE.gold, PALETTE.mint, PALETTE.grape, PALETTE.mailbox, PALETTE.lemon], 70, 4.5, 6, 0.09, 2.2, 5); },
    shake(a) { shakeAmp = Math.min(0.45, Math.max(shakeAmp, a)); },
    update(dt) {
      for (const p of pool) {
        if (!p.m.visible) continue;
        p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; }
        p.v.y -= p.grav * dt; p.v.multiplyScalar(1 - dt * 1.2);
        p.m.position.addScaledVector(p.v, dt);
        const k = p.life / p.max; p.m.scale.setScalar(p.size * (0.4 + 0.6 * k)); p.m.material.opacity = Math.min(1, k * 1.6);
      }
      shakeAmp = Math.max(0, shakeAmp - dt * 1.6);
      if (shakeAmp > 0.001) off.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2).multiplyScalar(shakeAmp * 0.5); else off.set(0, 0, 0);
      return off; // add to the camera after it aims
    },
  };
}
