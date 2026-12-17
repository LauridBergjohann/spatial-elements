# Inspection showcase rollout

The detail routes load their own checked JSON inventory from `apps/website/static/assets/inspection/`. Catalog routes import no inventory or surface payload. The common frame, pose timeline, section navigation and input ownership remain the existing `SpatialInspectionSection` implementation.

## Authoring and regeneration

1. Establish the exact source variant and canonical asset pair. `tooling/asset-pipeline/inspection/inventory.json` records the initial inventory before preparation, including source paths and original pair hashes. Source models are never modified.
2. Give semantic rows stable IDs and each physical occurrence its own target ID. Every target has exactly one owning row. A row may own several occurrences. Document sources and coverage separately from runtime definitions.
3. Use a shallow measured region for a connection, or collect the complete source surfaces of a physical tool/part. Do not select by render material or optimized mesh ordering. Source recipe selectors contain node, primitive and connected-surface fingerprint, guarded by the complete source SHA-256. A changed source fails generation and requires a new visual review.
4. Generate the committed JSON and geometry, then check every ID and the actual runtime interaction. The pipeline resource contains canonical coordinates, not stage camera/fit coordinates. Both LODs use the same semantic representation. If a pair changes, update and review its frame and hashes together.

```sh
node tooling/asset-pipeline/inspection/generate-wurm.mjs
npm run assets:bricks
node tooling/asset-pipeline/inspection/generate-wera.mjs --source ../assets/products
node tooling/asset-pipeline/inspection/render-thumbnails.mjs ../assets/products
npm test -- tooling/asset-pipeline/inspection.spec.ts
```

The last generator renders transparent 112 × 112 WebP thumbnails offline. Brick inventories share
`assets/inspection/thumbnails/bricks/` by LDraw part number and colour. Wera rows use their reviewed
source components. The documented strips and pouch have illustrations and remain unavailable for
3D selection. Wurm rows highlight their measured connector regions on the module housing.
The browser loads the row images lazily and keeps the separate picking geometry on demand.

The showcase table retains the inventory order until a column is sorted. A third click restores
that order. The collapsed list leaves touch scrolling to the page. Only the expanded list owns
an internal scroll area. In XS and S the search control shares the heading row, and XS omits the
function column. In the 3XL split pane, Assembly and Inspection hide the media rail, with the
minimap fading back in on zoom.

Only Wera regeneration needs the external source directory. Builds and runtime use checked artifacts. The initial inventory is retained as historical evidence; current variant, coverage, hashes and costs are in each generated JSON's `provenance`, stripped from the route's returned browser data.

### Bricks

`brick-inventory.mjs` recursively expands instantiated MPD definitions and stops at library part boundaries. Repeated submodels are counted per occurrence; unused definitions are ignored. IDs contain the model ID and reference path. LDraw colour 16 inherits its parent reference colour. Rows group **original part reference + resolved LDraw colour**; colours come from the pinned `LDConfig.ldr`, not rendered materials or another catalog's codes.

The loader's reference tree is checked against this source tree before beveling. Every material surface inherits its actual part-instance ID. High bevel surfaces are collected per instance before export. Library composite parts count once at the model reference boundary. The existing printed-tile and cup substitutions are recorded separately from original identity and never merged into the substitute's BOM row.

The independent exporter runs weld/dedup, Draco export/decode, and a packed Meshopt/gzip export/decode check. Node IDs survive the first roundtrip; vertex bytes and oriented triangles survive the packed roundtrip. Visible Low/High GLBs, step/material batching, original sequence counts, transparent materials and posters are unchanged. Inspection restores the complete build while retaining the last selected assembly step for return.

### Wera

`source-surfaces.mjs` splits connected source surfaces inside shared material primitives before optimization. The five reviewed JSON recipes assign these surfaces to complete tools or storage components. Shared grips, metal tips, markings and rings are joined by semantic tool identity. Pockets, racks and clips stay separate. All source surfaces must be assigned exactly once, including storage geometry.

Missing accessories remain explanatory HTML rows with no target and disabled 3D selection. Concealed geometry still has a real target and can be selected in the list, but normal depth occlusion prevents clicking through the case or straps. No opening or removal animation is added.

