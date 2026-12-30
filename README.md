# Octopi in the Neighborhood

A tilt-to-roll party game for a TV or laptop. Squidge the octopus rides inside a clear ball; tilt the tray to roll home to the open clam before time runs out, and grab pearls on the way.

## Play
- Big screen: open `index.html` (GitHub Pages). Arrow keys or WASD, a gamepad, or drag on the screen. V switches between behind the ball and inside the ball. Q and E turn the camera. R restarts at the last mailbox.
- Phone: scan the QR code or open `phone.html` and type the 4-letter code. Hold the phone flat like a tray, screen up, in landscape. Recenter whenever the ball drifts on a flat tray.
- Phone pairing uses the Cloudflare room relay shared with Tin Tread, which only lets in pages on hayjorg.github.io.

## Files
- `js/physics.js` ball on a tile tray (no engine; pure functions, tested in Node)
- `js/levels.js` the three trays as text grids
- `js/squidge.js` the octopus, animated in code
- `js/game.js` the big screen: scene, cameras, input, sound, pairing
- `js/tilt.js` phone tilt to stick (absolute tilt, recenter, dead zone, sensitivity)
- `js/net.js` relay room client
- `js/look.js` the palette and toon material every model uses
- `js/quirks.js` hats, ink blub, chatty neighbors
- `js/race.js` race mode: up to 4 octopi, neighbor bots fill empty seats
- `art/` style guide, prompt templates and art log
- `vendor/` Three.js r170 (MIT) and qrcode.js (MIT)

## Tests
```
node tests/physics.test.mjs
node tests/tilt.test.mjs
JSDOM_FROM=<folder with jsdom installed>/x.js node tests/smoke.test.mjs
```
The smoke test boots the whole page with a fake renderer and clears all three trays with a simulated phone.

All art and sound are made in code for this game.

## Releasing
Run `sh tools/bump.sh` before merging a change to the game code, so phones and TVs load the new version right away instead of a cached one.

## Offline
Open the game once with internet and it keeps a copy of all its files on that device (`sw.js`, written by `tools/bump.sh`), so it loads and plays with no internet after that: solo trays on keyboard or gamepad, party modes with bots, and Play by tilting on a phone. Pairing phones to the big screen still needs internet (they meet on the pairing server).

## Privacy
No analytics, no tracking, no accounts. Progress stays in the browser. The font ships with the game, so no font request goes out. The only outside connection is the pairing server, when phones join.
