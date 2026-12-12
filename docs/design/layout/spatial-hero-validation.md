# Spatial hero: implementation and validation

Date: 2026-12-12. Branch: `feat/spatial-hero-section`.

## Architecture and scope

This report covers the initial `SpatialHeroSection` on `/showcase/playground/`. The [showcase scene report](./showcase-heroes.md) covers the four additional segments. Its existing cards and explanatory sections remain available. No npm release or merge is part of this change.

The section owns semantic HTML, a stable document placeholder and a viewport-sized visual surface. The shared scroll-frame service supplies native scroll progress directly, with no second easing clock. In enhanced mode the surface compensates the virtual document translation while the hero collapses. At full collapse the same surface moves to the fixed stage overlay, where CSS centers the title without further scroll-driven style updates. The main navigation retains its current short sticky range. A single H1 remains horizontally centered throughout the transition. The final header is 80 CSS pixels tall. The entire surface returns to the top, with a native keyboard control behind the selectable title. The Lucide down chevron uses the carousel’s 44px target and transparent resting state.

The section accepts `overlayTone` with `dark` as its default. Light and dark pair the theme’s standard surface and ink in opposite orders. The Playground uses `auto` to follow the shell theme. The expanded shade ends at 58% of the hero height, leaving the foreground wood untouched. At full collapse the scene is hidden behind the solid theme surface and the header uses the detail dock's shadow recipe. Programmatic focus on the heading remains available without the control outline. Keyboard actions retain their focus indicators. The hero publishes its visible lower edge with the stage frame. The catalog culls covered cards and applies a scissor rectangle to the remaining card batch, including scaled transition targets. Carousel clips intersect the same boundary. The independent moving model keeps its own projection during handoff.

`StageExperience` owns `SpatialHeroScene`, using the existing WebGPU renderer, frame scheduler, model asset manager and HDR environment cache. A CanvasTarget provides a separately clipped DOM output, not an additional renderer. Its full hero buffer keeps a constant size throughout scrolling. The existing renderer resolution budget is complemented by a hero cap of DPR 1 and 2,073,600 pixels. Model geometry is instanced from the same cached high resources used by detail pages. Directional shadows update on composition changes; small static contact patches supplement diffuse HDR lighting. On navigation from the table, one scene keeps its leases, instances, materials, textures and last camera offset for the detail round trip. The canvas binding, model links, observers and input subscriptions are released on unmount. A different configuration, unrelated page or stage teardown evicts the retained scene.

The reusable authoring types are `SpatialEnvironment`, `SpatialHeroScene`, `SpatialHeroElement`, `SpatialHeroPose`, `SpatialHeroCamera`, `SpatialHeroScrollHeader` and `SpatialHeroSectionOptions`. The component accepts section metadata, title/eyebrow/description, actions and brand snippets, CSS height, fallback images, environment, placed elements, desktop/portrait/compact cameras and scroll-header options. Public usage and generated API tables live in the website documentation at `/docs/sections/hero/` and `/docs/reference/`.

## Interaction and model handoff

A projected bounding box rejects pointer misses before exact mesh picking. The catalog outline pass uses the active brand color and a cropped reusable mask. Each car also has a native link, which anchors the Page Sections tooltip on hover and keyboard focus. Touch drags and cancelled gestures do not navigate.

The camera moves by at most 2.6% of its target distance horizontally and 1.4% vertically. It settles with an 85 ms time constant. On pointer exit the last rendered offset is retained indefinitely. A smoothstep weight fades the offset between 5% and 60% scroll progress while the base pose continues along the authored path. Mouse and device tilt share this limit. Tilt uses the existing permission, orientation, scroll suppression and filtering code. Reduced motion keeps the camera still. Pointer and tilt updates use the stage scheduler and can redraw the hero independently of the rest of the stage.

The visible hero contributes a geometry endpoint to CatalogTransition. The foreground capture owns the selected instance and pins its environment while the rest of the outgoing table is frozen once. Forward and return motion use the submitted model and camera projections. Only one owner displays the car during the flight. History restoration to the compact header continues to use the grid card. Reduced motion, missing geometry and unsupported rendering use native navigation.

## Transition performance

The original critical path included a recursive copy of every computed CSS property for the outgoing page, a synchronous canvas copy, route mounting, repeated texture uploads, GPU queue completion and an extra reveal interval. Chrome CPU profiles showed style serialization dominating the outgoing copy. The returning model also blended two representations while repeatedly redrawing the entire stage.

The table now preloads the detail route and assets on hover or keyboard focus. The transfer starts in the navigation start hook. It fits the first projection from the authored frame, or reuses the most recent matching endpoint on history navigation. A preloaded route gets one paint opportunity, bounded at 64 ms and shared with route loading. The router never waits for the full flight. During synchronous layout the browser compositor moves the isolated WebGPU output while the stage continues to own the 3D pose. The converging animation incorporates the compositor transform and uses the actual restored camera. The temporary output is released on handoff or cancellation.