### Wurm

`wurm-measurements.json` records canonical ray-hit measurements on actual screws and connectors. `wurm-region-depths.json` records the reviewed housing/rim planes, bound to the High asset hashes: recessed screw heads alone are not suitable marker planes. FKL003's raised front fascia is deliberately excluded from its rear terminal hood depth. `generate-wurm.mjs` groups the measurements according to visually compared connection diagrams, with separate top-facing regions for FKL003 display ports. ASV101 retains its original three entries/four regions and adds supply terminals 3–4. Buttons and termination/address switches are excluded.

The referenced document revisions and pages are stored in generated provenance. Multigate3 follows the matching METEOLINK fascia and the V1.1.2 January 2023 diagram: RS485 is reserved, terminal 57 must not be connected, and the second unlabelled RJ45 is not presented as a working LAN 2 interface.

## Coverage

All anchors are registered through the shared section component. Brick parts lists follow their existing assembly instructions.

| Product | Section / anchor | Rows | Targets / instances | Source / variant |
|---|---|---:|---:|---|
| wurm-asv101 | Connections / `connections` | 4 | 5 | ASV101 V1.0.0, 2018-01, pp.3-4 |
| wurm-atv230 | Connections / `connections` | 4 | 4 | ATV230 Vx.x, 2017-04, pp.3-4 |
| wurm-fkl003 | Connections / `connections` | 14 | 16 | FKL003 V3.60, 2018-01, pp.3-4 |
| wurm-fkp003 | Connections / `connections` | 12 | 12 | FKP003 V3.7.0, 2023-05 download (diagram footer 2022-09), pp.3-4 |
| wurm-multigate3 | Connections / `connections` | 15 | 19 | MULTIGATE3-SL V1.1.2, 2023-01, pp.3-4; same connector arrangement and METEOLINK fascia as model |
| brick-police-micro | Parts list / `parts-list` | 58 | 114 | Original MPD and pinned LDraw library |
| brick-police-medi | Parts list / `parts-list` | 85 | 164 | Original MPD and pinned LDraw library |
| brick-police-maxi | Parts list / `parts-list` | 113 | 254 | Original MPD and pinned LDraw library |
| tool-check-plus | Set contents / `set-contents` | 44 | 44 | Tool Rebel Household Set 1 — TR100030; earlier VDE blades |
| kraftform-xxl | Set contents / `set-contents` | 13 | 14 | Kraftform XXL 2 — 05051011001 |
| kraftform-kompakt | Set contents / `set-contents` | 37 | 36 | Kraftform Kompakt W 1 maintenance — model with KK 60 iS blades |
| winkelschluessel | Set contents / `set-contents` | 10 | 10 | 950/9 Hex-Plus Multicolour 2 — 05133164001 |
| kraftform-kompakt-20 | Set contents / `set-contents` | 9 | 7 | Kraftform Kompakt 20 Tool Finder 1 with pouch — 05051016001 |

