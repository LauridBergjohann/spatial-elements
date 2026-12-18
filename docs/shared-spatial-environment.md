# Shared spatial environments

The detail element owns its final scene. A catalog occurrence only chooses the way in and the return destination. See [the showcase definitions](../apps/website/src/lib/showcase/environments.ts) and [the Svelte example](../apps/website/src/routes/docs/sections/hero/+page.svelte).

## Authoring

```ts
import type {
  SpatialElementData, SpatialEnvironment, SpatialPlacement
} from '@spatial-elements/core'

function onWorkbench(tool: SpatialElementData, workbench: SpatialEnvironment) {
  const placement = {
    position: [0.27, 0, 0.065],
    rotation: [Math.PI / 2, 0, -0.36],
    restOnSurface: true
  } satisfies SpatialPlacement

  const element = {
    ...tool,
    environment: workbench,
    environmentOptions: {
      placement,
      surfaceVisibility: 'auto',
      splitSections: 'isolate'
    }
  } satisfies SpatialElementData

  return { element, placement }
}
```

Pass the same environment to the hero and spread the returned placement onto its matching hero item. Keep links, labels and components out of the placement. Positions use authored scene units. Contact triples are `[x, z, diameter]` in model-frame units. Rotations use radians. The optional `portrait` pose overrides individual pose fields. Use `contacts: []` to suppress automatic contact patches. Mark an accessory with `objects[].spatialElementId` to associate it with just one product.

Leave `environment` out to retain the original detail background, tint, blur and lighting. Keep the required element `hdr` for compatibility and list views. Product lighting on detail uses `environment.hdr ?? element.hdr`. The room can have a separate panorama or flat image. For a modelled interior, mark the walls, floor and ceiling with `layer: 'room'` and configure `depthOfField`. The Playground keeps its living room visible below the tabletop while the oak frame fades with the surface. The brick studio HDR still lights the cars. Changing the theme changes the neutral backdrop without replacing the authored room.

| Option | Effect |
| --- | --- |
| `surfaceVisibility: 'auto'` (default) | Fade the support and contacts as the resolved view approaches grazing incidence, starting near 15°. Clear the view below the tabletop. |
| `'always'` / `'hidden'` | Override the orbit rule. Split progress and valid ground coverage still apply. |
| `fadeBackgroundWithSurface: true` | Fade the room with the tabletop at low angles while retaining lighting. Defaults to false. |
| `splitSections: 'keep'` (default) | Keep the surrounding scene throughout the story. |
| `'background'` | Fade support, owned props and receiver shadows on the first split approach. Keep the room. |
| `'isolate'` | Reveal the theme background on that approach. Keep the product lighting and reflections. |

The first story segment drives the fade. All subsequent stations hold the final value until the return to overview. The projected floor has a separate confidence factor using eye height, lateral displacement, distance and elevation relative to the photographed hall. As the projection loses validity, a softer mip of the same cubemap keeps the hall aligned without projecting a second floor. At extreme angles and underneath, the view fades to neutral.

| Showcase | Products | Mode |
| --- | --- | --- |
| Playground | Micro, Medi and Maxi | keep |
| Workbench | Eight tools and sets including Zyklop Speed and Kraftform Kompakt | isolate |
| Consumer | Four Logitech products, with the stand exclusive to Brio | background |
| Exclusive | Chronograph with studio lighting. The lined tray fades out on the way to detail. | background |
| Industrial | Shelving, workstation, assembly table and impact protector | isolate |

Playground, Workbench and Industrial turn on `fadeBackgroundWithSurface`. Exclusive uses `surfaceVisibility: 'hidden'` with its original studio HDR, intensity 0.5 and exposure 1.15.

## Theme variants

The shell supplies the resolved light or dark mode through `data-ps-theme`. When the website preference is `system`, the shell follows the OS. The renderer never infers a theme from device settings. Store the variants on the shared environment so that cards, the hero, flights and direct detail visits agree.

