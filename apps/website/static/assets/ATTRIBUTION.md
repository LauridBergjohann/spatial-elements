# Showcase assets

Wera, Logitech and item product geometry, photographs and video links were supplied
by the author from their local product library. The Rolex watch geometry was
imported from the author's spatial-elements-brand-examples project. The product
names identify the demonstrated objects; the website is an independent technical
showcase, not a shop or an official manufacturer website. Manufacturer links and
the no-purchase notice appear on every product detail page.

The eight Wurm product models are reviewed low/high pairs from the same brand
examples project. The item and Wurm logos and company photographs were supplied
by the author in `assets/brands`. Their website copies are in `static/assets/brands`;
photographs and the Wurm logo are converted to WebP. The import recipe and original
model manifest references are recorded by `tooling/asset-pipeline/import-industrial.mjs`.

The Three.js watch example was a major motivation for Spatial Elements: https://github.com/mrdoob/three.js/blob/master/examples/webgl_watch.html

Models and photographs are website demonstration assets and are not included in
the npm packages. Source hashes, optimization decisions and resource costs are
recorded in `tooling/asset-pipeline/showcase-geometry-report.json`; photo provenance is recorded
in `tooling/asset-pipeline/showcase-media.json` and its generated report. Poster
images are renders of the supplied geometry in the configured detail pose.
Existing third-party asset rights remain with their respective owners. The
repository's source-code license does not relicense these third-party assets.

The shared HDR lighting environment is retained from the author's existing
showcase. YouTube videos are linked to their original pages; their players are
loaded only when the visitor selects a video. Videos are not downloaded or
redistributed by this repository.

## Showcase hero environments

[Poly Haven assets](https://polyhaven.com/license) are available under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The following HDRs and materials
in `showcase/hero` are derived from the original downloads.

- [Empty Warehouse 01](https://polyhaven.com/a/empty_warehouse_01) by Sergej Majboroda.
  The Industrial showcase uses the 1K HDR for lighting and reflections. The 4K WebP
  panorama remains available for the ground projection example in the documentation.
  The visible hall uses original geometry, an AI-generated window wall texture,
  procedural concrete and shadows baked from the product meshes.
- [Small Workshop](https://polyhaven.com/a/small_workshop) photographed by Dimitrios Savva,
  processed by Jarod Guest. The 1K HDR illuminates the workbench and supplies its backdrop.
  [Plywood](https://polyhaven.com/a/plywood) by Rob Tuytel supplies the wood grain.
- [Poly Haven Studio](https://polyhaven.com/a/poly_haven_studio) by Greg Zaal.
  The desk uses the same 1K panorama for lighting and a perspective-adjusted home office background.
  [Oak Veneer 03](https://polyhaven.com/a/oak_veneer_03) by Jenelle van Heerden supplies the oak.
- [Ferndale Studio 11](https://polyhaven.com/a/ferndale_studio_11) photographed by
  Dimitrios Savva, processed by Greg Zaal. The 1K HDR provides reflections and light only.
  [Black Walnut Veneer 01](https://polyhaven.com/a/black_walnut_veneer_01) by
  Jenelle van Heerden supplies the tray finish.

Wood colour, OpenGL normal and roughness maps were converted to WebP. Plywood and oak
use 2K colour and 1K detail maps, walnut uses 1K colour and 512px detail maps.
The gradient, cabinet and fallback renders are prepared locally.
The desktop fittings, ultrawide display, landscape wallpaper, reading lamp and Nocturne Reserve
decanter are original Spatial Elements designs generated with studio-props.mjs.
The freestanding shelves and assembly table are original demonstration assemblies using
the existing item profile geometry. They have no manufacturer specifications or approvals.