Only the outgoing section boundaries need an inherited style snapshot. The table transfers its live canvas to the decorative copy. A stationary background and foreground-only motion avoid running panel measurements, scene rendering and postprocessing every frame. The crossfade and geometry share one playback interval. Lazy refinement and scroll variants can continue after ownership returns to the destination.

Summary docking and model visibility are evaluated separately. A fixed side pane or visible split slot keeps the large model even when the summary is docked. Full-width reading content at the focus line or an offscreen compact slot selects the dock. The decision uses the existing section frame. A partial build can complete on the retained instance during its return to the table.

### Measurements

Run `node scripts/profile-hero-transition.mjs` against the website production preview on port 4175. Set `HERO_URL` to change the origin. `ROUNDS` defaults to three and `CAR` selects the zero-based model. The JSON report includes route timing, main-thread long tasks and samples from the stage test controller. The first moving sample starts at the model link activation or browser popstate and ends at the first animation callback reporting an in-flight model. End time includes the final handoff to the mounted destination. These measures exclude pointer travel, hover time and later background refinement.

Headless Chrome on Windows with WebGPU, 1440 × 900, Micro model, same production scenario before and after the changes. The first round started in a fresh browser with the table ready. The remaining two rounds reused the same tab. All values are milliseconds.

| Navigation | First motion before | First motion after | Handoff before | Handoff after |
| --- | ---: | ---: | ---: | ---: |
| First detail | 3362 | 184 | 5607 | 1789 |
| First return | 3148 | 51 | 4142 | 1056 |
| Repeat detail | 1453–1997 | 107–160 | 2391–3107 | 724–859 |
| Repeat return | 2905–3199 | 30–38 | 3911–4246 | 653–842 |

The sample is small and machine-specific. Main-thread callbacks still had gaps during route work, up to 278 ms forward and 378 ms back on the warm visits. A separate Chrome screencast showed the compositor moving the model while those callbacks were blocked. A JavaScript sample is neither a display timestamp nor proof of a fixed frame rate. The first mount and GPU preparation remain the largest sources of variability.

## Assets

All runtime files live in `apps/website/static/assets/playground/hero/`. The package contains no room assets. The two posters are captured from the actual scene without navigation or text, using `node scripts/profile-spatial-hero.mjs --posters` against a running website.

| File | Bytes | Provenance |
| --- | ---: | --- |
| `room.hdr` | 1,538,903 | Poly Haven **Lythwood Lounge**, Greg Zaal, original 1K HDR, CC0 |
| `wood.webp` | 475,540 | Poly Haven **Oak Veneer 01**, Jenelle van Heerden, 2K diffuse, WebP quality 83, CC0 |
| `wood-normal.webp` | 68,078 | Same scan, OpenGL normal map, 1K WebP quality 92 |
| `wood-roughness.webp` | 164,440 | Same scan, roughness map, 1K WebP quality 65 |
| `desktop.webp` | 101,434 | Actual 1440 × 900 hero render, WebP quality 88 |
| `portrait.webp` | 36,794 | Actual 390 × 844 hero render, WebP quality 88 |
| **Environment and both posters** | **2,385,189** | **2.39 MB**, excluding existing police-car models |

Sources and licenses are documented in the existing Playground credits and its linked `hero/credits.txt`. The three maps share one UV layout on the tabletop. Only the base color is sampled as sRGB. The OpenGL normal map uses a scale of 0.55 and the roughness map is multiplied by 0.61. The visible room’s cached HDR lights the oak at 0.32 intensity without an additional reflection pass. The three maps total 708,058 bytes, about 661 kB more than the previous single map. Their uncompressed GPU storage is approximately 32 MiB with RGBA8 and mipmaps. The existing brick-studio HDR supplies neutral lighting and reflections in both the hero and detail view. A cool white key and a weaker fill illuminate the cars. The lounge panorama was chosen after reviewing Glasshouse Interior and Poly Haven Studio, which depict a bedroom and an office respectively. The room is a photographed panoramic background; the tabletop and cars are real geometry. The three cars keep their authored size relationships and use separate portrait placements.

## Checks

