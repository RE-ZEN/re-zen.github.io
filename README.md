# re-zen.github.io

RE:ZEN's portfolio. Plain HTML, CSS and JavaScript, with no build step.

## Preview it

```
python -m http.server 8123
```

Then open http://localhost:8123

## Add an animation

1. Put the video (`.mp4`, no sound) and a still image (`.webp`) in `media/`. Both should be 750 x 828.
2. In `index.html`, copy one block from `CLIP START` to `CLIP END`.
3. Change the two file names, the `aria-label`, the title and the facts.

A block with the word `hidden` in its first line does not show on the page. Delete that word to show it.

## Add a 3D model

1. Put a picture (`.webp`) in `media/`.
2. In `index.html`, copy one `<figure class="model">` block and change the picture, the `alt` text and the name.
3. For "View in 3D", export a `.glb` from Blender (File > Export > glTF 2.0) and run `tools/capture.js` on it. The steps are at the top of that file. It writes five `.view` files to `views/`.
4. Write the name of the set in `data-views`, for example `data-views="hat"`, and the starting angle in `data-angle`.
5. The smaller models sit in `model-more`. Their pictures are 1000 x 750 and they have a short text under the name.
6. If a model has two versions, copy the `switch` block from the katana.

**The real model never goes online.** The 3D view is 240 pictures taken from every side, so there is no model file to take. `.gitignore` keeps `.glb`, `.blend` and `.fbx` files out. The pictures themselves can still be copied.

## Live chat

The chat runs on tawk.to. In `index.html`, put your address in `data-tawk`, for example `data-tawk="https://embed.tawk.to/PROPERTY_ID/WIDGET_ID"`. Leave it empty to hide the chat buttons. Visitors do not need an account.

## Change prices

Prices are in euros. In the `PRICES` section of `index.html`, change both numbers in `data-eur="50">€50`. The other currencies are converted automatically.

## The walk cycle at the top

- Frames: `media/walk-sheet.webp`, 60 frames, 10 per row, 375 x 440 each.
- Key frames and frame rate: the `CLIP` block at the top of `js/timeline.js`.

## Never put here

Discord webhook URLs, passwords or API keys. Everything in this repo is public, including its history.