```ts
const hall: SpatialEnvironment = {
  intensity: 0.53,
  surface: { kind: 'floor', size: [30, 48], color: '#c6dffa', roughness: 0.55 },
  lights: [{ position: [-2.45, 10, 1.275], intensity: 1.22 }],
  themes: {
    light: { intensity: 0.62 },
    dark: {
      intensity: 0.45, surface: { color: '#48535e' },
      roomMaterials: { Clerestory: { color: '#5a6064' } },
      taskLights: true
    }
  }
}
```

Each variant inherits directly from the base. Missing light uses the base unchanged. Missing dark retains the legacy `darkLightIntensity` and `darkBackgroundIntensity` multipliers once. An explicit dark variant, including `{}`, bypasses both multipliers. Zero and false are valid settings. A supplied `lights` list replaces the entire list, including `[]` to remove it. Surface and baked-light values merge by field. A room finish replaces the entry for that named unlit GLB material. Its colour and intensity multiply the original colour on a world-owned material clone. Texture ownership stays with the asset cache. A mode change updates the live rig, reuses all geometry and maps and invalidates the static room capture once. Set `darkFallbackImage` and optionally `darkPortraitFallbackImage` on the hero for matching initial posters.

## Industrial assets

A 30 × 48 m hall encloses the same lens in both modes. The HDR supplies ambient light and reflections. A perspective-free elevation in `tooling/asset-pipeline/assembly-window-wall.webp` covers the six-metre bays. Four unlit material groups separate the structure, glazing, lower walls and LED rails. The optional `groundProjection.wallRadius` remains available for panoramic environments.

The distant room uses the existing multisampled depth capture and separable blur. A copy of the floor shares geometry and texture nodes with the sharp slab. View-space distance blends the two between `near` and `far`. Products and attached accessories stay sharp. The room reuses the filtered capture while lighting, camera, projection, target size and floor visibility stay fixed.

The linear floor map packs diffuse daylight and fine surface variation in red, light pools in green, a soft window profile around the perimeter in blue and inverse stripe coverage in alpha. Opposite pedestrian doors define the axes of two 1.7 m wide paths. The paint stops at the crossing. The loading gates stay clear. Both palettes share the same masks and grain. The pigment receives local light through the slab's diffuse term. The yellow lines never contribute emission.

For this floor, set `surface.bakedLight.wallReflection` to a linear-light tint expressed as an sRGB colour string in each theme. The reflected ray meets the nearest side of the slab in its own coordinates. A filtered read of the blue channel there gives the intensity of the corresponding window bay. A broad vertical falloff and grazing-angle weight soften the result. Leave `segmented` unset because that option reserves blue for a different mask. The wall profile uses the same lamp height as the ceiling reflections.

The light pools sit directly beneath the ceiling fixtures. On a flat floor, `surface.bakedLight.reflectionHeight` places a virtual plane at the height of the diffusers above the slab (5.865 m here). A second filtered read of the same green channel approximates their reflections as the eye moves. The reflections fade near the walls and when looking down. Omit the height or set it to zero to keep only the diffuse lighting. No additional render target is needed. A placement's `taskLight` supplies an emitter and a single bounded, shadowless spot in normalized product coordinates. The soft edge around the diffuser costs one small depth-tested quad when visible. The fixture follows the owner through the sibling dissolve and stays out of picking and fitting.

Regenerate from the repository root in this order.

