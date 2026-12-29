// Phone controller test in Node: joins with a code, walks the first-time tips, sends Pause.
// Run: JSDOM_FROM=<file next to node_modules with jsdom> node tests/phone.test.mjs
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(process.env.JSDOM_FROM || import.meta.url);
const { JSDOM } = require('jsdom');
const src = fs.readFileSync(new URL('../phone.html', import.meta.url), 'utf8');
const mod = src.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replaceAll("'./js/", `'${new URL('../js/', import.meta.url).href}`);
const html = src.replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://hayjorg.github.io/test/phone.html#ABCD', pretendToBeVisual: true });
const w = dom.window, sent = [];
let sock = null;
w.WebSocket = class { constructor() { sock = this; this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 0); } send(s) { if (s !== 'ping') sent.push(JSON.parse(s).m); } close() {} };
for (const k of ['window', 'document', 'navigator', 'localStorage', 'location', 'screen', 'WebSocket', 'getComputedStyle']) {
  try { Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true }); } catch (e) {}
}
globalThis.addEventListener = w.addEventListener.bind(w);
let rafs = []; globalThis.requestAnimationFrame = f => rafs.push(f);
const tick = n => { for (let i = 0; i < n; i++) { const fs2 = rafs; rafs = []; fs2.forEach(f => f(performance.now())); } };
const tmp = new URL('./.phone-run.mjs', import.meta.url); fs.writeFileSync(tmp, mod);
await import(tmp.href); fs.unlinkSync(tmp);
const $ = id => w.document.getElementById(id);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
ok($('code').value === 'ABCD', 'code comes from the link');
$('join').click(); for (let i = 0; i < 40 && $('playCard').hidden; i++) await new Promise(r => setTimeout(r, 100)); tick(3);
ok(!$('note').hidden && /thumb stick/.test($('note').textContent), 'no tilt in this browser: the thumb-stick note stays up');
ok(/Waiting|Connecting/.test($('status').textContent), 'it never claims the big screen is connected before it answers');
$('join').click(); ok($('join').disabled, 'a second Join tap does nothing');
ok(!$('playCard').hidden && !$('coach').hidden && /Recenter/.test($('cText').textContent), 'first time: tips open on step 1');
$('rec').click(); ok(/Roll forward/.test($('cTitle').textContent), 'Recenter moves the tips to rolling forward');
$('cSkip').click(); ok($('coach').hidden && w.localStorage.getItem('octopi.pad.coached') === 'true', 'Skip hides the tips and remembers');
$('tips').click(); ok(!$('coach').hidden, 'Show tips brings them back'); $('cSkip').click();
$('hold').value = 'upright'; $('hold').dispatchEvent(new w.Event('change'));
ok(JSON.parse(w.localStorage.getItem('octopi.pad.tilt')).hold === 'upright', 'Upright hold is saved');
$('pause').click(); await new Promise(r => setTimeout(r, 60)); tick(3);
const last = sent.filter(m => m.k === 'pad').pop();
ok(last && last.ps === 1, 'Pause is sent to the big screen');
// the big screen's status line shows on the phone
sock.onmessage({ data: JSON.stringify({ t: 'octopi/v1/ABCD/tv', m: { k: 'tv', info: '4. Kelp speedway · 52 s · pearls 1/3', paused: true, seats: [] } }) });
ok($('info').textContent.includes('Kelp speedway') && $('pause').textContent === 'Resume', 'the phone shows the big screen status and offers Resume while paused');
process.exit(fails ? 1 : 0);
