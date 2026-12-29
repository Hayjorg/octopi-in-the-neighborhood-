// Bot balance in Node: a stand-in "player" (a steady bot on seat 1) plays pearl grab and sumo against the neighbors.
import * as THREE from '../vendor/three.module.min.js';
const { makeRace, grabBot, sumoBot, shellBot, sumoRows, GRAB_ROWS, GRAB_TIME, SHELL_ROWS, SHELL_TIME } = await import('../js/race.js');
const { buildTray } = await import('../js/physics.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const race = makeRace({ inner: new THREE.Group() });
function play(how, skill, skillOfPlayer) {
  const tray = how === 'grab' ? buildTray({ name: 'g', time: GRAB_TIME, rows: GRAB_ROWS }) : buildTray({ name: 's', time: 180, rows: sumoRows(5) });
  tray.checkpointAt = null; if (how === 'sumo') tray.sumoR = 5;
  race.start(tray, [0], how, skill);
  const me = race.players[0];
  const stick = () => { const a = how === 'grab' ? grabBot(me, tray, race.players) : sumoBot(me, race.players, tray); return { x: a.x * skillOfPlayer, y: a.y * skillOfPlayer }; };
  let f = 0; while (!race.over && f++ < 60 * 200) race.update(1 / 60, true, stick);
  race.crown(); return race.results();
}
for (const skill of ['easy', 'normal', 'tricky']) {
  let wins = 0, share = 0, sumoWins = 0, sumoT = 0; const N = 12;
  for (let k = 0; k < N; k++) {
    const r = play('grab', skill, 0.8); const tot = r.reduce((a, p) => a + p.pearls, 0) || 1;
    if (r[0].i === 0) wins++; share += Math.max(...r.map(p => p.pearls)) / tot;
    if (play('sumo', skill, 0.8)[0].i === 0) sumoWins++; sumoT = Math.max(sumoT, race.time);
  }
  ok(sumoT <= 121, `${skill} sumo rounds end within 2 minutes (longest ${sumoT.toFixed(0)} s)`);
  console.log(`${skill}: player wins grab ${wins}/${N}, sumo ${sumoWins}/${N}, top share ${(share / N * 100).toFixed(0)}%`);
  if (skill === 'easy') { ok(wins >= N / 3, 'on Easy a steady player wins pearl grab often'); ok(sumoWins >= 2, 'on Easy a steady player can win sumo'); }
  if (skill === 'normal') ok(wins >= 1 && wins <= N - 1 && share / N < 0.5, 'on Normal pearl grab is a contest, nobody hogs every pearl');
}
// golden shell: a steady stand-in player should win some rounds, and the shell should change hands
let shellWins = 0, changes = 0;
for (let k = 0; k < 10; k++) {
  const tray = buildTray({ name: 'sh', time: SHELL_TIME, rows: SHELL_ROWS }); tray.checkpointAt = null;
  race.start(tray, [0], 'shell', 'normal'); const me = race.players[0];
  const stick = () => { const a = shellBot(me, race.players, race.shell, tray); return { x: a.x * 0.8, y: a.y * 0.8 }; };
  let f = 0; while (!race.over && f++ < 60 * 70) { const ev = race.update(1 / 60, true, stick); changes += ev.filter(e => e.k === 'shellSteal').length; }
  race.crown(); if (race.results()[0].i === 0) shellWins++;
}
console.log(`golden shell: player wins ${shellWins}/10, ${changes} steals in 10 rounds`);
ok(shellWins >= 1 && shellWins <= 9 && changes >= 10, 'golden shell is a contest and the shell keeps changing hands');
process.exit(fails ? 1 : 0);