1. Run `node tooling/asset-pipeline/industrial-studio.mjs` after editing the lighting HDR shared by the item products. Run `node tooling/asset-pipeline/build-industrial-hall.mjs` and `node tooling/asset-pipeline/build-preview-maps.mjs assembly-floor` after architectural or floor changes. Update the hall resource revision when replacing the GLB.
2. Run `node tooling/asset-pipeline/bake-hall-shadows.mjs` after product geometry, yaw or key direction changes. The script integrates an area light and distance-weighted ambient occlusion over 196 samples each, using the high-resolution meshes and their asset transforms. Only the fixed frame contributes during staged assembly. Each product owns one of four 896 px atlas tiles. Both themes share the same key direction and masks. Translation, uniform scale and visibility follow the owner. Keep yaw, tile order and bounds aligned with `environments.ts`. Animated products without a fixed base can omit `shadowTile`.
3. Run `npm run build:website` and serve the production website on port 4175. Run `node tooling/asset-pipeline/render-showcase-heroes.mjs industrial` and `node tooling/asset-pipeline/render-scene-previews.mjs industrial`, then rebuild to include the new posters.
4. Run `node scripts/profile-industrial.mjs before` and repeat with `after` against the respective production builds. Set `HERO_URL` to change the origin. The script records screenshots and JSON in `.artifacts` using Chrome WebGPU, a 1895 × 900 viewport (600 px hero) and 390 × 844 mobile emulation at DPR 1. Desktop frame times use 35 warm-up frames and 120 pointer samples. GPU counters track texture creations minus explicit destroys and render attachments including mipmap generation. Asset bytes use Resource Timing for `/assets/` before hover. For a repeatable camera path without pointer hover, use `node scripts/profile-industrial.mjs after orbit`. This records a 1920 × 600 hero at DPR 1, warms up 35 frames, then measures a closed 120-frame yaw and pitch orbit. Repeat on each build and compare the medians of the runs. Use `node scripts/profile-industrial.mjs control quick workbench` to capture a scene without overrides.

The Workbench composition uses display scales for the open case (0.94), Zyklop Speed (1.38) and Joker (1.29). The extended Kraftform Kompakt 20 keeps its native scale. Both portrait and landscape share these proportions and use separate positions for readability.

Small item parts and Wurm devices retain their existing detail presentation. The mapping is explicit and independent of carousel order.

## Rendering and lifetime

- The SvelteKit stage passes the scene and placement through the page signature. Model preparation uses the effective lighting HDR. Only an intended detail page is prefetched. The renderer-scoped `SpatialEnvironmentWorld` cache keys the full sorted environment data, including textures, projection, lights and props. The hero, prefetch, flight and detail hold independent leases. They share the environment cache, asset manager and support geometry. Cold direct requests omit unrelated accessories. The last lease releases textures, materials, shadow maps and instances. A late load cannot mount a disposed world.
- The normalized product stays the reference for interaction, fit, picking, story focus, assembly, inspection and the minimap. For rendering, `placedFrame` cancels the baked presentation rotation once and uses the full asset bounds for rest height. Tilted products refine their support point against vertices. `worldCamera` maps the resolved detail eye through the inverse product frame and the authored placement, preserving the off-axis projection. The original model parent, matrices and renderer state are restored after the pass.
- A full scene draws together. During partial visibility the support and background are composed before drawing the product with clean depth. At zero coverage the support is excluded. Shadow updates follow caster changes. Each caster set in the sibling dissolve can reuse its own depth map while the eye moves. The auxiliary lights and composition target belong to the flight. External controls still request frames, while a sub-pixel rounding loop at the orbit limit can settle.
- The active catalog occurrence determines the source. A hero flight checks the product, resolved geometry, model settings, environment and placement. A hero that uses the detailed model for both levels can share the detail view if the detailed resource, revisions and coordinate frame match. The flight holds the submitted pose while the route binds and prepares the sibling dissolve. Once the destination is measured, one clock drives the camera arc, logarithmic dolly and page reveal. The selected product, room and reflections are rendered live. During the sibling dissolve two live views share the moving eye. One contains the siblings and their shadows. The reverse route starts from the actual detail pose. The last portion of a return from below restores the table only after crossing the support plane.
- Cards and carousel items use their existing captures, text movement and reveal. The product takes over its contact on landing. A cold environment can fade in once ready. A direct URL uses the normal stage and section state. Reduced motion skips the live camera move. Dock returns, incompatible sources, cancellation and unavailable assets use the existing handoff or static fallback.

