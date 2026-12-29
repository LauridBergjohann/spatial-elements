# Feature media

Use the repository root and the locked npm workspace. These are editorial tools, never build steps. Install Chrome with WebGPU, FFmpeg (including libx264), ffprobe and Poppler (pdfinfo, pdftoppm) on PATH. On Windows the recorder also recognises local binaries installed with `npm install --prefix .artifacts/features-03 --no-audit --no-fund @ffmpeg-installer/win32-x64 @ffprobe-installer/win32-x64`.

```sh
npm ci
npm run build
npm run build -w @spatial-elements/website
npm run preview:website
```

Leave the preview running and use a second terminal.

```sh
node tooling/features/capture.mjs room-flight
node tooling/features/capture.mjs art journey lighting context hover hero-journey wheel trackpad gestures tilt controller scan compact-header cards scenes rail-switch fullscreen
node tooling/features/capture.mjs material-surfaces part-focus properties watch-map docking linked-inventory part-outlines
node tooling/features/capture.mjs
node tooling/features/documents.mjs item-workstation
node tooling/features/documents.mjs
```

The commands with no IDs rebuild the whole respective set. Rebuild the website to serve changed static files. Set FEATURE_URL for another local static preview, FEATURE_BROWSER for another Chromium channel and FEATURE_OUTPUT for a separate review directory. Keep the viewport, layout theme, asset version and browser consistent across pairs. The recorder expects the production build, including the stage-test controller. For the material pair, Playwright intercepts the compiled theme in memory and varies the surface before initialization. Both passes pan the same watch to the same position behind the same panel. If bundling changes, check the fixture assertion and the alignment again.

## Recording log

The scenario functions in capture.mjs define the exact viewport, scroll positions, crops in CSS pixels, input, assertions and poster frame. Fresh light-mode profiles use DPR 1. Wait for enhanced rendering, the product representation or ready room, fonts and settled camera. Drive live controls, pointer, wheel and document scroll. Advance application animation frames at 30 Hz, with native browser compositing between frames. The pointer uses the same coordinates sent to Chrome. This is a walkthrough, not a real-time GPU benchmark. Loading waits are omitted. The journey overlay follows the route transitions and zoom in both directions. Check the six cue points against the actual take. For loops, skip any initial pointer settling and keep the return gesture. When the demonstration ends in a different state, dissolve back to the opening view. The encoder appends the original opening keyframe and compares decoded frames at both ends before publishing a take.

The subpage MP4s are silent H.264, 30 fps, yuv420p with fast start. Each has a same-name WebP poster. Check the duration, frame count and streams printed by ffprobe, the contact sheet and raw frames under .artifacts/features-03, then check playback on all four pages. Timings and byte counts can vary slightly across machines. The table gives the reviewed export, in decimal kB.

| Scene | Showcase path | Action and result | Pixels | Seconds | kB |
| --- | --- | --- | --- | ---: | ---: |
| room-flight | consumer | Hover M750, open it and use Back | 1440 × 716 | 8.20 | 1391 |
| adaptive-minimap | workbench/zyklop-speed | Ctrl-wheel over head, select map to reset | 1440 × 820 | 6.97 | 3319 |
| comparison-rail | industrial | Focus dot, right to workstation, left to shelving | 1440 × 712 | 5.73 | 326 |
| build-return | playground/brick-police-maxi | Start, 22, Parts list, back to 22 | 1916 × 740 | 9.07 | 2266 |
| part-history | playground/brick-police-maxi | Hover left door at 22, select at 19, return via keys | 896 × 556 | 7.43 | 259 |
| linked-inventory | Kraftform Kompakt, workstation and FKP003 | Select in 3D and in the list, then turn the controller towards the selected inputs | 1440 × 650 | 15.40 | 1022 |
| properties | workbench | Increase the quantity in the carousel, open the tool set and reduce the quantity before returning | 1440 × 796 | 10.50 | 1451 |
| watch-map | exclusive/chronograph | Zoom towards the crown, pan and hover the minimap before resetting | 1440 × 900 | 10.30 | 4203 |
| docking | exclusive/chronograph | Follow the controls into the header as the submenu docks and highlights the current section | 1440 × 792 | 7.57 | 1052 |
| part-outlines | playground/brick-police-maxi | Select the hidden hitch, turn the car and clear the selection from the rear | 1440 × 650 | 12.70 | 3715 |
| guided-features | workbench/zyklop-speed | Scroll between lock and sleeve, return | 1440 × 762 | 5.67 | 851 |
| guided-build | playground/brick-police-maxi | Next to 19, select door, move slider | 1640 × 800 | 6.90 | 457 |

