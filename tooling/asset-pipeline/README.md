<img src="../../apps/website/static/spatial-elements-logo.svg" alt="Spatial Elements logo" width="64" />

# Asset tooling

## Procedural examples

`npm run assets:demo` creates the original procedural low/high GLBs, SVG posters
and a small Radiance HDR, then synchronizes the application directories. It needs
no third-party models or downloads.

## Product showcase

The website ships generated assets in
`apps/website/static/assets/showcase/<product-id>/`. Each directory contains a
low and high GLB, a transparent 1024 × 1024 WebP poster, and any supplied product
photographs in WebP with smaller variants. Product names, descriptions and
manufacturer/video links live in `apps/website/src/lib/showcase/products.json`;
camera poses and material overrides live in the adjacent `presentation.json`.

The original Wera, Logitech and item files are read from `../assets/products`
relative to the repository. They are never modified or copied wholesale into the
website. The reviewed watch source pair is retained in `sources/`, outside the
deployed website. Third-party asset rights are described in the website's
`static/assets/ATTRIBUTION.md`.

After `npm ci`, regenerate photos and geometry with:

```sh
npm run assets:showcase
```

For a source library in another location, run the generators individually:

```sh
node tooling/asset-pipeline/generate-showcase-media.mjs --source /path/to/products
node tooling/asset-pipeline/optimize-showcase.mjs --source=/path/to/products
```

`showcase-media.json` and `showcase-products.json` are the reviewed source and
recipe inventories. Photos are normalized to WebP, capped at 1600 pixels for
detail views and 640 pixels for thumbnails, without upscaling. Existing small
images can share their full-size file. Videos stay on YouTube; the website loads
a player only after selection and exposes ordinary links without JavaScript.

Low geometry is used for category views and minimaps; high geometry is loaded
for product details. Simplification preserves attributes and shared framing.
The website grids use large cards to give each product room while staying within
the runtime's existing 16-instance limit at the reviewed desktop viewport.
Models outside the viewport are released as the visitor scrolls; the showcase
does not raise the global loading or residency limits.
Wera materials are combined into atlases to reduce draw calls; existing normal
and roughness maps retain surface detail. This does **not** bake newly removed
polygon details into normal maps. Texture limits reduce decoded GPU memory as
well as transfer size. The watch keeps its reviewed geometry and textures;
compatible meshes are joined while preserving its named glass material override.

The colored and dark grip surfaces in Kraftform XXL, Kraftform Kompakt 20 and
Zyklop Speed overlap in the authored models. Simplifying these layers separately
produced visible intersections, even with locked material borders. Their grip
materials therefore retain the original geometry; the remaining components are
simplified and compatible materials still share an atlas. These three reviewed
low-LOD budget exceptions are explicit in `showcase-products.json` (180,000,
90,000 and 42,000 triangles respectively). Actual counts remain below those
limits. Forcing a smaller triangle target would trade recognizable, clean
surfaces for artifacts. The M750 low LOD also uses a tighter error limit and
stronger normal preservation to retain its smooth shell and side grooves.

New Logitech and item products use a normalized shared frame so their authored
metre dimensions do not make small components disappear in the demo. The source,
low and high models retain matching coordinates; the same frame transform is
applied to all three. Reviewed microscopic Wera framing markers and the Ergo
keyboard's shadow plane are excluded explicitly in the inventory.

Imported cameras and lights are removed from every product; the website owns
the presentation camera and lighting. In particular, four item exports contain
a point light that would otherwise change the entire shared catalog's lighting
as each card enters the viewport, triggering shader recompilation during scroll.
Removing these components preserves their transform nodes and any child meshes.
Source comparisons apply the same cleanup; the original files remain untouched.

The full generated `showcase-geometry-report.json` records source/output hashes,
triangle counts, draw calls, texture dimensions, decisions and size estimates.
The website imports only a small geometry descriptor index. GPU-memory figures
in the report are estimates (RGBA8 plus mipmaps), not device measurements.
Photo provenance and byte totals are in `showcase-media-report.json`.
`showcase-validation.json` compares the final assets against the previous
website and records the reviewed quality tradeoffs.

## Posters and visual review

### Industrial imports

The eight Wurm products reuse the reviewed canonical low/high pairs from the
sibling `spatial-elements-brand-examples` checkout. Import them and the supplied
item/Wurm company images and logos with:

```sh
node tooling/asset-pipeline/import-industrial.mjs
node tooling/asset-pipeline/render-showcase.mjs --only=wurm-asv101,wurm-hks-g4,wurm-atv230,wurm-dsp-lcd,wurm-dsp002,wurm-fkl003,wurm-fkp003,wurm-multigate3
```

