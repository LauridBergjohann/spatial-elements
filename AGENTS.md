# Spatial Elements contributor guide

## Find the owner

- `packages/core/src` owns shared data, geometry and rendering logic. Keep it independent of the website.
- `packages/sveltekit/src` owns public components and stage integration. Check public exports and prop types before changing an example.
- `apps/website/src/routes` contains the showcase, features and docs. Page Sections provides the shell, headings, sections, code blocks and buttons.
- `apps/demo` is the small consumer example. The copyable starter lives in `apps/website/src/routes/docs/getting-started/diy/+page.svelte`.

## Work on a page

1. Read the closest working example and the package manifest. Use the existing locked dependencies and public imports.
2. Keep one BrandStageShell in the shared layout. Choose ContentPage for a collection or SpatialElementPage for one object. Keep object IDs, asset URLs, posters and native links consistent across both routes.
3. For docs use concise English, a working example, and stable section IDs. For docs routes, use `SpatialDocumentationPage` with the route path from `catalog.ts` and `topic(id, label)` for matching navigation and headings. Keep static code samples in the examples array with server highlighting. After changing tutorial files run `node scripts/tutorial.mjs --write`. Regenerate API tables with `node scripts/generate-doc-reference.mjs` after public type changes.

## Check the result

- Use Node 24 and npm. From a fresh checkout run `npm ci` and `npm run build` before building the site.
- For website work run `npm run check -w @spatial-elements/website`, `npm run build -w @spatial-elements/website`, then `npm run check:docs` against the fresh output.
- Choose relevant tests in `tests/apps` and check their base URL in `playwright.apps.config.ts`. Check a narrow and a wide viewport, keyboard links, the poster without WebGPU and the enhanced scene. For navigation changes also test Back and a direct URL.
- Report what ran and any missing device coverage. Keep changes scoped to the requested work.

## Documentation and feature review before publication

For each user-visible change, follow [the release checklist](docs/release.md#documentation-and-features). Trace the affected showcase to its /features/ description, recording and /docs/ example. Update the copy, code, links or recordings that changed. Report what you checked, including any parts that could not be verified. Test candidate packages with the actual starter before publishing. Never claim that a link check confirms the depicted behaviour.
