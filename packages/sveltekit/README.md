<img src="https://raw.githubusercontent.com/LauridBergjohann/spatial-elements/main/packages/sveltekit/logo.svg" alt="Spatial Elements logo" width="64" />

# @spatial-elements/sveltekit

SvelteKit components for interactive 3D collections and detail pages, built on the shared Page Sections layout system.

- Compose BrandStageShell, SpatialCardGridSection, SpatialCarouselSection and SpatialElementPage.
- Connect detail views with SpatialFeatureSection, cumulative building steps with SpatialAssemblySection, and selectable parts with SpatialInspectionSection.
- Keep the renderer alive across related routes while using native links and SvelteKit navigation.
- Combine spatial content with Page Sections, sidebars, headings and responsive grids.
- Supply poster images for meaningful SSR and no-WebGPU fallbacks.
- Adapt themes and interface texts to your application.

## Installation

```sh
npm install @spatial-elements/sveltekit@beta three@^0.187.0
```

Requires Node >=22.17 for tooling, Svelte ^5.59.1 and SvelteKit ^3.4.0. This is a beta package. Models and environments belong to your application and are not bundled.

## Documentation and examples

**[Visit the Spatial Elements website](https://spatial-elements.bergjohann.com/)** for installation, interactive guides, the API reference and showcase. The website source is included in the repository under apps/website.

See the [spatial detail sections guide](https://spatial-elements.bergjohann.com/docs/detail-pages/spatial-sections/) for component examples, model-sequence requirements, inspection targets and responsive behaviour.

## License

[Mozilla Public License 2.0](LICENSE).