`BRAND_EXAMPLES_ROOT` and `BRAND_ASSETS_ROOT` override the sibling checkout and
`../assets/brands` locations. The import retains source-manifest provenance and
checks the original hashes before writing the geometry report. For the HKS-G4,
`hks-display.mjs` keeps the grey-green LCD, separates it from the bezel and uses
the intact printed membrane in both resolutions. The two corrected files have
their own hashes and retain the original coordinate frame. The main optimizer
preserves these imports.
The poster renderer uses the website camera and shared studio lighting. Runtime
and production builds use only committed assets and do not need those directories.

Product numbers are editorial data in `products.json`. The author supplied
`0.0.026.01` for the item end cap and `Al13` for the robot assembly.

Build the core first, then render the actual optimized geometry with the same
framing, detail camera pose, material overrides, HDR and lighting as the website:

```sh
npm run build
npm run assets:showcase:render
```

The renderer uses local Chrome with WebGPU, or Playwright Chromium in CI. To
render a subset and compare source/high/low from the detail, back, side and
minimap views:

```sh
node tooling/asset-pipeline/render-showcase.mjs --only=joker,tool-check-plus --compare
```

Set `SHOWCASE_SOURCE_ROOT` for comparisons against a source library elsewhere.
Comparison sheets and pixel/silhouette measurements go to `.artifacts/showcase/`.
`showcase-poster-report.json` records each committed poster's hashes, camera pose
and shared frame; tests catch stale posters after model or detail-camera changes.
After editing either in `presentation.json`, regenerate only the affected products,
for example `npm run assets:showcase:render -- --only=item-profile,item-end-cap`,
and commit the WebP files together with the updated poster report. Minimap poses
and hover scales affect only the interactive view and do not require new posters.
Inspect these visually: silhouette overlap alone cannot verify texture quality,
small lettering, reflections or internal detail. Posters are committed website
assets, so neither production builds nor no-JavaScript visitors need the renderer
or private source library. A live detail view may use a different aspect ratio;
the product pose is shared, while its camera fit follows the available viewport.

## Verification

Inspection resources and inventories have their own reproducible generators and budgets.
See [inspection rollout](../../docs/inspection-rollout.md) for all thirteen source mappings,
the recursive brick BOM, Wera source-surface recipes and Wurm connector measurements.
The independent picking resources preserve visible asset/sequence batching and load only
on the active detail page.

```sh
npm test -- tooling/asset-pipeline
npm run assets:showcase:check
```

Artifact tests validate the committed assets without the original product
library. The second command needs that library and regenerates geometry to
compare output bytes; it is a slower reproducibility check. Individual geometry
can be checked with `--product=joker --check`. Exact tool versions are pinned in
the root package manifest and lockfile.

For runtime measurements, build the website and run
`node scripts/profile-showcase.mjs my-run`. Optional environment variables
`PROFILE_WIDTH`, `PROFILE_HEIGHT`, `PROFILE_DPR` and `PROFILE_PORT` select the
viewport and local preview port; `PROFILE_PRODUCT` fixes the detail-transition
product (default: `tool-check-plus`). Reports go to `.artifacts/performance/`.
Set `PROFILE_GRID_ONLY=3` to measure the first grid scroll and two repetitions
without navigation. `PROFILE_TRACE=1` records the Chrome CPU/GPU timeline and
periodic stage diagnostics; `PROFILE_GPU_API=1` records created render pipelines
and their shader source. These diagnostics add overhead, so use a separate run
without them for timing comparisons. `showcase-performance.json` records the
reviewed comparison, its hardware, workload differences and limitations.
Use one GPU browser at a time and compare the same device, viewport and content;
the expanded showcase has more products than the previous website.

## Industrial finishes and lighting

Run `node tooling/asset-pipeline/industrial-studio.mjs` to bake the neutral
studio reflections. The item models and the industrial catalog share the
same packed environment. The hall adds two directional lights.

The shelf and table reuse the decoded 40 × 40 extrusion. After changing
`industrial-finishes.mjs`, rebuild `item-profile` first, then the furniture
and robot with `optimize-showcase.mjs --product=<id>`. Rebuild the workstation
separately as described below. Regenerate the product posters with
`render-showcase.mjs --only=<comma-separated-ids>`. With the updated site
running on port 4175, run `render-showcase-heroes.mjs industrial` and
`render-scene-previews.mjs industrial` for the responsive fallbacks.

