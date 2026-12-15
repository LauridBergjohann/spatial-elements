# Spatial hero scenes for the showcase

The four segment pages share a single route and use the same section as the [Playground](./spatial-hero-validation.md). Scene choices live in `apps/website/src/lib/showcase/segmentHeroes.ts`. See the website's `/docs/sections/hero/` for the public API and `apps/website/static/assets/ATTRIBUTION.md` for source files, authors, CC0 terms and processing.

## Composition

- Industrial, Workbench, Consumer and Exclusive use two thirds of the small viewport height, capped at 720 CSS pixels. Only Playground uses the full small viewport height. All four include the overlaid navigation. The placeholder stays in flow and subsequent sections use the 66 px header offset for anchor navigation.
- Industrial uses one metre per unit. The photographed HDR lights the products. The visible hall uses a modelled shell and a separate concrete floor with contact shadows. Its walls and ceiling remain visible when the camera moves below a product.
- Workbench shows the tools on a 45 mm chamfered plywood worktop in a garage with fitted cabinets, a tool trolley and a roller door.
- Consumer uses the Poly Haven Studio panorama for lighting. The Brio 500's integrated clip rests directly on a curved ultrawide monitor in a modelled home office.
- Playground places the oak table in a living room with soft furnishings, a reading light and tall windows. The table frame and workbench cabinet belong to the support so they disappear with their tabletops.
- Run `node tooling/asset-pipeline/build-interiors.mjs` to bake these three rooms. Each uses one indexed mesh with precomputed occlusion and window lighting. Objects with `layer: 'room'` render separately from the table and products in the filtered room pass. Scene cards, heroes and detail pages share the room geometry. Each camera renders its own perspective.
- Exclusive pairs the Chronograph and the original Nocturne Reserve decanter on a walnut tray. The detail views retain the forest backdrop and studio lighting without the tray.

## Rebuilding the industrial examples

Run from the repository root with the checked-in item profile high LOD available.

```sh
node tooling/asset-pipeline/optimize-showcase.mjs --product=item-shelving
node tooling/asset-pipeline/optimize-showcase.mjs --product=item-assembly-table
node tooling/asset-pipeline/render-showcase.mjs --only=item-shelving,item-assembly-table
```

The generator checks the decoded 40 × 40 × 101 mm profile before extending its extrusion along Z. It keeps both cut faces and builds the feet and caps separately. The existing end cap matches a 40 × 40 mm end with 4 mm thickness. The smaller connector (approximately 17 × 24.4 × 35 mm) is omitted inside hidden joints. Both constructions combine repeated parts into two draws per LOD. The shelf has four levels and measures 1.20 × 0.50 × 1.80 m. The assembly table measures 1.60 × 0.80 × 0.90 m. These are original examples without manufacturer ratings.

## Browser verification

Run `node scripts/profile-hero-highlight.mjs` against the same preview to check all five interactive heroes. Append a segment name such as `playground` to check just one page. The script waits for automatic playback to finish and logs the number of extra hero passes over 400 ms at rest. It then advances the manual sweep clock in small steps and saves frames at 318, 550 and 779 ms in `.artifacts/hero-highlight/`. Compare the idle and finished images to check that the final frame clears the outline. The compact, portrait and landscape captures show the controls. The Industrial tilt captures use synthetic orientation events.

Run `node scripts/profile-showcase-scenes.mjs` with a production preview at `http://127.0.0.1:4175` or set `HERO_URL`. Chrome needs WebGPU. To regenerate the two local fallback posters per scene from a running preview, run `node tooling/asset-pipeline/render-showcase-heroes.mjs`, optionally followed by segment names. The profiling script writes per-route JSON and PNG files to `.artifacts/showcase-heroes/`. The portrait captures use a 390 × 844 browser viewport. A physical phone and its orientation sensor were not tested.

Run `node tooling/asset-pipeline/studio-props.mjs` to rebuild the desk accessories. Use `node tooling/asset-pipeline/render-showcase.mjs --stories` to regenerate the two Exclusive close-ups. Use `node tooling/asset-pipeline/optimize-showcase.mjs --product=nocturne` and `node tooling/asset-pipeline/render-showcase.mjs --only=nocturne` to rebuild the decanter and its poster.

The measurements below are the original baseline before the new desk and decanter. Each route starts with a fresh browser context at 1920 × 900. Bytes are sums of Resource Timing `encodedBodySize` for local scene files, including the desktop poster. The last column also includes the matching high-detail product GLBs, which can be reused by detail views. Requests for scripts, shared stage assets, response headers and subsequent sections are excluded. Values depend on server compression.

| Page | Lighting and display textures | Scene bytes | With high GLBs |
| --- | --- | ---: | ---: |
| Industrial | 1K HDR, 4096 × 2048 WebP, six 1024 px cube faces | 2,271,588 | 2,414,296 |
| Workbench | 1K HDR, 2K plywood, 1K normal and roughness | 3,709,502 | 6,593,750 |
| Consumer | 1K HDR, window crop, 2K oak, 1K normal and roughness | 2,290,822 | 5,004,506 |
| Exclusive | 1K HDR, vector gradient, 1K walnut, 512 px normal and roughness | 1,520,509 | 2,726,157 |

All four idle samples recorded zero additional hero passes over 800 ms. The following counts are from the stage after resizing to 1440 × 900, then after each of two detail round trips. Environment targets are included in the live target count. These counters do not measure driver memory.

| Page | Active instances | Live targets | Environment targets |
| --- | --- | --- | --- |
| Industrial | 7 → 7 → 7 | 14 → 14 → 14 | 3 → 3 → 3 |
| Workbench | 9 → 7 → 7 | 12 → 12 → 12 | 2 → 2 → 2 |
| Consumer | 8 → 8 → 8 | 6 → 6 → 6 | 2 → 2 → 2 |
| Exclusive | 2 → 2 → 2 | 3 → 3 → 3 | 2 → 2 → 2 |

The industrial comparison at 512 and 1024 pixels per cube face favoured 1024 for the floor and distant edges. The left, centre and right frames show no obvious sliding at the feet. This is a visual check at the configured movement range. The half-scroll image checks the crop at 340 CSS pixels.