## Browser and performance checks

For a production preview on port 4175, run these from the repository root in PowerShell.

```powershell
$env:SPATIAL_E2E_CHANNEL = 'chrome'
$env:SPATIAL_GPU = '1'
npx playwright test tests/apps/showcase-environment.app.ts --config playwright.apps.config.ts
node scripts/profile-shared-environment.mjs after
$env:ONLY = 'brick-police-maxi'
$env:PROFILE_GC = '1'
node scripts/profile-shared-environment.mjs gc
```

Set `HERO_URL` to change the preview origin. The profiler writes screenshots and raw measurements under `.artifacts/environment/<label>/`. Copy the same standalone script into a baseline checkout to make a comparable run. The optional GC pass is separate from the timing series.

To repeat the Industrial orbit after every return, run the following in a fresh shell. The first entry starts at a ready hero. Each round measures entry, 500 ms at rest, the same 20-step orbit, a scroll and a return.

```powershell
$env:ONLY = 'item-shelving'
$env:ROUNDS = '3'
$env:PROFILE_ORBIT = '1'
node scripts/profile-shared-environment.mjs industrial-focus
```

### Industrial lighting and floor acceptance

The baseline was `f99266c`. Production captures at `6075afe` use the same camera, products, UI and outline variant B. The hall is geometry. The camera sees neither a panorama nor a ground projection. The HDR supplies product reflections and ambient light. The explicit dark palette bypasses the fallback dimming used in other rooms. Both modes use exposure 0.93, one tone mapping stage and one output colour conversion.

The original diffuse floor bake varied little in daylight and lacked a view-dependent response to the windows. The strongest reflected pools at night distracted from the fixtures. Comparing illumination first, then material response at the same pose, led to softer pools and a separate window reflection. Reducing the architectural blur radius from 0.0115 to 0.0075 retained the window frames without changing the product reflection filter. Narrower light strips in the HDR give the extrusions clearer edges. The contact shadows still use the shared atlas. The warm lamp, its spill and the workstation shadow disappear with the workstation in the flight to the shelving.

Desktop captures cover the idle hero, hover on all three products, scan, compact header, carousel entry, both detail flights and orbits including views from below in both themes. The two yellow bands remained continuous in all 160 sampled columns to the right of the desk. Their centres moved by at most 0.5 CSS px between themes both at rest and at yaw −0.36, pitch 0.24. The regression test in `tests/apps/showcase-environment.app.ts` allows 1 px for rasterisation. Mobile screenshots used Chrome touch emulation at 390 × 844 and DPR 1. Physical mobile hardware was not tested.

These are mean / standard deviation of weighted sRGB values (0–255, weights 0.2126, 0.7152, 0.0722) in the settled 1920 × 600 hero without hover or scan. The crop bounds are percentages of hero width and height.

| Area (x, y) | Day before | Day after | Night before | Night after |
| --- | ---: | ---: | ---: | ---: |
| Clear floor (4.5–20%, 72–97%) | 197.2 / 2.5 | 199.3 / 5.2 | 54.6 / 11.6 | 34.6 / 4.7 |
| Window (3.1–17.8%, 21.5–35.4%) | 223.0 / 7.0 | 224.8 / 8.2 | 108.0 / 26.0 | 107.8 / 23.1 |
| Grooved panel (65.4–70.4%, 41.4–59%) | 162.8 / 28.4 | 156.2 / 27.6 | 175.1 / 27.7 | 149.6 / 26.8 |
| Workstation feet (61.3–74.5%, 86.7–91%) | 158.7 / 17.8 | 160.6 / 20.7 | 48.0 / 43.5 | 45.3 / 43.2 |

The two local production builds ran in Chrome 159.0.8154.59 on Windows using Intel Gen11 WebGPU, a 1920 × 900 viewport and DPR 1. Four runs per build and theme alternated in ABBA order twice. Each run warmed up for 35 frames and rendered 120 orbit frames. The table gives the median of each run metric. Frame intervals include browser scheduling. Transfer sums Resource Timing `transferSize` for initial `/assets/` responses before hover.

