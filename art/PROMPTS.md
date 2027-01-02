# Prompt templates (Gemini or ChatGPT)

Fill in the [brackets]. Keep the rest word for word, so every image matches.

## Tray texture
Create an image: one square, seamless, tileable game texture seen straight from above, filling the whole image edge to edge. Soft hand-painted [SURFACE, e.g. pale sand with tiny pink shells] in [MAIN HEX] with a few [DETAIL], low contrast, even lighting, no shadows, no border, no text. Simple flat-ish painted style for a cozy toon game. Original.

After: crop to a square, run `tools/seamless.py` (it trims the rim and prints the edge joins; fix any line marked SEAM), save as `textures/[theme].jpg`, add a line to `art/LOG.md`.

## Wall, tile or background texture (local ComfyUI)
This wording paints fewer frames and borders than "one square, tileable":
A close-up of one continuous surface seen [straight from above, or straight on for walls], an all-over game surface painting. The surface runs off all four sides of the image, with no frame, no margin and no outer edge. Soft hand-painted [SURFACE] in [MAIN HEX] with [DETAIL], low contrast, even lighting, no shadows, no border, no text. Simple flat-ish painted style for a cozy underwater toon game. Original.

After: the same steps as a tray texture.

## Concept sheet (character or hat)
Create an image: an original concept sheet for a cozy toon video game, plain light sand background (#ffe8b0). Subject: [SUBJECT, e.g. a lemon-yellow octopus neighbor (#fee440) wearing a tiny top hat]. Round chunky shapes, soft three-step toon shading, warm light from the upper right, cool blue fill. Show 4 views: front, three-quarter from slightly above, side, and one fun pose. Colors only from: #ff7a6b, #ff9fb0, #ffc8dd, #ffd166, #3d9a5b, #3a86ff, #ff595e, #1b1530, #fee440, #00bbf9, #9b5de5. No text, no logos, original design, not based on any existing character.

After: rebuild it in code from spheres, cones and cylinders using `mat()` and `PALETTE`.

## Decal or icon
Create an image: a single flat [OBJECT, e.g. mailbox icon] for a cozy toon game UI, centered on a plain white background, chunky rounded shapes, two to four colors from #ff7a6b, #3a86ff, #ffd166, #1b1530, soft three-step shading, no text, original.

## Title card
Create an image: a wide 16:9 title illustration for a cozy toon game set in an underwater neighborhood: shell-shaped houses, kelp, rising bubbles, a small coral-pink octopus (#ff7a6b) inside a clear glass ball rolling down a sandy path. Soft three-step toon shading, palette #0c6b86, #063b4c, #ff7a6b, #ead7a8, #ffc8dd, #3d9a5b. Leave the top third calm for a title. No text, original.
