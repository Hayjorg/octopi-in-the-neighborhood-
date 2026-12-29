// Quirky extras: hats, the ink "blub", and neighbors who chat and cheer. All made in code.
import * as THREE from '../vendor/three.module.min.js';
import { mat, PALETTE } from './look.js?v=1798519082';

const std = (color, extra = {}) => mat(Object.assign({ color, roughness: 0.6 }, extra));

export const HATS = [
  { name: 'No hat', make: () => null },
  { name: 'Party cone', make: () => { const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 16), std(0x3a86ff)); c.position.y = 0.09; c.rotation.z = -0.15; g.add(c);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), std(0xffd166)); pom.position.set(0.016, 0.195, 0); g.add(pom);
    for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.TorusGeometry(0.055 - i * 0.016, 0.006, 6, 20), std(0xff595e)); d.rotation.x = Math.PI / 2; d.position.y = 0.03 + i * 0.05; g.add(d); }
    return g; } },
  { name: 'Tiny top hat', make: () => { const g = new THREE.Group();
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24), std(0x222033)); g.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.12, 24), std(0x222033)); top.position.y = 0.065; g.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.022, 24), std(0xff7a6b)); band.position.y = 0.02; g.add(band);
    g.rotation.z = 0.18; return g; } },
  { name: 'Sea flower', make: () => { const g = new THREE.Group();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), std(0xffc8dd)); p.scale.set(1, 0.4, 0.6); p.position.set(Math.cos(a) * 0.05, 0.02, Math.sin(a) * 0.05); p.rotation.y = -a; g.add(p); }
    const mid = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), std(0xffd166)); mid.position.y = 0.03; g.add(mid);
    g.position.x = 0.07; g.rotation.z = -0.4; return g; } },
  { name: 'Snorkel', make: () => { const g = new THREE.Group();
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 30), std(0x00bbf9)); strap.rotation.x = Math.PI / 2; strap.position.y = -0.2; strap.scale.set(1, 1, 1); g.add(strap);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 10), std(0xfee440)); tube.position.set(0.16, -0.06, 0); g.add(tube);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), std(0xff595e)); tip.position.set(0.16, 0.05, 0); g.add(tip);
    return g; } },
  { name: 'Leaf umbrella', make: () => { const g = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), std(0x3d9a5b, { side: THREE.DoubleSide })); leaf.scale.y = 0.45; leaf.position.y = 0.12; g.add(leaf);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), std(0x2d6a3e)); stem.position.y = 0.06; g.add(stem);
    return g; } },
  { name: 'Chef hat', make: () => { const g = new THREE.Group();
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.08, 20), std(0xffffff)); band.position.y = 0.04; g.add(band);
    for (let i = 0; i < 4; i++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), std(0xffffff)); const a = i * Math.PI / 2; puff.position.set(Math.cos(a) * 0.04, 0.13, Math.sin(a) * 0.04); g.add(puff); }
    return g; } },
  { name: 'Propeller cap', make: () => { const g = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xff595e)); g.add(cap);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 24), std(0xfee440)); stripe.rotation.x = Math.PI / 2; stripe.position.y = 0.01; g.add(stripe);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 6), std(0x222033)); stem.position.y = 0.12; g.add(stem);
    const prop = new THREE.Group(); prop.position.y = 0.15; prop.name = 'prop'; g.add(prop);
    for (const c of [0x3a86ff, 0x2ec4b6]) { const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.035), std(c)); blade.rotation.y = c === 0x3a86ff ? 0 : Math.PI / 2; prop.add(blade); }
    return g; } },
  { name: 'Shell crown', make: () => { const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.05, 20, 1, true), std(0xffd166, { side: THREE.DoubleSide, metalness: 0.4 })); ring.position.y = 0.03; g.add(ring);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 8), std(0xffd166, { metalness: 0.4 })); tip.position.set(Math.cos(a) * 0.085, 0.085, Math.sin(a) * 0.085); g.add(tip); }
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), std(0xfdf6ff, { roughness: 0.15 })); pearl.position.set(0, 0.05, -0.09); g.add(pearl);
    return g; } },
];
// prices in pearls; the first two hats are free
export const HAT_PRICE = [0, 0, 10, 15, 20, 25, 30, 40, 60];