| Mode | Frame median (ms) | Frame p95 (ms) | Draws / frame | Passes / frame | Initial asset bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Day before | 16.70 | 21.35 | 22 | 5 | 2,260,781 |
| Day after | 16.70 | 18.60 | 22 | 5 | 2,257,539 |
| Night before | 16.70 | 20.30 | 23 | 5 | 2,262,804 |
| Night after | 16.95 | 21.05 | 24 | 5 | 2,258,330 |

The night diffuser adds one draw. Night p95 varied from 19.3 to 31.9 ms before and 19.1 to 30.6 ms after. No orbit allocated textures or issued depth-only passes. Both builds started with 38 tracked textures. After prefetch the new build held 49 textures and four stage render targets through ten switches. Ten rapid switches two animation frames apart also returned a pixel-identical image. No draws occurred over 500 ms at rest. Texture counts track creation and explicit destruction. GPU-only timings and total VRAM were unavailable.

Under heavy concurrent build load the first workstation flight occasionally showed just one camera pose in both builds. With the machine idle, two isolated cold starts and all seven Industrial browser checks passed. The transition logic was left unchanged.

### Industrial hero lighting before the walkway revision

Local production builds on Windows, Chrome 159.0.8154.59 with WebGPU on Intel Gen11. The baseline was `f6ffed4`. The hero measured 1895 × 600 at DPR 1. Each row reports the median of three alternating runs with the pointer path in `scripts/profile-industrial.mjs`. Frame intervals include browser scheduling. Transfer covers the initial `/assets/` responses before any hover.

| Mode | Frame median (ms) | Frame p95 (ms) | Draws / frame | Textures before / after hover | Asset bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Light, baseline | 16.4 | 22.7 | 23.28 | 38 / 49 | 2,650,699 |
| Light, themed | 16.6 | 20.3 | 25.28 | 38 / 49 | 2,293,015 |
| Dark, baseline | 16.6 | 24.7 | 23.28 | 38 / 49 | 2,653,156 |
| Dark, themed | 16.7 | 22.6 | 26.28 | 38 / 49 | 2,294,606 |

Two extra material groups and the night emitter increase draw count. Both builds averaged 6.46 render passes per frame including hover. The new build issued zero depth-only passes during the pointer movement and zero draws in the settled 500 ms interval. All ten theme changes held at 49 WebGPU textures and four stage render targets after prefetch. Individual night p95 measurements varied from 20.6 to 34.3 ms on the baseline and 20.9 to 26.7 ms on the new build.

Desktop and 390 × 844 emulation screenshots cover idle and shelving hover in both modes. Desktop also covers the guard and workstation. Solid contour pixels match `#135a77`. The unthemed Workbench hero matched its baseline pixel for pixel in both modes. These results do not measure performance on physical mobile devices.

### Industrial hall

Local production preview on Windows, headless Chrome 158.0.8127.108 with WebGPU, 1440 × 900, DPR 1. The comparison uses the shelving unit at revision `7f0c54d` and the textured hall with filtered background and static shadows. Each column gives three consecutive rounds in one fresh browser context, in milliseconds. Frame gaps are measured with requestAnimationFrame and include scheduling overhead.

| Measurement | Previous hall | Filtered hall |
| --- | --- | --- |
| Orbit median | 18.1 / 16.6 / 16.6 | 19.2 / 17.2 / 16.9 |
| Orbit p95 | 28.3 / 19.4 / 21.0 | 29.3 / 22.3 / 19.1 |
| Scroll p95 | 65.1 / 37.4 / 33.8 | 96.1 / 48.9 / 42.5 |
| Entry handoff | 1132.6 / 693.5 / 633.7 | 1113.0 / 627.4 / 551.2 |
| Return handoff | 698.2 / 653.1 / 640.1 | 884.3 / 575.6 / 527.2 |

