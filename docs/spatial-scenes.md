# Spatial objects and scenes

## Implementation plan and baseline

1. Introduce discriminated content, placement and list adapters. Keep detail and legacy list contracts unchanged.
2. Keep the Page Sections card still. Fit only its media, reuse the existing pointer and orientation path.
3. Register visible scene outputs with the persistent stage. Reuse the hero renderer, resources and frame scheduler.
4. Add a scene handoff independent of product navigation. Integrate the four collections and mixed examples.
5. Exercise the browser matrix and compare rendering work, navigation and ownership after repeated visits.

Starting tree: main 9d3cf82 (same tree as beta.23). Three 0.187.0 uses WebGPU CanvasTarget.
Page Sections 0.9.3 [Card grid](https://page-sections.bergjohann.com/sections/card-grid/)
and the installed Card implementation provide native links, actions, overlay overflow and media slots.
The original grid combined DOM tilt and lift, label depth, model translation and scaling.
The single active hero and its suspended product-return instance cannot own concurrent previews.
Original /showcase/ cold visit in headless Chrome 158.0.8127.108, Intel gen-11 WebGPU, 1440×900 DPR 1:
five static cards, three canvases, four ready carousel models, 3,875,123 bytes reported by Resource Timing after settling.

## Ownership and rendering

The public authoring examples are in the website's CardGrid, Carousel and Hero documentation.
The browser demo lives at `/showcase/mixed/`. The stage's test controller is available with
`?stage-test=1` and exposes `getVisibilityStats().scenePreviews`, `getRenderActivity()`,
`getRenderTargetStats()` and `getCatalogStats()`.

- SpatialElement is a discriminated union. SpatialObject retains the complete SpatialElementData contract.
  SpatialScene references objects with local placement IDs. The projection preserves an object's own
  environment for the product handoff. SpatialElementScene still describes the internal single-model path.
- A listing chooses a source, optional itemKey and optional route. Legacy items retain their identifiers.
  Scene list keys use a separate namespace by default. Section ID and list key form the concrete occurrence.
  Scenes never register product slots or join the product geometry catalog.
- A grid object uses the catalog actor and a CSS radial contact shadow. Its layout-time fit bounds yaw,
  pitch and roll, including simultaneous mouse and sensor motion. The fit measures a conservative
  rotation envelope of the visible vertices once per actor. Enlargement is capped at 19% over the
  previous box fit, with up to 9 px of actual padding available on each side. The same smooth
  proximity function drives object and scene motion across the entire card, including the caption.
  The orbit for an object is independent
  of the scene's positioned camera. Below is the default, with square/contain media as in earlier releases.
  Overlay reserves the lower part of the view for a scrollable Page Sections caption and actions.
- Set `scene.camera.previewDistance` per scene to adjust framing on cards. A value of 0.8
  puts the eye at 80% of the hero's distance from its target. The target stays fixed.
  Omit the field for the default slight pullback. Use `camera.previewShift` to move
  the crop down by a fraction of the card height. Both directions of the transition
  interpolate the distance along with the camera and card bounds.
- Set `camera.previewParallax` to tune orbit strength for the card without altering
  the hero or the camera distance. By default the preview inherits `camera.parallax`.
  Each scene eases into tracking over the first 400 ms inside its card and resets
  on exit. The outside proximity margin stays active during approach.
- Drag the media of a grid card to turn the object or orbit the scene. The carousel keeps
  its own swipe handling. Both axes allow continuous rotation. Object cards keep
  their initial scale even when a long model extends beyond the media during
  a turn. The rotation survives off-screen release
  on the same page. Neither card type captures wheel zoom or provides manual pan.
- On the hero, drag to orbit, pinch or use Ctrl/Command and the wheel to zoom, then
  Shift-drag, right-drag or use two fingers together to pan. A single touch can start
  anywhere on the scene. The first 10 px must be
  predominantly horizontal before a touch drag can turn either axis. Vertical scrolling
  stays native. Dragging suppresses the follow-up click, while taps and keyboard links
  still navigate. A flick coasts to a stop with the detail viewer's angular decay.
  Holding still before release stops the rotation. Reduced motion keeps direct control
  and removes damping and momentum.
- A hero or scene card orbits the authored target at constant radius. Horizontal
  turns keep the same elevation and can continue through multiple revolutions.
  Vertical dragging passes through both poles. The surface and contact shadows
  fade at grazing angles just as they do on the detail page.
  Set `camera.orbit` on the primary camera to limit the angles in degrees per side.
  Use `yaw` and `pitch` for the hero, `previewYaw` and `previewPitch` for the card.
  The hero allows up to 40× optical zoom. Pan stays within the visible crop
  and can be limited further with `pan` as a fraction of the original frame. Set
  `camera.orbit` to `false` to disable manual hero and scene-card control.
  Partial collapse weights the offset reversibly. Full collapse clears it.
  The handoff starts from the submitted view. Camera adjustments fade with the live
  canvas flight, and the product transfer captures the actual model-to-camera transform.
  All navigation destinations, including history, start with their authored framing.
- Set `environment.depthOfField.radius` to tune the blur relative to the shorter edge.
  Thin highlights may benefit from a higher `depthOfField.previewResolution` before
  filtering. This controls the minimum long edge for the room in cards, capped at
  384 pixels. The foreground keeps its own full resolution.
- Optional `environment.surface.previewMaps` entries (`texture`, `normalMap`, `roughnessMap`)
  use the same UVs as the originals. Visible cards load in parallel. The hero requests the original maps on arrival.
  Regenerate the showcase mips with `node tooling/asset-pipeline/build-preview-maps.mjs`.
  Run `node tooling/asset-pipeline/build-brick-previews.mjs` after rebuilding the cars to
  batch assembly steps by material for the overview. The detailed meshes retain every step.
- A scene uses one independently retained CanvasTarget, camera and placement tree. IntersectionObserver
  admits visible views to the existing stage RAF. Invisible views stop drawing immediately and release
  after four seconds. Route removal releases them immediately unless the view is moving into the hero.
  While scrolling without a mouse pointer, the compositor moves existing canvases and posters.
  Scene creation and camera updates resume on the first settled stage frame.
  Background tabs use the stage visibility guard. Preview size is quantized in 16-pixel steps around
  a 245,760-pixel budget. A scene can supply `geometry.preview` in the same model frame,
  for example a batched assembly. It only replaces the card mesh. The live camera flight
  still checks both original navigation resources, the shared frame and placement.
  Without that override previews use the object's low resource through entry.
  The incoming hero requests its configured resources after landing. Each successful request replaces
  only the meshes below the shared pose. Failed downloads leave the live model intact. Direct hero
  visits load high by default. Set `geometry.heroLod: 'low'` to draw the first detail representation
  in the hero, as on the Industrial workstation. Keep the high asset and its revision unchanged.
  The shelf uses high at both sizes to retain thin shelf details.
  The hall filters the distant room at 288–384 px on the longer edge
  before padding. This keeps small ceiling lights from falling between samples in card previews.
  Shadow maps update with placement changes. The product sweep and picking only run in the full hero.
- A same-origin native link supplies the concrete source to the existing navigation bridge at capture.
  The live canvas moves outside the outgoing page. The stage freezes input and only adopts a registered
  scene with matching identity, environment, lens, placement and model sources. The flight follows the
  actual target bounds with a continuous portrait mix and a small dolly. It renders at the current CSS
  aspect using one fixed backing size for the whole flight. Camera motion normally takes 410 ms
  on entry and 390 ms on return. A late frame advances by at most 50 ms so a slow initial render
  cannot skip the transition. Each frame samples one eased clock for the canvas rectangle,
  clip, camera projection and opacity. The four edges travel directly to the latest destination
  bounds. Visible neighbouring cards keep their last presented frames behind the moving scene.
  The caption travels with the lower edge and fades with its gradient. On return, outgoing
  catalog models fade as the grid appears. Catalog geometry loading resumes on the first regular
  frame after landing. The destination binds input after the final handoff.
  The source expires if a compatible target never registers. Navigation never waits for preview assets.
  History restores scroll, focus and carousel selection. When the original occurrence is still
  visible, the live hero returns to that card or carousel seat. A breadcrumb to the same listing
  also qualifies. Product transitions use the existing geometry and shared-environment handoff.

### Environment assets

Run `node tooling/asset-pipeline/pack-environments.mjs` to rebuild the Showcase lighting assets
from the original HDR files. The encoder stores three logarithmic radiance planes in a grayscale
WebP at the original panorama resolution. It checks the solid-angle weighted energy of each
channel after compression. The stage decodes these files to linear half-floats before filtering
the environment and generating reflections. Normal HDR files still use Three's HDRLoader.
The same script creates a screen-scale diffuse texture for the workbench. Rebuild the hall with
`node tooling/asset-pipeline/build-industrial-hall.mjs` and
`node tooling/asset-pipeline/bake-hall-shadows.mjs`. The hall, projected window light, contact
atlas and live directional lights share the steeper sun direction.

## Browser checks and measurement procedure

Build with `npm run build:website` and start `npm run preview:website`. Run
`node scripts/profile-scene-previews.mjs` in another terminal. It opens a fresh browser
context with the stage test controller, samples five live views on /showcase/, then navigates
to Consumer and back three times. It requires Chrome with WebGPU. The default origin
is http://127.0.0.1:4175. Use SPATIAL_PREVIEW_ORIGIN to point at another local preview.

Run `node scripts/profile-scene-interactions.mjs` to measure continuous pointer movement,
synthetic tilt and an initial top-to-bottom-and-back scroll in a touch viewport. Compare
several runs with the same display refresh rate and server. The script measures browser
frame intervals and GPU queue submissions. The per-scene draw counts distinguish live
motion from idle frames and deliberately retained frames during a fling. These timings
do not measure GPU completion or replace measurements on a physical phone.

To reproduce the light and dark loading and non-WebGPU posters for all five scenes, run
`node tooling/asset-pipeline/render-scene-previews.mjs` against the local preview, then
rebuild the website. It captures the actual settled stage cameras at 576×384 for regular
cards and 512×384 for the overview's 4:3 cards. The overlay capture keeps the caption's
space but omits its gradient and text. Set `scene.overlayShift` to keep the crop fixed
when the caption wraps, or omit it for automatic framing based on caption height. The scene
defines `fallbackImage` and an optional `darkFallbackImage` selected by the surrounding
PageShell theme. The poster fades over the first live frame unless reduced motion is enabled.
The full hero overrides it with the original wide image
and retains the separate portrait image.

The browser cases in `tests/apps/showcase-scenes.app.ts` cover mixed cards and the carousel,
both caption placements, font scaling and independent actions, native fallback navigation,
keyboard activation, focus and History, interruption, a resize during the Workbench flight,
failed assets, simulated tilt, reduced motion and a product round trip in each collection.
With the preview servers stopped, build all apps with `npm run build:apps`, set
`SPATIAL_GPU=1` and `SPATIAL_E2E_CHANNEL=chrome` in a WebGPU-capable environment and
run `npm run test:apps -- showcase-scenes.app.ts showcase-environment.app.ts showcase-segments.app.ts`.
The fallback test also runs without SPATIAL_GPU.

Local visual checks used the installed Chrome with WebGPU enabled. Desktop captures covered
both overlay tones, object framing and the mixed carousel. In an emulated 390×844 portrait
viewport, only two preview outputs were active initially, at 368×240. The Consumer card
opened into the portrait hero with the same four products. Device orientation was simulated.
Physical handset performance, sensor jitter and permission prompts need real-device testing.

## Local WebGPU profile

Headless Chrome 158.0.8127.108 on Windows, Intel gen-11 WebGPU, 1440×900, DPR 1,
built website over loopback. The stage controller was enabled only for the live measurements.
The five 448×304 preview buffers held Consumer, Workbench, Industrial, Exclusive and Playground.
A cold visit reported 9,956,167 transferred resource bytes, down 60.2% from
24,996,275 on the initial live overview. Resource Timing totals include other page assets.
They depend on cache state and the number of visible cards. The five packed panoramas
total 923,222 bytes. The maximum measured difference in channel energy was below 0.85%.
This is lossy encoding. The energy comparison checks illumination, not per-pixel equality.

Across the next 1.5 seconds the number of preview submissions stayed at
5 / 5 / 6 / 6 / 6. Moving between cards can now affect neighbors within the approach
distance. Simulated tilt updates all visible cameras. A desktop fit probe measured 19%
more scale for all eight Workbench cards and 16.4–19% for the consumer electronics and
most of the item range. The tall shelving unit reached 9.8% before the rotation envelope
limited its size.

| Activity | Samples | Event to first observed flight (ms) | Observed span (ms) | Median / p95 / max interval (ms) |
| --- | ---: | ---: | ---: | ---: |
| Hover and settle | 80 | — | 1340 | 17 / 20 / 38 |
| Simulated tilt and settle | 79 | — | 1500 | 17 / 29 / 44 |
| Entry 1 | 27 | 267 | 425 | 17 / 21 / 29 |
| Return 1 | 28 | 328 | 443 | 17 / 19 / 19 |
| Entry 2 | 27 | 223 | 417 | 17 / 22 / 27 |
| Return 2 | 28 | 80 | 435 | 17 / 18 / 19 |
| Entry 3 | 26 | 155 | 414 | 17 / 19 / 32 |
| Return 3 | 28 | 56 | 436 | 17 / 18 / 18 |

Intervals use performance.now() in requestAnimationFrame callbacks while the retained
canvas is attached. Entry starts at click and return at popstate. These include the
router's work and main-thread stalls. They do not measure GPU completion. The earlier
entry profile on the same machine recorded 204 / 184 / 245 ms to the first frame and
126 / 28 / 144 ms p95 frame intervals. Earlier tests with only main-thread positioning
included a 420 ms frame gap and a 1,361 ms return span under load. This prompted the
switch to compositor movement and its shared clock. Load varied across runs, so these
measurements do not isolate the effect of any single change. A busy router can still
delay the first frame, and the compositor cannot generate missing camera samples.
Three rounds illustrate variability and cannot guarantee smoothness on other hardware.

| Sample | Previews | DOM canvases | Stage targets | Active model instances / leases | Resource entries / idle entries | Estimated model bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Settled overview | 5 | 8 | 14 | 22 / 18 | 18 / 0 | 86,199,469 |
| Hero 1 | 0 | 4 | 11 | 8 / 5 | 14 / 6 | 199,420,080 |
| Overview after return 1 | 5 | 8 | 14 | 22 / 18 | 22 / 2 | 224,107,911 |
| Hero 2 | 0 | 4 | 11 | 8 / 5 | 13 / 5 | 195,150,662 |
| Overview after return 2 | 5 | 8 | 14 | 22 / 18 | 22 / 2 | 224,107,911 |
| Hero 3 | 0 | 4 | 11 | 8 / 5 | 13 / 5 | 195,150,662 |
| Overview after return 3 | 5 | 8 | 14 | 22 / 18 | 22 / 2 | 224,107,911 |

The selected scene keeps its refined models when returning to the overview. Stage target
counts exclude preview outputs. Asset estimates exclude browser and driver overhead,
private GPU allocations and some environment targets.

### Hall motion check

Run `node scripts/profile-hall-motion.mjs` against the same preview. The probe samples
18 settled poses at equal horizontal pointer increments and measures the absolute second
difference of 8-bit luminance in the top 72 px of the Industrial card, excluding the rim.
With the same hall, lighting and input, changing only the distant-room sampling size from
90×61 to 288×195 lowered the mean from 2.53 to 1.14. The share of samples over eight
levels dropped from 6.26% to 0.83% across 481,536 samples. This is a relative indicator
of luminance instability. Real moving contours contribute to it as well.

## Scene cards in beta.25

The comparison uses the modelled rooms at `2bd8383` and the optimized build at
`3ec8a3d`. Chrome used WebGPU at 1440 × 900, DPR 1, with a new browser context per
run. Both prerendered showcase routes were served locally without HTTP compression.
Each row reports the median per version, with the versions interleaved. The five
cards used the same pointer and synthetic device-orientation sequence.

| Metric | Before | After |
| --- | ---: | ---: |
| Encoded subresources, excluding the HTML document | 11.73 MB | 8.31 MB |
| First card live, five runs | 3.23 s | 3.15 s |
| All five live, five runs | 4.43 s | 3.80 s |
| Long-task time above 50 ms through readiness | 2.13 s | 1.59 s |
| All five live at 15 Mbit/s, 50 ms latency, three runs | 9.31 s | 7.34 s |
| Pointer motion, animation frames per second | 44 | 45 |
| Simulated tilt, animation frames per second | 33 | 33 |

Readiness means the first frame was submitted for each visible card. It excludes
time waiting for GPU completion. The primary gains are lower transfer and less
main-thread work during startup. The frame-rate difference falls within normal
run-to-run variation. For a fresh measurement, run `node scripts/profile-scene-previews.mjs`
against the local website preview. The server's HTTP compression affects byte totals.