const QUIPS = {
  clear: ['Welcome home!', 'Nice rolling, neighbor!', 'Eight thumbs up!', 'The porch light is on for you!'],
  fall: ['Oof, wet tentacles.', 'Happens to all of us.', 'Shake it off!', 'Mind the edge, dear!'],
  pearl: ['Ooh, shiny!', 'Pearl collector!'],
  blub: ['Bless you!', 'Was that ink?', 'Excuse YOU.', 'Fancy cloud!'],
  hat: ['Love the hat!', 'Very dapper.', 'Where can I get one?'],
  idle: ['Lovely day for a roll.', 'Did you get my letter?', 'Mind the mailbox.', 'Waves are calm today.'],
};
const pick = a => a[(Math.random() * a.length) | 0];
// six neighbors, each with a name, a way of talking and a habit (made up for this game)
export const PERSONAS = [
  { name: 'Barnaby', style: 'grump', lines: { idle: ['Mind my kelp beds.', 'In my day balls were square.', 'Hmph. Rolling again.'], fall: ['Told you so.', 'Splash. Predictable.'], clear: ['Fine. Well done.'], blub: ['Not on my porch!'] } },
  { name: 'Pip', style: 'jumpy', lines: { idle: ['Race you later!', 'Ten laps before lunch!', 'Go go go!'], clear: ['WOOO!', 'Personal best!'], pearl: ['Grab it!'], fall: ['Get back up!'] } },
  { name: 'Coral Mae', style: 'gossip', lines: { idle: ['Did you hear about the clam?', 'Barnaby talks to his kelp.', 'Pip ate four muffins today.'], hat: ['Ooh, I must tell everyone.'], fall: ['Oh my, the whole street saw that.'] } },
  { name: 'Sunny', style: 'sleepy', lines: { idle: ['Zzz...', 'Mmm... five more minutes.', 'Zzz... pearls...'], clear: ['Huh? Oh! Hooray!'] } },
  { name: 'Fizz', style: 'spinny', lines: { idle: ['What if the ball had wheels?', 'Eureka! Wait, no.', 'Physics is just tilting.'], blub: ['Fascinating ink density!'], pearl: ['A perfect sphere!'] } },
  { name: 'Toffee', style: 'baker', lines: { idle: ['Fresh kelp muffins!', 'Who wants a sand tart?', 'Oven is warm, come by!'], clear: ['Muffins for the winner!'], fall: ['Have a muffin, dear.'] } },
];

function bubbleSprite() {
  let cv = null, ctx = null;
  try { cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; ctx = cv.getContext('2d'); } catch (e) {}
  const tex = ctx ? new THREE.CanvasTexture(cv) : null;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
  const sp = new THREE.Sprite(mat); sp.scale.set(5.6, 1.75, 1); sp.visible = false; sp.renderOrder = 10;
  sp.userData.say = (text, name, color) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 160);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = '#063b4c'; ctx.lineWidth = 6;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(8, 8, 496, 110, 40); else ctx.rect(8, 8, 496, 110); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(230, 116); ctx.lineTo(256, 152); ctx.lineTo(282, 116); ctx.fill();
    ctx.fillStyle = '#063b4c'; ctx.font = 'bold 46px "Baloo 2", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (name) { ctx.font = 'bold 26px "Baloo 2", system-ui, sans-serif'; ctx.fillStyle = color || '#063b4c'; ctx.fillText(name, 256, 30, 470); ctx.fillStyle = '#063b4c'; ctx.font = 'bold 40px "Baloo 2", system-ui, sans-serif'; ctx.fillText(text, 256, 78, 470); }
    else ctx.fillText(text, 256, 64, 470);
    tex.needsUpdate = true;
  };
  return sp;
}