The filtered room adds two small passes per changed eye. It increases the time between frames during some orbits and scrolls. Warm handoffs were shorter here, but the first return took longer. Both versions recorded zero room draws while settled. Dynamic shadow updates on entry dropped from two to zero. The room mesh, floor and shadow textures together grew from 863,464 to 938,420 bytes, excluding the poster and lighting HDR. These short desktop runs do not establish mobile performance.

### Camera flight invariants

- The clicked occurrence owns the navigation through route loading, binding and history return.
  A pending or unavailable hero cannot borrow a card or carousel endpoint for the same product.
- Keep both canonical geometry resources, their revisions, placement and frame stable across
  pages. Use `geometry.preview` for batched cards and `geometry.heroLod` for the live hero.
  Asset selection and flight identity are separate decisions.
- During a compatible move, one camera renders one retained product and world. Prepare more
  detailed geometry outside the moving frames. Check cold entry and repeated back navigation
  in `showcase-environment.app.ts`. A recipe name alone cannot prove that a live flight ran.
- `model.previewMaterialGain` adjusts named materials on private copies for isolated studio
  previews. It must leave the shared asset, hero, detail and other materials unchanged.

### Industrial workstation round trip

Local static build, Chrome WebGPU on Intel Gen11, 1918 × 904 CSS pixels. Start at
`/showcase/industrial/?stage-test=1`, wait for the hero, settle 22 frames, move the
mouse to (1320, 315), click after 135 ms, then use browser Back. Repeat in the same tab.
Sample the stage on every animation frame. Start is the first observed
`data-catalog-transition="animating"` after requesting navigation. Gap is the largest
interval between samples in that phase. Values are milliseconds for one paired run.

| Trip | Start before | Start after | Gap before | Gap after |
| --- | ---: | ---: | ---: | ---: |
| First entry | 901 | 1149 | 610 | 52 |
| First return | 352 | 388 | 578 | 52 |
| Repeat entry | 443 | 350 | 30 | 47 |
| Repeat return | 385 | 425 | 124 | 39 |

The original run had zero live camera samples. All four corrected trips used the
shared world and kept the list at scroll position zero. The first entry still pays
for page binding and GPU preparation. Cold latency and frame intervals vary with
system load. These measurements do not establish a sustained 60 fps.

The static hero draws the 93,165-triangle step model in six material batches instead
of 66 step draws. The detail page keeps the separate steps and the 278,256-triangle
high model. A return from an unfinished build retains the actual step state.

### Original live camera comparison

The local baseline includes the existing outline sweep and mobile fixes (f99f7a2). The comparison uses the live camera build with the idle and shadow optimizations (f0577c6 plus showcase pose and documentation edits), before refining the out-of-range hall fallback and the media subscription lifetime. Windows on a Core i7-1065G7, local production preview, Playwright, headless Chrome 158.0.8127.108, WebGPU, 1440 × 900 CSS pixels, DPR 1. A separate adapter query in the same Chrome configuration reported Intel Gen 11 with no fallback flag. Orientation input was suppressed. The first navigation starts at a ready hero in a fresh browser context. This includes shared assets already on the hero. It does not measure a cold OS cache or a cold direct URL.

### Police Car Maxi

Times in milliseconds. Each cell gives baseline → live. Cold values are the medians of two fresh contexts. Warm values are medians across the remaining nine cycles of the first context. Each run contributes its own median and p95 of requestAnimationFrame gaps.

| Journey | First response | Handoff | Frame median | Frame p95 |
| --- | ---: | ---: | ---: | ---: |
| Cold enter | 198.4 → 242.4 | 1522.2 → 1635.1 | 46.2 → 107 | 563.3 → 644.5 |
| Cold back | 373.9 → 319.3 | 1082.3 → 1538.8 | 54.6 → 134.5 | 314.2 → 333.8 |
| Warm enter | 104.8 → 151.5 | 659.3 → 847.6 | 24.5 → 46.2 | 188.2 → 188 |
| Warm back | 114.3 → 105.3 | 692.2 → 892.8 | 44.5 → 55.6 | 242.9 → 218 |

