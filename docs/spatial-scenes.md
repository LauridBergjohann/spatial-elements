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