export function makeQuirks({ squidge, inner, neighbors, sfx, flash }) {
  let hatIdx = 0, hat = null;
  try { hatIdx = Math.max(0, Math.min(HATS.length - 1, +localStorage.getItem('octopi.hat') || 0)); } catch (e) {}
  function wear(i) {
    if (hat) squidge.hatSpot.remove(hat);
    hatIdx = (i + HATS.length) % HATS.length; hat = HATS[hatIdx].make(); if (hat) squidge.hatSpot.add(hat);
    try { localStorage.setItem('octopi.hat', String(hatIdx)); } catch (e) {}
  }
  let owned = [0, 1];
  try { const o = JSON.parse(localStorage.getItem('octopi.hatsOwned') || 'null'); if (Array.isArray(o)) owned = [...new Set([0, 1, ...o.filter(n => Number.isInteger(n) && n < HATS.length)])]; } catch (e) {}
  if (!owned.includes(hatIdx)) hatIdx = 0;
  const saveOwned = () => { try { localStorage.setItem('octopi.hatsOwned', JSON.stringify(owned)); } catch (e) {} };
  wear(hatIdx);
  // neighbors get their own hats and speech bubbles
  neighbors.forEach((n, i) => {
    const h = HATS[1 + (i % (HATS.length - 1))].make(); if (h) n.nb.hatSpot.add(h);
    n.bubble = bubbleSprite(); n.bubble.position.set(0, 0.95, 0); n.nb.group.add(n.bubble);
    n.bubble.scale.set(1.4, 0.44, 1); // neighbor group is scaled 4x
    n.home = n.nb.group.position.y; n.jump = 0; n.talkT = 0; n.spin = 0; n.persona = PERSONAS[i % PERSONAS.length];
  });
  // ink cloud: dark puffs that swell and fade around the ball
  const inkMat = mat({ color: 0x2b1f4a, transparent: true, opacity: 0, roughness: 1, depthWrite: false });
  const puffs = [];
  const ink = new THREE.Group(); inner.add(ink);
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), inkMat.clone()); m.visible = false; ink.add(m); puffs.push({ m, v: new THREE.Vector3() }); }
  let inkT = 0, coolT = 0, idleT = 8;

  // a neighbor says something in their own way; sleepy Sunny only wakes up for big moments
  function lineFor(n, kind) {
    const own = n.persona && n.persona.lines[kind];
    return own && Math.random() < 0.7 ? pick(own) : pick(QUIPS[kind]);
  }
  function say(kind, count = 1) {
    if (!neighbors.length) return;
    const free = neighbors.filter(n => n.talkT <= 0 && !(n.persona && n.persona.style === 'sleepy' && kind !== 'clear' && kind !== 'idle'));
    for (let k = 0; k < count && free.length; k++) {
      const n = free.splice((Math.random() * free.length) | 0, 1)[0];
      n.bubble.userData.say(lineFor(n, kind), n.persona && n.persona.name, n.colorHex); n.bubble.visible = true; n.talkT = 2.8;
      const st = n.persona && n.persona.style;
      if (st === 'jumpy') n.jump = 1.2; else if (st === 'spinny') n.spin = 1; else if (st === 'grump') n.nb.splat(0.6);
    }
    if (sfx.chatter) sfx.chatter();
  }
  return {
    get hatName() { return HATS[hatIdx].name; },
    personas: () => neighbors.map(n => n.persona && n.persona.name),
    nextHat() { // cycles through the hats you own
      const mine = owned.slice().sort((a, b) => a - b), k = mine.indexOf(hatIdx);
      wear(mine[(k + 1) % mine.length]); flash(HATS[hatIdx].name); sfx.pearl(); if (hatIdx) say('hat');
    },
    get hatIdx() { return hatIdx; },
    owns: i => owned.includes(i),
    // buy a hat with pearls from the bank; returns the bank left, or -1 if you can't afford it
    buy(i, bank) { if (owned.includes(i) || bank < HAT_PRICE[i]) return -1; owned.push(i); saveOwned(); wear(i); say('hat'); return bank - HAT_PRICE[i]; },
    wearHat(i) { if (owned.includes(i)) { wear(i); if (i) say('hat'); } },
    blub(ballPos) {
      if (coolT > 0) return false;
      coolT = 1.2; inkT = 1.6; squidge.splat(0.8);
      ink.position.copy(ballPos);
      for (const p of puffs) { p.m.visible = true; p.m.position.set(0, 0, 0); p.m.scale.setScalar(0.3); p.v.set(Math.random() - 0.5, Math.random() * 0.6 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(1.2 + Math.random()); }
      sfx.blub(); say('blub');
      return true;
    },
    event(kind) {
      if (kind === 'clear') { say('clear', 3); neighbors.forEach((n, i) => { n.jump = 2 + i * 0.1; }); }
      else if (QUIPS[kind]) say(kind);
      idleT = 10;
    },
    update(dt, t, playing) {
      if (hat) { const pr = hat.getObjectByName('prop'); if (pr) pr.rotation.y += dt * 14; } // propeller spins
      coolT = Math.max(0, coolT - dt);
      if (inkT > 0) {
        inkT -= dt; const k = Math.max(0, inkT / 1.6);
        for (const p of puffs) { p.m.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 1.8); p.m.scale.setScalar(0.3 + (1 - k) * 1.1); p.m.material.opacity = 0.75 * k; if (k <= 0) p.m.visible = false; }
      }
      if (playing) { idleT -= dt; if (idleT <= 0) { say('idle'); idleT = 12 + Math.random() * 8; } }
      for (const n of neighbors) {
        if (n.talkT > 0) { n.talkT -= dt; if (n.talkT <= 0) n.bubble.visible = false; }
        if (n.spin > 0) { if (n.baseRY === undefined) n.baseRY = n.nb.group.rotation.y; n.spin = Math.max(0, n.spin - dt); n.nb.group.rotation.y = n.baseRY + (1 - n.spin) * Math.PI * 2; } // one happy twirl
        if (n.persona && n.persona.style === 'sleepy' && n.talkT <= 0) n.nb.group.position.y = n.home - 0.15 + Math.sin(t * 0.8) * 0.1; // slow snoozy breathing
        if (n.jump > 0) { n.jump -= dt; n.nb.group.position.y = n.home + Math.abs(Math.sin(n.jump * 7)) * 1.5; if (n.jump <= 0) n.nb.group.position.y = n.home; }
      }
    },
  };
}
