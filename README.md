# Ponte Luís I plywood kit

A laser-cut model of the Dom Luís I bridge in Porto: 100 parts from 3 boards of 400 x 300 mm, 3 mm ply, scale 1:500 (650 x 90 x 164 mm).

![The finished model in the 3D page](media/cover.png)

**Not cut in real wood yet.** Every joint and every assembly move was checked in software only. Cut the fit test before the three boards.

## Cut it

1. Measure your ply with a caliper. Boards sold as 3 mm are often 2.8 to 3.2 mm.
2. Cut `export/fit-test.svg` (or `.dxf`) and find the slot that holds the tab without force.
3. If your ply is 3.0 mm, use the boards in `export/boards-svg/` or `export/boards-dxf/`. They already include 0.15 mm kerf. For another thickness, kerf or fit, set it in the page below and save new files.
4. Red or CUT layers cut through, inside lines first. The blue or ENGRAVE layer engraves.

The steps are in `export/READ-ME.txt`. The page has a build guide with 113 moves, and `media/assembly.mp4` shows the assembly.

## Open the page

    cd site && python3 -m http.server 8791

Then open http://127.0.0.1:8791. It shows the 3D model, the assembly animation, the build guide and the file export. It needs WebGL, and it loads three.js, clipper-lib and the fonts from public CDNs.

## Folders

- `site/` is the page: `kit.js` (all geometry, joints, steps, SVG and DXF writers), `layout.js` (nesting), `guide.js` (the 113 moves of the build guide), `app.js` (3D, timeline, guide, exports), `index.html`.
- `export/` is what the page saves at 3.00 mm ply and 0.15 mm kerf: SVG, DXF, GLB, STL, fit test.
- `tools/` holds the checks, the nesting and the exporters.
- `render/` makes the product pictures in headless Blender (Cycles).
- `media/` holds pictures and the assembly video.

## Rebuild and check

Run these from the project root after changing `kit.js`. Node needs `npm ci`. Python needs the packages in `requirements.txt`.

    mkdir -p out
    node tools/dump.js 2.7,3,3.3 && python tools/check.py 3      # overlaps, blocked paths, loose parts, thin webs
    python tools/strip_check.py 3                                  # wood left between cut lines
    python tools/fool_check.py 3                                   # parts that also fit turned or flipped
    node tools/guide_dump.js 3 out/guide_3.json && python tools/guide_check.py out/guide_3.json  # build guide, every move
    node tools/nest_search.js 41 "$PWD/site/layout.js" /tmp/flag  # only if outlines changed
    node tools/sheets.js 3 0.15 out/chk && python tools/check_sheets.py out/chk 0.15
    node tools/pack.js out/pack                                    # cut files for 2.8 to 3.2 mm ply, with and without kerf

Product pictures (shots: hero, front, wide, tower, deck, plate, boards; then scale and samples), saved in `render/out/`:

    node tools/sheets.js 3 0.15 out/sheets3 && blender -b --factory-startup -P render/scene.py -- front 1 220

`tools/ui_test.py`, `tools/export.py`, `tools/video.py`, `tools/shot.py` and `tools/guide_pdf.py` drive the page in a browser. They need the server above and the path of a Chromium or Chrome program in the variable `CHROME`. `tools/video.py` also needs ffmpeg.

## Sources

Proportions were measured from public side-view photos on Wikimedia Commons. Those photos are not in this repository. The render backdrops `render/bg_*.png` are made from "2025-Arosa Alva auf dem Douro in Porto - 4", Wikimedia Commons, CC0.

## Licence

Non-commercial. You may cut the kit for yourself or as a gift, and change it. You may not sell the files, or kits made from them.

- Code in `site/`, `tools/` and `render/`: [PolyForm Noncommercial 1.0.0](LICENSE.md).
- Cut files, 3D models, pictures and video in `export/` and `media/`, and the same kinds of files made with this code: [CC BY-NC-SA 4.0](LICENSE-DESIGN.txt).
