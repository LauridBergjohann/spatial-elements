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
node tooling/features/capture.mjs art journey lighting context hover wheel trackpad gestures tilt controller scan compact-header cards scenes rail-switch fullscreen
node tooling/features/capture.mjs material-surfaces part-outlines
node tooling/features/capture.mjs
node tooling/features/documents.mjs item-workstation
node tooling/features/documents.mjs
```

The commands with no IDs rebuild the whole respective set. Rebuild the website to serve changed static files. Set FEATURE_URL for another local static preview, FEATURE_BROWSER for another Chromium channel and FEATURE_OUTPUT for a separate review directory. Keep the viewport, layout theme, asset version and browser consistent across pairs. The recorder expects the production build, including the stage-test controller. For the material pair, Playwright intercepts the compiled theme in memory and varies the surface before initialization. Both passes pan the same watch to the same position behind the same panel. If bundling changes, check the fixture assertion and the alignment again.

## Recording log

The scenario functions in capture.mjs define the exact viewport, scroll positions, crops in CSS pixels, input, assertions and poster frame. Fresh light-mode profiles use DPR 1. Wait for enhanced rendering, the product representation or ready room, fonts and settled camera. Drive live controls, pointer, wheel and document scroll. Advance application animation frames at 30 Hz, with native browser compositing between frames. The pointer uses the same coordinates sent to Chrome. This is a walkthrough, not a real-time GPU benchmark. Loading waits are omitted. The assembly demonstrations cut back to the opening state after a hold. Other scenes include a return gesture.

All MP4s are silent H.264, 30 fps, yuv420p with fast start. Each has a same-name WebP poster. Check the duration, frame count and streams printed by ffprobe, the contact sheet and raw frames under .artifacts/features-03, then check playback on all four pages. Timings and byte counts can vary slightly across machines. The table gives the reviewed export, in decimal kB.

| Scene | Showcase path | Action and result | Pixels | Seconds | kB |
| --- | --- | --- | --- | ---: | ---: |
| room-flight | consumer | Hover M750, open it and use Back | 1440 × 716 | 8.70 | 1311 |
| adaptive-minimap | workbench/zyklop-speed | Ctrl-wheel over head, select map to reset | 1440 × 820 | 6.93 | 3063 |
| comparison-rail | industrial | Focus dot, right to workstation, left to shelving | 1440 × 712 | 5.70 | 294 |
| build-return | playground/brick-police-maxi | Start, 22, Parts list, back to 22 | 1916 × 740 | 8.23 | 1882 |
| part-history | playground/brick-police-maxi | Hover left door at 22, select at 19, return via keys | 896 × 556 | 7.40 | 181 |
| linked-inventory | workbench/kraftform-kompakt | Hover ratchet, select and release its row | 1440 × 660 | 6.87 | 168 |
| guided-features | workbench/zyklop-speed | Scroll between lock and sleeve, return | 1440 × 762 | 5.73 | 797 |
| guided-build | playground/brick-police-maxi | Next to 19, select door, move slider | 1640 × 800 | 6.27 | 252 |

### Additional recordings

| Scene | Showcase path | Action and result | Pixels | Seconds |
| --- | --- | --- | --- | ---: |
| journey | showcase to workbench/kraftform-kompakt | Open collection and case, rotate, zoom to sockets and return via minimap and Back | 1600 × 900 | 25.00 |
| hover | consumer | Point across the desk and return | 1200 × 580 | 8.03 |
| wheel | workbench/zyklop-speed | Hold Ctrl and use the mouse wheel to zoom in and out | 1440 × 820 | 5.47 |
| trackpad | workbench/zyklop-speed | Precision pinch around the pointer, then reverse | 1440 × 820 | 6.07 |
| gestures | workbench/zyklop-speed | Pinch, pan with two contacts, tap the minimap | 1440 × 820 | 6.70 |
| tilt | consumer | Change the roll of a simulated device and follow the desk perspective | 412 × 484 | 6.53 |
| controller | industrial/item-workstation | Move toward the workstation with the SpaceMouse cap and pull back | 966 × 610 | 7.00 |
| scan | consumer | Replay the introductory scan and focus individual products with Shift+Tab | 1440 × 546 | 7.23 |
| compact-header | industrial | Scroll to the compact hall and activate its return link | 1440 × 768 | 7.67 |
| cards | industrial | Turn the profile beside its stationary neighbour | 712 × 332 | 7.23 |
| scenes | showcase overview | Hover and turn the desk in the first scene card | 944 × 360 | 7.13 |
| rail-switch | industrial/item-workstation | Switch to Front elevation and back to 3D | 966 × 602 | 7.87 |
| fullscreen | workbench/kraftform-kompakt | Filter for Zyklop, select the ratchet, expand the inspection and return | 1440 × 960 | 8.37 |

Touch positions come from the same coordinates sent to Chrome via CDP. The tilt scenario supplies DeviceOrientationEvent samples. The controller scenario replaces the external 3Dconnexion transport only inside the recording browser and sends camera transactions through the application adapter. The trackpad uses precision wheel events with a Ctrl modifier and no physical keydown. The video descriptions identify simulated input. They illustrate the live renderer and do not test physical hardware. Review the adapter fixture when upgrading the driver library.

The compact header recording checks the return request and drives that scroll on the recording clock. Its poster is named compact-header.webp to preserve the existing minimap still header.webp.

### Existing stills

| Stills | Source and state | Output names | kB |
| --- | --- | --- | ---: |
| material-surfaces | Exclusive chronograph, same corner enlarged in both themes | frosted, glass | 11, 11 |
| accessible-baseline | Hex keys with and without JavaScript | enabled, fallback | 72, 68 |
| part-outlines | Workstation components filtered to drawer, before and after selection | drawer, drawer-selected | 34, 35 |
| connections | FKL003 with CAN field bus selected | connections | 39 |
| adaptive-minimap-states | Zyklop Speed at top, first feature, zoom | rail, header, zoom | 9, 1, 6 |
| adaptive-layout | K860 at 390 × 844, 1024 × 768, 1650 × 1040 and 2400 × 1040 | keyboard-xs, keyboard-m, keyboard-xl, keyboard-3xl | varies |
| lighting | Workstation in light and dark themes | station-light, station-dark | varies |
| context | Carousel product link and illustrated native link menu | context | varies |
| art | Four input diagrams and three SpaceMouse models, generated by inputs.mjs | gestures, trackpad, wheel, controller, family (SVG) | varies |
| navigation | Chronograph, Consumer desk and Police Car Maxi | foundations, content-pages, detail-pages | 20, 21, 74 |

The browser context menu sits outside the page capture. The recorder checks the link reached by a real right-click and draws an illustrative menu over that location. The stylised controller family follows the [3Dconnexion model range](https://3dconnexion.com/us/spacemouse/).

## Assembly documents

Use the PDFs under apps/website/static/assets/assembly. After replacing a source, review the sheets before updating choices in documents.mjs. For example, render a numbered review set with `pdftoppm -scale-to 240 -jpeg apps/website/static/assets/assembly/item-workstation.pdf .artifacts/features-03/sheet`. The exporter writes full pages and updates the manifest in the website library. It preserves sheet order, source orientation and page numbers. The compact fan uses the first, central and last entries in each group. The wide workstation fan uses all five.

| ID | Sheets | Orientation | Selection |
| --- | ---: | --- | --- |
| item-workstation | 20 | Portrait | 1, 9, 10, 12, 20 |
| police-car-micro | 22 | Landscape | 1, 4, 13, 15, 20 |
| police-car-medi | 36 | Landscape | 1, 14, 21, 25, 36 |
| police-car-maxi | 43 | Landscape | 1, 14, 19, 30, 40 |
