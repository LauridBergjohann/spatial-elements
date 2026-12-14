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
  pitch and roll, including simultaneous mouse and sensor motion. The orbit for an object is independent
  of the scene's positioned camera. Below is the default, with square/contain media as in earlier releases.
  Overlay reserves the lower part of the view for a scrollable Page Sections caption and actions.
- A scene uses one independently retained CanvasTarget, camera and placement tree. IntersectionObserver
  admits visible views to the existing stage RAF. Invisible views stop drawing immediately and release
  after 1.2 seconds. Route removal releases them immediately unless the view is moving into the hero.
  Background tabs use the stage visibility guard. Preview size is quantized in 16-pixel steps around
  a 245,760-pixel budget. The main scene pass uses the same authored product LOD as the hero to avoid
  a geometry swap. The hall also uses the existing distant-room capture and separable blur passes.
  Shadow maps update with placement changes. The product sweep and picking only run in the full hero.
- A same-origin native link supplies the concrete source to the existing navigation bridge at capture.
  The live canvas moves outside the outgoing page. The stage freezes input and only adopts a registered
  scene with matching identity, environment, lens, placement and model sources. The flight follows the
  actual target bounds with a continuous portrait mix and a small dolly. It renders at the current CSS
  aspect while quantizing backing allocation. The destination binds input after the final handoff.
  The source expires if a compatible target never registers. Navigation never waits for preview assets.
  History restores scroll, focus and carousel selection normally. Product transitions use the existing
  geometry and shared-environment handoff.

## Browser checks and measurement procedure

Build with `npm run build:website` and start `npm run preview:website`. Run
`node scripts/profile-scene-previews.mjs` in another terminal. It opens a fresh browser
context with the stage test controller, samples five live views on /showcase/, then navigates
to Consumer and back three times. It requires Chrome with WebGPU. The default origin
is http://127.0.0.1:4175. Use SPATIAL_PREVIEW_ORIGIN to point at another local preview.

To reproduce the five 3:2 loading and non-WebGPU posters, run
`node tooling/asset-pipeline/render-scene-previews.mjs` against the local preview, then
rebuild the website. It captures the actual settled stage cameras at 576×384. The scene
defines this default fallback. The full hero overrides it with the original wide image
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
With the new 3:2 posters, the cold page reported 24,996,275 transferred resource bytes,
down from 25,423,624 with wide hero posters and up from 3,875,123 for the static overview. This is a material cost of loading the authored environments and detailed models.
Resource Timing totals include other page assets and depend on caching and viewport visibility.

Each view rendered once before sampling. The next 1.5 seconds added zero preview passes,
with no pending stage frame at either sample. Hover added 54 passes to Consumer alone,
then 24 on its return to neutral. A simulated tilt sequence of 36 events updated all five
views 24 times each. These counters count scene submissions. A changed Industrial camera
also captures the distant room and runs two blur passes, using 20% scale capped at 384 pixels
on the long edge before padding.

| Activity | Samples | Click to first observed flight (ms) | Observed span (ms) | Median / p95 / max interval (ms) |
| --- | ---: | ---: | ---: | ---: |
| Hover and settle | 81 | — | 1380 | 17 / 23 / 31 |
| Simulated tilt and settle | 78 | — | 1671 | 17 / 37 / 46 |
| Consumer, first entry | 18 | 204 | 498 | 21 / 126 / 126 |
| Second entry | 25 | 184 | 419 | 17 / 28 / 29 |
| Third entry | 18 | 245 | 556 | 22 / 144 / 144 |

Intervals use performance.now() in requestAnimationFrame callbacks. They include main-thread
stalls and do not measure GPU completion or guarantee a frame rate. The flight window covers
only samples with the retained canvas attached, so it can be shorter than the 440 ms camera
timeline. Two earlier fresh contexts with wide fallback posters measured 331 / 124 / 118 ms and
214 / 157 / 222 ms from click to flight. Both first and repeat entries can still hitch.
In the final run, 20 / 31 / 30 ms elapsed up to the navigation callback, 10 / 13 / 13 ms in
source capture and 174 / 140 / 201 ms from capture to first observed frame, including route commit
and destination binding. Components are rounded independently.

| Sample | Previews | DOM canvases | Stage targets | Active model instances / leases | Resource entries / idle entries | Estimated model bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Settled overview | 5 | 8 | 14 | 22 / 18 | 22 / 0 | 359,655,046 |
| Consumer on each round | 0 | 4 | 11 | 8 / 5 | 13 / 5 | 213,837,386 |
| Overview after each return | 5 | 8 | 14 | 22 / 18 | 24 / 2 | 377,163,610 |

Two idle cache entries accounted for the 17,508,564-byte increase on the first return.
Counts stayed flat across the next two returns. Stage targets are the existing stage inventory,
with preview outputs counted separately. Asset estimates exclude browser and driver overhead,
private GPU allocations and some environment targets. Three visits cannot exclude longer-term leaks.