## Ergonomic workstation (item A1002006243)

To rebuild only the print guide, use Node 24 with the built core, Python 3 with
`reportlab pypdf fonttools brotli`, and Poppler. From the project root run

```sh
node tooling/asset-pipeline/workstation-plates.mjs
python tooling/asset-pipeline/workstation-guide.py
```

The plate renderer reads the same part surfaces and 35 step assignments used
by the viewer. The PDF uses the shared `workstation-instructions.json` and the
three product drawings. Check the step crops, positions, quantities and
grouped fittings against the model and item project sheet before replacing
`apps/website/static/assets/assembly/item-workstation.pdf` with
`output/pdf/item-workstation.pdf`. Then run
`node tooling/features/documents.mjs item-workstation` for the responsive preview.

### Rebuild the model

The website ships an adaptation of the [item workstation](https://www.item24.com/de-de/ergonomischer-arbeitsplatz-mit-individueller-werkzeug-organisation-a1002006243)
and a Spatial Elements assembly guide based on item project C0101-441DCJ147. The CAD inputs stay
outside the public tree. Unpack the supplied glTF ZIP into an empty folder.
Run from the repository root with Chrome installed.

```sh
node tooling/asset-pipeline/convert-workstation.mjs <gltf-folder>
node tooling/asset-pipeline/workstation-drawings.mjs
node tooling/asset-pipeline/bake-hall-shadows.mjs
node tooling/asset-pipeline/render-showcase.mjs --only=item-workstation
```

The glTF contains named assemblies, normals and separate material assignments.
STEP would require a new tessellation pass. OBJ loses the assembly hierarchy.
The generator checks both glTF hashes before using the reviewed node indices
in `workstation-parts.mjs`. For a new export, review those assignments against
pages 3–10 before changing the hashes. Each top-level group must occur once.

Page 11 supplies the assembled base. Pages 12–20 drive steps 1–35. The
visualisation groups fasteners with the parts they attach and adds the optional
display in step 27. The rounded beech top replaces the plain CAD slab. Three
drawings are projected from the high-detail model for the gallery and media rail.
Dimensions refer to the displayed configuration. The original PDF is linked
for download and remains the reference for installation.

All meshes use the same centred frame. The grid model batches by finish and
omits small internal fixings. The two detail models batch by step and finish.
The separate inspection mesh keeps individual instances selectable even when
their display meshes are joined. Short-range occlusion is baked into vertex
colours offline. Only the permanent base casts a baked shadow in the hall, so
the shadow remains valid during the assembly sequence.

The high-detail model uses the three original CAD panels. Both lighter models
extrude a section with alternating T slots at 40 mm intervals. The reduced
section omits enclosed bores and rounds each lip with a single chamfer.
Keep the openings aligned with the CAD targets for inspection and assembly.

Run `npm test` to check the frame, inventories, geometry budgets and media.
The browser tests in `tests/apps/workstation.app.ts` also exercise the grid
handoff, assembly controls and fullscreen inspection.

## Playground brick builds

Keep the six Studio exports in their original subdirectories alongside
`references/`. Each directory supplies an LDraw MPD, a Studio CSV, photos,
building instructions and, where available, a BrickLink wanted list. Run the
following from the repository root with Node 24 and Blender 4.5.3 LTS.

```sh
node tooling/asset-pipeline/fetch-brick-sources.mjs --source=path/to/Bricks --library=path/to/ldraw
npm run assets:bricks:media -- --source=path/to/Bricks
npm run assets:bricks
node tooling/asset-pipeline/render-showcase.mjs --bricks --compare
node tooling/features/documents.mjs
```

The optional LDraw directory provides a local mirror of the official library.
The first command records the library files and their licences, copies the
MPDs and CSVs, and keeps the original part numbers for the downloads. The
media command generates a wanted list from the CSV if the export lacks XML.
The geometry command reuses a local Blender cache keyed by the model surfaces,
script and Blender version. The larger builds require several GB of temporary
space. Shared part thumbnails use canonical LDraw coordinates, independent
of how each piece is rotated in the finished build.

Each 3D step adds at least one physical piece in its final location. Repeated
subassemblies within one step are built together. PDF steps that only attach
a completed subassembly do not add another 3D step. Compare the inventory,
assembly coverage and poster reports with the tests in this directory.

The detail route loads serializable content at `/api/bricks/{id}.json`.
Geometry, photos, downloads and the detailed inspection inventory use separate
asset URLs. Edit the English descriptions and relationships in
`apps/website/src/lib/showcase/brickStories.ts`.