First response samples the first active capture or live frame after initiating the click or history action. Handoff samples removal of the transition marker. These are proxies for feedback and control return, including Playwright scheduling. They do not measure display latency or GPU execution time. Short transitions have few samples, so a single long frame can dominate p95.

The extra work is visible in the warm frame medians and handoff times. The flight must render the room and temporarily composite two live views. In a separate intermediate series, warm entry and return used medians of six and five shadow invalidations. Reusing the two caster sets brought these to three each. The return frame median changed from 91.3 to 55.6 ms and the handoff from 1128.5 to 892.8 ms. Entry handoff varied from 763.4 to 847.6 ms. These are local observations with scheduler and shader warm-up variance. There is no general speedup claim.

### Passes, interaction and transfer

One orbit drag and one wheel scroll per product in the first context. Frame columns are median / p95 in milliseconds. The stage counter includes the settling period after navigation. Flight draws and shadow updates come from the last observed live frame and are separate from detail stage counts. Shadow updates count invalidated renders, not individual GPU draw calls. The old implementation lacked the new world counters.

| Product | Action | Frame before | Frame live | Stage passes before → live | Detail world passes / shadow updates | Live flight passes / shadow updates |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| brick-police-maxi | enter | 37.1 / 451.2 | 164.4 / 620.2 | 5 → 3 | 4 / 2 | 10 / 3 |
| brick-police-maxi | idle | 16.6 / 17 | 16.7 / 16.9 | 5 → 0 | 0 / 0 | — |
| brick-police-maxi | orbit | 27.2 / 44.4 | 31.2 / 45.3 | 67 → 56 | 56 / 0 | — |
| brick-police-maxi | scroll | 28.1 / 129.8 | 30.6 / 90.8 | 20 → 18 | 18 / 0 | — |
| brick-police-maxi | back | 48.9 / 240.4 | 71.3 / 325.7 | 0 → 0 | — | 12 / 3 |
| zyklop-speed | enter | 40.4 / 386.6 | 98.9 / 523.8 | 5 → 3 | 4 / 2 | 9 / 3 |
| zyklop-speed | idle | 16.7 / 19.5 | 16.7 / 16.9 | 9 → 0 | 0 / 0 | — |
| zyklop-speed | orbit | 20.4 / 30.5 | 17.3 / 29.4 | 43 → 42 | 42 / 0 | — |
| zyklop-speed | scroll | 16.9 / 72.1 | 16.8 / 65.6 | 10 → 9 | 15 / 0 | — |
| zyklop-speed | back | 80.7 / 209.6 | 117.1 / 231.5 | 0 → 0 | — | 10 / 3 |
| tool-check-plus | enter | 36.8 / 490.7 | 52.8 / 381.5 | 5 → 3 | 4 / 2 | 9 / 9 |
| tool-check-plus | idle | 16.7 / 20.1 | 16.7 / 16.9 | 1 → 0 | 0 / 0 | — |
| tool-check-plus | orbit | 17.6 / 28.2 | 17.4 / 24.6 | 46 → 40 | 40 / 0 | — |
| tool-check-plus | scroll | 20.5 / 63.7 | 16.7 / 89.7 | 11 → 10 | 17 / 0 | — |
| tool-check-plus | back | 43.5 / 195.3 | 103.1 / 202.8 | 0 → 0 | — | 10 / 10 |
| item-shelving | enter | 18.9 / 179.9 | 28.5 / 162 | 45 → 4 | 5 / 2 | 15 / 3 |
| item-shelving | idle | 19.5 / 24.9 | 16.7 / 16.9 | 28 → 0 | 0 / 0 | — |
| item-shelving | orbit | 19.7 / 24.5 | 16.8 / 19.5 | 48 → 43 | 68 / 0 | — |
| item-shelving | scroll | 16.7 / 65.3 | 16.7 / 46.4 | 10 → 10 | 20 / 0 | — |
| item-shelving | back | 44.4 / 267.2 | 58.3 / 236.1 | 0 → 0 | — | 20 / 3 |