### Additional recordings

| Scene | Showcase path | Action and result | Pixels | Seconds |
| --- | --- | --- | --- | ---: |
| journey | showcase to workbench/kraftform-kompakt | Open collection and case, rotate, zoom to sockets and return via minimap and Back | 1600 × 900 | 25.03 |
| hero-journey | consumer | Open Playground from the pickup and close the scene around it with Back | 1440 × 834 | 8.13 |
| hover | consumer | Point across the monitor’s product link and return | 1200 × 580 | 7.53 |
| wheel | workbench/zyklop-speed | Hold Ctrl and use the mouse wheel to zoom in and out | 1440 × 820 | 5.50 |
| trackpad | workbench/zyklop-speed | Precision pinch around the pointer, then reverse | 1440 × 820 | 6.10 |
| gestures | workbench/zyklop-speed | Pinch, pan with two contacts, tap the minimap | 1440 × 820 | 6.73 |
| tilt | consumer | Change the roll of a simulated device and follow the desk perspective | 412 × 484 | 6.57 |
| controller | industrial/item-workstation | Move toward the workstation with the SpaceMouse cap and pull back | 966 × 610 | 7.03 |
| scan | exclusive | Replay the scan, then hover over Chronograph and Nocturne Reserve with one tooltip at a time | 1440 × 590 | 11.53 |
| compact-header | industrial | Scroll to the compact hall and activate its return link | 1440 × 768 | 7.63 |
| cards | industrial | Turn the profile beside its stationary neighbour | 712 × 332 | 7.20 |
| scenes | showcase overview | Hover and turn the desk in the first scene card | 944 × 360 | 7.03 |
| rail-switch | workbench/zyklop-speed | Select the application photo and video preview beside the properties, then cut back to the opening model on the 3D click | 1440 × 608 | 8.07 |
| fullscreen | workbench/kraftform-kompakt | Filter for Zyklop, select the ratchet, expand the inspection and return | 1440 × 960 | 9.07 |

Touch positions come from the same coordinates sent to Chrome via CDP. The tilt scenario supplies DeviceOrientationEvent samples. The controller scenario replaces the external 3Dconnexion transport only inside the recording browser and sends camera transactions through the application adapter. The trackpad uses precision wheel events with a Ctrl modifier and no physical keydown. The video descriptions identify simulated input. They illustrate the live renderer and do not test physical hardware. Review the adapter fixture when upgrading the driver library.

The compact header recording checks the return request and drives that scroll on the recording clock. The media rail walkthrough skips blank player frames. Check the external video preview before replacing the take. The inspection montage uses three live pages in one sequence, with the selection checked on each page.

### Existing stills