- Core and SvelteKit package builds; website production build and prerender.
- Core, SvelteKit and website type checks; application formatting, layout token generation and package boundaries.
- Generated API reference verification and 12,074 built internal links; 27 documentation examples compile.
- Unit tests cover scroll bounds, arbitrary intermediate progress, reversibility, short viewport edges, shared asset reuse and disposal before asynchronous asset completion. Existing stage scheduling tests remain passing.
- The focused suite covers the stage, scheduling, orientation, geometry transitions and asset lifetime, including cancellation before the source unmounts. Clipping tests cover the full-size viewport, fully occluded geometry, the scaled fade buffer and scissor restoration. An additional test checks surface color spaces, map alignment and disposal. All 1,373 core tests passed, including visibility, partial-build transfer, scene reuse and compositor rebasing.
- `tests/apps/showcase-hero.app.ts`: desktop 1440 × 900 and portrait 390 × 844, each in light and dark mode. Checks 0%, 25%, 50%, 75% and 100% progress, the same H1 node, centered title bounds, visual height, menu exit, reverse scrolling, back-to-top, resize/orientation and no horizontal overflow.
- At 1920 × 620, a pixel test compares the header with and without the foreground canvas while cards intersect the boundary. Pixels inside the top 80px must match exactly, and the 90px directly below must differ. The test also checks text selection, chevron interaction and return from the right edge.
- The WebGPU test checks geometry picking, the outline pass, tooltip content and dismissal, camera response to pointer and synthetic device tilt, and reduced motion. It verifies intermediate submitted frames in both directions and release of the retained model. Drag, pointer cancellation and vertical touch scrolling leave the user on the current page.
- No-WebGPU runs verify real poster loading, keyboard activation, history/scroll restoration, reduced-motion typography and no rendering-engine request.
- The pre-existing `Brick Playground has three local models, detail metadata and an accessible poster fallback` regression passes for all three existing detail pages.

Eight browser tests passed with WebGPU. Five passed with WebGPU disabled, with the three GPU-specific checks skipped. History navigation was checked from assembly step 4 and from the full-width design notes, including restoring the original scroll position and disposing of the temporary motion layer. Additional checks confirmed that each overlay tone resolves to the intended theme colors in both modes and selecting the compact title preserves the scroll position.

Screenshots for all 20 requested combinations are generated by the WebGPU run; another 20 cover the HTML fallback. The local run stores these in `.artifacts/hero/screenshots/` and `.artifacts/hero/fallback/`. The normal application test runner stores equivalent files in its configured output directory. Visual review confirmed the full scene, continuous crop/blur/darkening, retained centered title, and the menu leaving the viewport. The room and car composition intentionally differ from the illustrative brick landmarks in the references.

## Measured performance

Raw data is retained in [spatial-hero-profile.json](spatial-hero-profile.json). Reproduce with `node scripts/profile-spatial-hero.mjs` against a production website preview (`HERO_URL` overrides the default localhost port 4175).

Environment: headless installed Chrome, Windows, Intel Gen-11 adapter, DPR 1. Each sample scrolls through 60 requestAnimationFrame steps after initial asset readiness. These are **whole-page wall-clock frame intervals**, including the existing catalog below the hero, not isolated GPU timings or a sustained FPS claim. This is a local single-run measurement, not a mobile-device benchmark.

| Measurement | Desktop | Portrait |
| --- | ---: | ---: |
| Canvas buffer | 1440 × 900 | 390 × 844 |
| Hero passes at initial readiness | 1 | 1 |
| Hero passes immediately before scrolling | 22 | 1 |
| Hero passes after complete scroll | 81 | 1 |
| Hero passes after a further idle second | 81 | 1 |
| Frame interval median | 33.4 ms | 16.7 ms |
| Frame interval p95 | 99.6 ms | 33.4 ms |
| Maximum sampled interval | 216.6 ms | 150.0 ms |
| CDP task duration during sampled phase | 1.994 s | 1.055 s |
| CDP script duration during sampled phase | 1.371 s | 0.557 s |
| CDP layout count | 64 | 63 |

The desktop scenario moves the pointer over the Micro model, waits for the tooltip, then moves away before the scroll sample. While hovering after camera settling, the render counter stayed at 21 and the outline counter at 20 for a further second. The portrait scenario uses a stationary camera.

There are no additional hero renders while reading the compact header. Portrait and reduced-motion rendering reuse the initial scene pixels throughout the transition. Desktop renders the configured subtle camera movement; the CanvasTarget does not resize during scroll. Existing stage render-target statistics are included in the raw report, but they do not inventory the hero's implicit canvas attachments or directional shadow textures.

## Limits and follow-up opportunities

- A panorama cannot reproduce translational parallax of a fully modelled room. Camera movement therefore stays small. This is a functional photographed-room composition, not a claim of matching the reference render's cinematic lighting quality.
- The measured p95 intervals show occasional stalls. No 60-FPS guarantee is made. Without parallax input or a configured compact camera, scrolling can reuse the initial desktop scene pixels.
- Native phone hardware and Safari were not available for this validation; mobile interaction was checked through Chrome viewport and touch emulation.
