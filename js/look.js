// The game's one look: a small fixed palette and soft toon shading (three light steps).
// Every new model, hat, tray or neighbor should take its colors from PALETTE and its material from mat().
import * as THREE from '../vendor/three.module.min.js';

export const PALETTE = {
  sea: 0x0c6b86, deep: 0x063b4c, seabed: 0x2a8f8f,
  coral: 0xff7a6b, coralDark: 0xd9574b, blush: 0xff9fb0,
  sand: 0xead7a8, sandDark: 0xd9bf86, plank: 0xc08a5b, plankDark: 0xa8744a, wreck: 0x86654a,
  shell: 0xffc8dd, pearl: 0xfdf6ff, gold: 0xffd166,
  kelp: 0x3d9a5b, kelpDark: 0x2d6a3e, mailbox: 0x3a86ff, flag: 0xff595e,
  ink: 0x2b1f4a, navy: 0x1b1530, white: 0xffffff,
  // neighbors
  grape: 0x9b5de5, sky: 0x00bbf9, bubblegum: 0xf15bb5, lemon: 0xfee440, mint: 0x00f5d4, tangerine: 0xff9f1c,
};

let steps = null;
function gradient() { // 3 soft light steps; built once
  if (steps) return steps;
  const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  steps = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
  return steps;
}
// the ball's glass: pale blue and nearly clear in the middle, with a strong blue rim so it stands out on any floor
export function glassMat() {
  const m = new THREE.MeshPhongMaterial({ color: 0xcfefff, transparent: true, opacity: 0.16, shininess: 140, specular: 0xffffff, depthWrite: false });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.10, 0.42, 0.55), rim * 0.85);
      gl_FragColor.a = mix(gl_FragColor.a, 0.85, rim);`);
  };
  return m;
}
// mat({ color, map, emissive, transparent, opacity, side }) -> toon material; PBR-only keys are ignored
export function mat(o = {}) {
  const { roughness, metalness, ...rest } = o;
  return new THREE.MeshToonMaterial(Object.assign({ gradientMap: gradient() }, rest));
}