| Stills | Source and state | Output names | kB |
| --- | --- | --- | ---: |
| material-surfaces | Exclusive chronograph, same corner enlarged in both themes | frosted, glass | 11, 11 |
| accessible-baseline | Hex keys with and without JavaScript | enabled, fallback | 72, 68 |
| part-focus | Big Police Pickup Truck, step 19 with part focus switched on and off | focus-on, focus-off | 158, 163 |
| adaptive-layout | K860 at 390 × 844, 1024 × 768, 1650 × 1040 and 2400 × 1040 | keyboard-xs, keyboard-m, keyboard-xl, keyboard-3xl | varies |
| lighting | Workstation in light and dark themes | station-light, station-dark | varies |
| context | Carousel product link and illustrated native link menu | context | varies |
| art | Four input diagrams and three SpaceMouse models, generated by inputs.mjs | gestures, trackpad, wheel, controller, family (SVG) | varies |
| navigation | Chronograph, Consumer desk and Big Police Pickup Truck | foundations, content-pages, detail-pages | 20, 27, 68 |

The browser context menu sits outside the page capture. The recorder checks the link reached by a real right-click and draws an illustrative menu over that location. The stylised controller family follows the [3Dconnexion model range](https://3dconnexion.com/us/spacemouse/).

## Assembly documents

Use the PDFs under apps/website/static/assets/assembly. After replacing a source, review the sheets before updating choices in documents.mjs. For example, render a numbered review set with `pdftoppm -scale-to 240 -jpeg apps/website/static/assets/assembly/item-workstation.pdf .artifacts/features-03/sheet`. The exporter writes full pages and updates the manifest in the website library. It preserves sheet order, source orientation and page numbers. The compact fan uses the first, central and last entries in each group. With JavaScript, the fan uses five pages from 370 px and all seven from 600 px of preview width. Regenerate the workstation PDF before selecting its sheets.

| ID | Sheets | Orientation | Selection |
| --- | ---: | --- | --- |
| item-workstation | 24 | Portrait | 1, 2, 5, 9, 14, 19, 23 |
| police-car-micro | 22 | Landscape | 1, 4, 8, 13, 15, 17, 20 |
| police-car-medi | 36 | Landscape | 1, 8, 14, 21, 25, 31, 36 |
| police-car-maxi | 43 | Landscape | 1, 8, 14, 19, 24, 30, 40 |
| brick-volcano-atv | 15 | Landscape | 1, 3, 5, 8, 10, 12, 15 |
| brick-firestation | 113 | Landscape | 1, 21, 40, 61, 79, 95, 113 |
| brick-volcano-truck | 196 | Landscape | 1, 29, 59, 85, 120, 166, 196 |

## Feature overview

The three overview tours use separate captures. Run these commands from the repository root with the preview running. The recorder saves raw frames and take manifests in `.artifacts/features-11`. It leaves subpage assets untouched.

```sh
node tooling/features/capture.mjs --overview
node tooling/features/desk.mjs
node tooling/features/reels.mjs
```

For a single revision, pass one or more take names from `tours.mjs` after `--overview`. Then pass the chapter key and parent reel key to the editor, for example `node tooling/features/reels.mjs discovery content-pages`. Keep the other encoded chapters in the review directory. Set `FEATURE_NVENC=1` for NVIDIA hardware encoding.

The silent H.264 tours run for 1:45 (Foundations), 1:55 (Content Pages) and 1:15 (Detail Pages) at 1600 × 900 and 24 fps. Chapters last 11, 16, 21 or 26 seconds including a two-second title. The editor generates the website cue times in `apps/website/src/lib/features/reels.json` from the same timeline. The end fades to the opening colour and the first keyframe is reused. The encoder checks that the first and final decoded frames match.

- Lighting checks all 72 overlapping camera poses before retiming the dissolve. Materials checks both full-frame camera paths before moving the divider across the panel.
- After capturing `devices`, run `desk.mjs` to map the seven native screenshots onto the animated desk scene. Pass `--preview` for eight stills. Run the full render before encoding the chapter.
- Inputs brings in one quadrant every 4.75 seconds. The SpaceMouse capture simulates the driver on the same Zyklop Speed page as touch, trackpad and wheel.
- Other chapters use a single 16:9 take. Check each chapter start, the transitions and the final loop in the preview after rebuilding the website.
