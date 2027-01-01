# Art style: simple to make, nice to look at

One rule above all: **shapes come from code, color comes from the palette, AI art only fills flat surfaces.**
That keeps every new hat, tray or neighbor cheap to make and matching the rest.

## What makes what
| Thing | Made by | Why |
| --- | --- | --- |
| Squidge, neighbors, hats, mailboxes, clams, posts | Code: spheres, cones, cylinders, toruses | Free, animates for free, always on palette |
| Tray floors and walls | Local ComfyUI first, then Gemini: one seamless 512 px texture per theme | One image covers a whole tray |
| Signs, decals, UI icons, title card | Gemini: flat image on a plain background | Small, easy to swap |
| New characters or hats | Gemini concept sheet first, then rebuilt in code | The sheet is a reference, never shipped |

## The look
- **Shading:** soft toon, three light steps (`mat()` in `js/look.js`). No shiny or realistic materials except the glass ball.
- **Shapes:** round and chunky. Prefer spheres and capsules; no sharp detail smaller than a tentacle tip.
- **Palette:** only the colors in `PALETTE` (`js/look.js`). A new color goes into the palette first, with a name.
- **Light:** warm sun from upper right, cool blue fill from below.
- **Mood:** friendly underwater neighborhood. Never scary, no realistic sea creatures, no text in images.

## Palette (hex)
| Name | Hex | Use |
| --- | --- | --- |
| sea | #0c6b86 | water, background |
| deep | #063b4c | UI panels, shadows |
| coral | #ff7a6b | Squidge, buttons |
| blush | #ff9fb0 | cheeks |
| sand | #ead7a8 | first tray |
| plank | #c08a5b | pier tray |
| shell | #ffc8dd | clam, flowers |
| gold | #ffd166 | pearls glow, pom-poms |
| kelp | #3d9a5b | plants |
| mailbox | #3a86ff | checkpoints |
| flag | #ff595e | flags, accents |
| ink | #2b1f4a | ink cloud |
| navy | #1b1530 | eyes, outlines |
| grape, sky, bubblegum, lemon, mint, tangerine | #9b5de5, #00bbf9, #f15bb5, #fee440, #00f5d4, #ff9f1c | neighbors |

## Do and don't
- Do: one subject per image, plain background, seen from the angle the game uses.
- Do: textures straight from above, edge to edge, low contrast so the ball reads on top.
- Don't: gradients across a whole texture, heavy shadows, outlines thicker than a tentacle tip, text or logos.
- Don't: anything that looks like an existing game, film or book character.

## Files
- Textures: `textures/<theme>.jpg`, 512 px, seamless.
- Log every generated image in `art/LOG.md` (tool, chat, prompt, what was used).
- Prompts to copy: `art/PROMPTS.md`.

## Where art comes from (cheapest that does the job first)
1. Code: shapes, props and characters built from primitives with `mat()` and `PALETTE`. Free and always on style.
2. Free Gemini in Hayden's Chrome: textures, concept sheets, decals, icons (prompts in `art/PROMPTS.md`).
3. Local ComfyUI on the home PC (when it's on): many variations of one image, such as hat or neighbor color sets.
4. Free asset packs only with a license that allows reuse (CC0 first), never ones that copy an existing game's look. Note the license in `art/LOG.md`.
Nothing is bought.