The asset formerly labelled Tool-Check Plus has been identified by its owner as **Tool Rebel Household Set 1 / TR100030**. The public title and descriptions are corrected; the existing `tool-check-plus` URL and asset IDs remain stable. The [official shop](https://toolrebels.de/products/wera-tool-rebel-haushalt-set-1) loads its complete contents from a CSV behind “Was ist drin?”. All 43 tool entries are matched to that list and the [Wera TR100030 PDF](https://hybris-media.wera.de/download/pdfgenerator-datasheets/en/TR100030.pdf), dated 20 November 2026, pp.3–4. The textile case is a separate 44th entry. Source URLs, hashes, article references and spatial review notes are retained in the recipe's `verification` block and generated provenance.

The previous ninth L-key target was a single collapsed triangle, not another tool. Its source selector is now owned by the real 1.5 mm key (`key-2`); the eight existing physical key IDs are unchanged. The model's earlier 154 mm VDE 60 iS/65 iS blades agree with the PDF. The shop CSV now lists 157 mm Take it easy replacements, so their current article numbers are recorded as reference data only. The handle's overall length also differs between shop and PDF; the visible description uses its verified 9 mm blade fitting. Isolated tip review establishes the actual long-bit order: slotted 5.5/4, TX25/15/20, PZ3/2/1, PH3/2/1.

The W1 source uses earlier KK 60 iS blade markings. Profiles match the documented W1 tool types; current replacement blade lengths/article numbers are not applied to that earlier model. Its separate hook-and-loop strip is absent. KK20 has all six bits and the complete telescopic holder, but no pouch or separate hook-and-loop strip. XXL 2 has twelve tools plus two racks; the keys have nine tools plus their clip. Storage accessories are not silently counted as manufacturer tool totals.

## Runtime and costs

Visible GLB bytes, vertex/triangle counts, render drawcalls, asset revisions and poster proofs are unchanged. Surface resources add only positions/indices, no textures or replacement materials. Region resources need no separate download. Surface resources load only for the active inspection and are released on exit. Inspection now uses a shared product-depth capture and a mask draw per highlighted physical instance, followed by one silhouette composite. The mask is independent of original material count. No outline captures run without a hover or selection; both temporary targets are released on section exit. See `inspection-sections.md` for visible/occluded edge treatment. The largest grouped brick row has twelve instances.

| Product | Transfer bytes | Vertices | Triangles | Decoded bytes |
|---|---:|---:|---:|---:|
| brick-police-micro | 814603 | 115951 | 219307 | 4023096 |
| brick-police-medi | 1110897 | 158700 | 299812 | 5502144 |
| brick-police-maxi | 1584479 | 241810 | 444461 | 8235252 |
| tool-check-plus | 1595245 | 192357 | 333678 | 6312420 |
| kraftform-xxl | 1894395 | 239643 | 461505 | 8413776 |
| kraftform-kompakt | 1958845 | 243224 | 437393 | 8167404 |
| winkelschluessel | 424473 | 49299 | 93959 | 1719096 |
| kraftform-kompakt-20 | 601092 | 76477 | 147966 | 2693316 |

Artifact tests enforce a 2.1 MB compressed / 9 MB decoded per-product sidecar ceiling, independently of existing visible-asset budgets. BVH CPU storage is additional and local to the active inspector. The dynamically loaded BVH module does not change catalog geometry loading. `picking-costs.json` records the CPU probe on the actual High geometry; `picking-baseline.json` preserves the unaccelerated comparison. The probe excludes cold BVH construction and GPU frame costs. It is not a universal frame-rate claim.

Run the probe after building core:

```sh
node tooling/asset-pipeline/inspection/profile-picking.mjs
```

## Verification

`inspection.spec.ts` validates all thirteen committed configurations and payloads, complete ID coverage, unique source selectors, recursive/repeated MPDs, inherited colours, original/substitute separation, multi-material instance binding, quantities, and full export/decode. Every Wurm region is also checked against its actual housing in **both** decoded LODs, including the two top-facing display ports. Core tests cover selection lifetime, stale asynchronous loads, occlusion, transformed picking and acceleration without mutations to shared indices/groups/bounds.

`showcase-inspection-rollout.app.ts` exercises both directions on all thirteen real pages, filtered/off-list selection, automatic reveal, all occurrences of a repeated brick, exact identity across Low/High replacement, client-side navigation cleanup, an early Assembly → Inspection → Assembly roundtrip, and small/short-3XL layouts. The existing pilot gesture/fallback/LOD tests remain separate.

### Local acceptance, 2026-12-06

- Production website build, package builds and all workspace type/Svelte checks passed (zero errors/warnings).
- Application formatting, package boundaries, generated API references and built documentation checks passed (11,368 internal links and 26 compiled snippets).
- The rollout browser suite passed all **17** tests; the existing inspection suite passed all **7** tests. These used actual WebGPU in Chromium 1255 on Windows, against the production preview, with `SPATIAL_GPU=1`. Widths include 390, 1440 and 2754px, including the 800px-high 3XL pane. The mobile pilot test now explicitly scrolls the longer table's Clear button into the document viewport.
- All **17** pipeline/artifact tests passed, including every reviewed Wurm region in both LODs and all eight compressed exact-surface resources. The targeted picking/decoder/acceleration tests also passed.
- The complete unit suite passed: **1,402 tests in 167 files**, using `npm test -- --maxWorkers=1`. Earlier concurrent browser/unit runs exceeded the documentation subprocess's 30-second limit; the unchanged check passed in this serial run.
- Existing visible Low/High GLBs and posters remain byte-identical. No deployment or publication was performed.

The focused browser commands are `SPATIAL_GPU=1 npm run test:apps -- showcase-inspection-rollout.app.ts` and `SPATIAL_GPU=1 npm run test:apps -- showcase-inspection.app.ts`. Local runs used an ignored config to select the installed Chromium executable and the already-built website preview. The standard checked-in app config starts its own servers. No physical SpaceMouse or mobile-device certification is implied by Chromium's synthetic touch tests.

After the owner identified Household Set 1, all **18** inspection pipeline tests and **31** showcase geometry/media tests passed. The added regression reconciles all 43 tools with manufacturer references, separates older VDE blades from current replacements, and rejects collapsed geometry as a standalone target. Website build and typecheck passed again (zero errors/warnings), as did the focused real-WebGPU HTML/model interaction test for the updated page. Only its inspection sidecar changed; visible Low/High GLBs and all other products' inspection payloads stayed unchanged.

### Section and outline refinement, 2026-12-08

- Shared minimum heights and hero-sized model framing now cover Feature, Assembly and Inspection. A single reading-line owner controls their active border (left edge in 3XL), independently of the optional Feature connector.
- Assembly transitions enter earlier and retain a wider settled interval. Zoom progressively resolves a partially blended state to its dominant endpoint, including the minimap. The introductory pointer preview captures the current scroll pose instead of restoring a stale hero distance.
- The inventory starts with a measured preview, approximately three entries on phones through twenty on 3XL when space permits. Show all / Show less switches between that preview and the complete internally scrollable inventory without expanding the document. Model clicks reveal and centre the selected row inside the list; selecting the same item again clears selection. Hover does not change the list. Accent silhouettes distinguish hover/selection and visible/occluded portions without tinting product materials.
- Package and production website builds passed; all workspace checks completed without errors (the new scroll-region accessibility warning was addressed and the website check rerun with zero warnings). Formatting, generated API references, documentation links/examples and package boundaries passed.
- All **1,403 unit tests in 167 files** passed. **16 focused WebGPU browser tests** passed: four new framing/zoom/list/resource regressions, three real product inspectors, Low/High identity and client navigation, two compact layouts, three Feature connector tests and three responsive Assembly-control tests. Screenshots were checked for the outline and 3XL presentation. The navigation fixture explicitly scrolls the fixed stage to its return link after the increased section height.
- Release validation still requires consuming the four pending feature-branch changesets. No release versioning, deployment or publishing was performed.

### Document inventories and scroll follow, 2026-12-08

- Inspection tables expand into the document, with a pinned heading and actions on the shared visual scroll clock. Model picks reveal the row by scrolling the page; collapse returns to the same inspector. Camera anchors remain stable when lists grow. The pinned actions sit above the 3XL navigation.
- Accent silhouettes now have a one-pixel neutral contrast rim, reusing the existing depth and mask captures. Visible and occluded edges retain different intensities.
- Feature, Assembly and Inspection share `contentSide`; all three Playground assembly examples now place their panels left in the two-column layout.
- Assembly wipes follow scroll progress with short interruptible damping, preserving intermediate frames on discrete jumps and reversals. Reduced motion keeps the exact target.
- Package and production website builds, workspace checks, formatting, boundaries, generated references and documentation checks passed (11,369 built links and 26 examples). All 27 focused unit tests and 11 focused WebGPU browser tests passed. Browser coverage includes 390, 1440 and 2754px, all three left-panel examples, repeated model selection, outline disposal and discrete entry/exit/reversal. Screenshots were inspected. The extra full unit run hit the documentation subprocess's 30-second limit; the direct generated-reference check passed. No deployment or publication was performed.