The idle window is 500 ms after settling for at least 850 ms. All four samples recorded zero extra stage, environment and shadow passes. A second 6.5 s observation of Maxi and the shelf recorded five consecutive unchanged samples at five world draws and two shadow updates each. The original shelf had 28 stage passes in the 500 ms idle window. Orbit without a caster change incurred zero shadow updates.

| First visit | Response before → live (ms) | Handoff before → live (ms) | Cumulative transfer at first detail before → live (bytes) |
| --- | ---: | ---: | ---: |
| brick-police-maxi | 134.4 → 190.3 | 1290.4 → 1621.7 | 9559167 → 9567101 |
| zyklop-speed | 110.8 → 308.3 | 1041.6 → 1675.4 | 11319924 → 11327307 |
| tool-check-plus | 185.5 → 310.2 | 1322.6 → 1507.2 | 11288491 → 11295874 |
| item-shelving | 103 → 97.3 | 835.2 → 853 | 5106382 → 5113765 |

Resource Timing counts are cumulative for the document. Cached resources can report zero. They include scripts, route data and images. Maxi stayed at 9,567,101 transferred bytes across the ten round trips. On every return the asset manager reported six active instances, three active leases, six cached resources and 64,303,952 estimated resident bytes. The tracked target count was three on the collection, the same as the baseline. The live detail tracked 23 targets compared with 25 before. These counters omit transient targets inside the flight, driver allocations and allocations owned by the browser.

The separate forced-GC series exposed a persistent subscription to the previous page's media selection and a portrait source retained by a media query. The two paths added 24 and three listeners per visit. The stage now receives the selected media kind by value, and the poster source is detached during hero teardown. The profiler checks for repeated growth across warm returns and logs both node and listener counts. GC runs are excluded from the timing tables.

In the final production build (7fa4f35), all ten returns had 369 listeners after collection. The first return had 4,067 DOM nodes. Returns 2–10 each had 4,102. Active instances, leases, cached resources and tracked targets remained 6 / 3 / 6 / 3 respectively. This series ran alongside packaging on the same host and only validates resource counts.

### Visual checks

- The [browser comparison](../tests/apps/showcase-environment.app.ts) samples a 790 × 490 product crop after high LOD settles. Grid, hero, carousel, a second hero visit, direct URL and reload matched with mean absolute channel error 0 (guard threshold 3) and matching eye coordinates. It also checks return scroll, multiple distinct live camera poses on hero entry, and the absence of a live hero camera for grid and carousel.
- Maxi was recorded by Chrome screencast on approach and return from underneath. The filmstrip shows the same car over the wood, the other cars and their shadows fading, and a clear underside before the return crosses the tabletop. A screencast can skip intermediate frames. It cannot certify every frame at display refresh.
- The Zyklop direct hash and six feature stations were checked in isolate mode, followed by the background-only test override and a return to the overview. The feature close-up keeps the metal reflections and its HTML callout. The desk test checks that only Brio requests the stand. A Wurm route remains independent of the hall.
- Shelf inspection included the feet, low angles, a 180° orbit into the soft panorama in the original benchmark, a maximum zoom and a reset to the original eye. Checks also covered aborted optional wood requests, immediate back navigation, a viewport change during the move, reduced motion, fallback posters, assembly, inspection, media changes and the split-to-dock return. Desktop, portrait, landscape and wide layouts included light and dark views.
- A browser viewport does not reproduce physical touch, device orientation, Android toolbar resizing or SpaceMouse hardware. Those inputs and GPU timings on target devices still need device-level validation.
