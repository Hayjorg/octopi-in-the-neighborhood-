# Art log (older style notes kept below)

Original art only. No characters, logos or looks from existing games, films or books.

- Mood: bright, soft, toy-like underwater neighborhood. Friendly, never scary.
- Palette: sea #0c6b86, deep #063b4c, coral (Squidge) #ff7a6b, sand #ffe8b0, shell pink #ffc8dd,
  kelp green #3d9a5b, mailbox blue #3a86ff, flag red #ff595e, pearl #fdf6ff.
- Squidge: small round coral-pink octopus, 8 short tentacles, darker coral spots, big round white
  eyes with dark navy pupils, tiny curved smile. Rides inside a clear glass ball with a few bubbles.
- Lighting: soft warm sun from above-right, cool blue fill from below; gentle rim light on the ball.
- View: three-quarter from slightly above (matches the game camera).
- Textures: square, seamless, 512 px, top-down, soft painted look, low contrast so the ball reads on top.
- Files: name as subject_variant##.png; log the tool and prompt in LOG.md.

# LOG
- squidge_sheet01: Gemini (Nano Banana 3) in Hayden's Chrome, chat "Squidge Character Sheet", Dec 28. Prompt: original concept sheet, coral-pink octopus in clear glass ball, 4 views. Result used as reference: taller domed head, blush cheeks, eye glints, curled tentacle tips (added to the 3D model).
- textures/sand.jpg: Gemini, same chat, seamless pale sand with tiny shells; captured, cropped, made seamless with an offset blend, 512 px.
- textures/planks.jpg: Gemini, same chat, weathered dock planks; captured, cropped, 512 px. Used on Mailbox pier and the Sumo raft.
- textures/wreck.jpg: local ComfyUI on the home PC, model Z-Image Turbo (bf16, 9 steps, 1024 px), seed 103, made seamless with tools/seamless.py, 512 px. Prompt: "one square, seamless, tileable game texture seen straight from above, filling the whole image edge to edge. Soft hand-painted long parallel sunken-ship deck boards in warm dark brown #86654a, every board running horizontally and continuing past the left and right edges of the image, equal board widths, no frame and no end pieces, with a few small barnacles and faded teal algae flecks, low contrast, even lighting, no shadows, no border, no text. Simple flat-ish painted style for a cozy underwater toon game. Original."
- textures/reef.jpg: local ComfyUI on the home PC, model Z-Image Turbo (bf16, 9 steps, 1024 px), seed 102, made seamless with tools/seamless.py, 512 px. Prompt: "one square, seamless, tileable game texture seen straight from above, filling the whole image edge to edge. Soft hand-painted smooth pale shell-pink reef stone in #ffc8dd with soft rounded cobbles and a few tiny coral buds, low contrast, even lighting, no shadows, no border, no text. Simple flat-ish painted style for a cozy underwater toon game. Original."
- textures/kelp.jpg: local ComfyUI on the home PC, model Z-Image Turbo (bf16, 9 steps, 1024 px), seed 101, made seamless with tools/seamless.py, 512 px. Prompt: "one square, seamless, tileable game texture seen straight from above, filling the whole image edge to edge. Soft hand-painted soft mossy kelp-green seabed in light #3d9a5b with gentle leaf shapes, low contrast, even lighting, no shadows, no border, no text. Simple flat-ish painted style for a cozy underwater toon game. Original." Two cut leaves at the edges were patched over with whole leaves from the same image.
- textures/wall.jpg: local ComfyUI on the home PC, model Z-Image Turbo (bf16, 9 steps, 1024 px), seed 102, made seamless with tools/seamless.py, 512 px. Prompt: "one square, seamless, tileable game texture seen straight on, filling the whole image edge to edge. Soft hand-painted chunky rounded driftwood-and-stone wall blocks in warm brown #7a5a42, low contrast, even lighting, no shadows, no border, no text. Simple flat-ish painted style for a cozy underwater toon game. Original."
