# Documentation audit · local pre-stable review

Use the [feature register](feature-inventory.md#scope-and-evidence) for evidence, [stories](feature-stories.md) for recording priorities. All existing paths below resolve relative to the built website root. Feature IDs refer to the register once per capability. This is a migration plan only.

## Sources and intended readers

`apps/website/src/lib/navigation.ts` builds the menu and reading neighbours from the catalog in `apps/website/src/lib/catalog.ts`. Checked these against `apps/website/src/routes/docs/`, the rendered lessons, examples, redirects and `apps/website/src/lib/docs/reference.ts`. The current primary navigation starts with Showcase, then Getting started, Documentation and About. The proposed Features entry is absent. Separate discovery, trying an example, first installation and reproduction. The reference needs durable field anchors for developers and coding agents.

The tables cover 51 generated Docs paths including landing pages, three compatibility entries and five individual example details. **Builder** means someone integrating a page. **Author** means someone supplying content or models. **Maintainer** includes test and performance work. **Reference** includes developers and coding agents looking up a contract. Proposed new documents are named without inventing published URLs.

## Page decisions

### Index and foundations

| Existing path | Reader · IDs | Finding and action |
|---|---|---|
| [/docs/](/docs/) | Builder · shared-stage | **Revise.** Learning path and exploration compete for attention. Add task shortcuts for linked views, locating parts and static delivery. |
| [/docs/foundations/](/docs/foundations/) | Builder · shared-stage, native-navigation | **Keep.** It introduces shared concepts. Point first-time users to Getting Started before the full shell. |
| [/docs/foundations/page-sections/](/docs/foundations/page-sections/) | Builder · adaptive-layout, product-grid | **Revise.** The text says 0.6.0. Align with the manifest and show which layout primitives are inherited. |
| [/docs/foundations/first-experience/](/docs/foundations/first-experience/) | Builder · shared-stage, accessible-baseline | **Merge** the duplicated first install with [/getting-started/](/getting-started/). Both commands pin 0.6.0. Keep a linked environment and asset checklist at the current path. |
| [/docs/foundations/page-shell/](/docs/foundations/page-shell/) | Builder · shared-stage, room-flight | **Keep** the layout and route snippets. Add a failure example for a shell remounted per route. |
| [/docs/foundations/assets/](/docs/foundations/assets/) | Author · room-hero, accessible-baseline | **Revise.** Required fields and lighting are useful. Pair the same ID, geometry, HDR and placement on two routes. Include a missing decoder case. |
| [/docs/foundations/layout/](/docs/foundations/layout/) | Builder · adaptive-layout | **Keep.** The container/viewport distinction prevents a common nested-grid error. Link to the usable-height decision for detail. |

### Content pages

| Existing path | Reader · IDs | Finding and action |
|---|---|---|
| [/docs/sections/](/docs/sections/) | Author · room-hero, comparison-rail, product-grid | **Revise.** Add a choice by intent, from browsing many items to comparing a few or exploring one room. |
| [/docs/sections/composition/](/docs/sections/composition/) | Builder · shared-stage, native-navigation | **Keep.** One main area, sections, headings and anchors explain how to mix regular and live content. |
| [/docs/sections/hero/](/docs/sections/hero/) | Builder · room-hero, compact-hero, model-hints, scene-cards | **Revise.** Composition claims 80 px. The spatialHero default and fallback sample give 66. Explain JS dependency, authored height and alternate HTML product links. Keep [hints](/docs/sections/hero/#highlight) here. |
| [/docs/sections/card-grid/](/docs/sections/card-grid/) | Builder · product-grid, scene-cards | **Revise.** Keep live settings and generated example. Show an object and a room using their appropriate item data and confirm native links before hydration. |
| [/docs/sections/carousel/](/docs/sections/carousel/) | Builder · comparison-rail, native-navigation | **Keep** [selection](/docs/sections/carousel/#selection) including index 0 and key precedence. Specify the dot as the arrow-key target and distinguish side selection, detail and CTA. |
| [/docs/sections/backgrounds/](/docs/sections/backgrounds/) | Author · material-surfaces | **Keep.** Background roles, spacing and corners concern section composition. Link out to panel optics to avoid mixing two levels. |
| [/docs/sections/playground/](/docs/sections/playground/) | Builder · product-grid, comparison-rail | **Move** the navigation entry to Examples. The generated source reflects a working state, useful publicly. Keep exhaustive combinations in the regression app. |

### Detail pages

| Existing path | Reader · IDs | Finding and action |
|---|---|---|
| [/docs/detail-pages/](/docs/detail-pages/) | Builder · media-switch, guided-features | **Revise.** Add a task selector for explaining, assembling and inspecting. Make the minimap a named destination. |
| [/docs/detail-pages/structure/](/docs/detail-pages/structure/) | Builder · shared-stage, guided-build | **Merge** overlapping assembly explanations into the dedicated guide. Keep element resolution, 404 handling and one minimal composition here. |
| [/docs/detail-pages/summaries/](/docs/detail-pages/summaries/) | Author · comparison-rail, native-navigation | **Keep.** Natural height and ownership explain reuse across carousel and detail. Mark example commerce actions as host content. |
| [/docs/detail-pages/media/](/docs/detail-pages/media/) | Builder · media-switch, adaptive-minimap, input-ownership | **Revise.** Useful fit, lifetime and gesture sections. Show how a photo suspends the spatial story, then link to the map task. |
| [/docs/detail-pages/spatial-sections/](/docs/detail-pages/spatial-sections/) | Builder · guided-features, guided-build, build-return, linked-inventory, part-history | **Split.** Retain shared pose and Feature content. Extract build state and inspection identity as separate runnable guides. Preserve all old heading IDs. |
| [/docs/detail-pages/responsive-layout/](/docs/detail-pages/responsive-layout/) | Author · adaptive-layout, adaptive-minimap | **Revise.** Keep docking, footer and wide overview. Show a portrait split and link to rail suppression and zoom exceptions. |
| [/docs/detail-pages/accessibility/](/docs/detail-pages/accessibility/) | Builder · accessible-baseline, native-navigation | **Revise.** A Brio reload is a good starting check. Add the three capability states and the keyboard, mouse and reduced-motion checks for each surface. |

### Interaction, advanced and reference

| Existing path | Reader · IDs | Finding and action |
|---|---|---|
| [/docs/interaction/](/docs/interaction/) | Author · material-surfaces, input-ownership | **Revise.** Offer links by input method. A sensor chapter cannot answer a wheel question. |
| [/docs/interaction/themes/](/docs/interaction/themes/) | Author · material-surfaces, part-outlines | **Revise.** Two palettes and reusable ButtonGroup are useful. Compare solid, CSS frosted and sampled GPU glass with one moving edge. Distinguish authored accent from adaptive stroke. |
| [/docs/interaction/help/](/docs/interaction/help/) | Builder · section-fullscreen, guided-build, space-mouse | **Revise.** Keep the messages example. Distinguish stable pressed-button label from alternate tooltip and document separate fullscreen scopes. |
| [/docs/interaction/orientation/](/docs/interaction/orientation/) | Builder · device-motion | **Keep** [automatic access](/docs/interaction/orientation/#automatic-access) and hardware checks. Replace brand-specific hints with current paths and separate experimental tuning from defaults. |
| [/docs/advanced/](/docs/advanced/) | Builder · shared-stage, room-flight | **Revise.** Link first to standard transition setup and place experiments after prerequisites. |
| [/docs/advanced/navigation/](/docs/advanced/navigation/) | Builder · native-navigation, room-flight | **Keep** the scroll threshold and breadcrumb discussion. Add an exact duplicate-source case for a Hero and a carousel with the same product. |
| [/docs/advanced/transitions/](/docs/advanced/transitions/) | Builder · room-flight, shared-stage | **Revise.** Opening with the staged query risks suggesting it is necessary. Start with a working ordinary trip, mismatch and Back. Separate timing and speculative preparation. |
| [/docs/advanced/performance/](/docs/advanced/performance/) | Maintainer · shared-stage, accessible-baseline | **Split.** Keep capability gate, lazy loading, budgets and reproduction public. Move historical repository findings and tuning backlog to internal performance notes. |
| [/docs/advanced/reading-pane/](/docs/advanced/reading-pane/) | Reference · adaptive-layout | **Keep** under Reference in navigation despite the path. Thresholds, scroll owner and resize state belong together. Show a safe-area edge case. |
| [/docs/reference/](/docs/reference/) | Reference · shared-stage | **Keep.** Separate lookup tables from recipes, add a pointer to the package version used. |
| [/docs/reference/components/](/docs/reference/components/) | Reference · room-hero, comparison-rail, guided-build | **Keep.** Generated fields are good exact targets. Check defaults against components and link backwards to tasks. |
| [/docs/reference/types/](/docs/reference/types/) | Reference · room-hero, material-surfaces, adaptive-minimap | **Keep.** Use deep links for nested types including [panel theme](/docs/reference/types/#stage-panel-theme). Explain the distinction between schema and site preset. |
| [/docs/reference/api/](/docs/reference/api/) | Reference · shared-stage, room-flight | **Revise.** Keep ownership and renderer infrastructure. Send readers to the canonical eligibility procedure instead of duplicating gate details. |
| [/docs/reference/layout-tokens/](/docs/reference/layout-tokens/) | Reference · adaptive-layout | **Keep.** Generated token names enable exact lookups. Explain spatial additions alongside the inherited grid. |
| [/docs/reference/detail-layout/](/docs/reference/detail-layout/) | Reference · adaptive-minimap, focus-zoom, section-fullscreen | **Revise.** Preserve precise geometry. Qualify generic corner guidance with compact split placement and separate overview and task fullscreen. |

### Examples and compatibility

| Existing path | Reader · IDs | Finding and action |
|---|---|---|
| [/docs/examples/](/docs/examples/) | Builder · product-grid, adaptive-layout | **Revise.** Group by behaviour to try. Keep a short route back to its recipe for each fixture. |
| [/docs/examples/cards/](/docs/examples/cards/) | Author · product-grid | **Merge** key small and long-title comparisons into grid guidance. Keep the full layout matrix as a regression fixture with compatibility access. |
| [/docs/examples/grid/](/docs/examples/grid/) | Builder · adaptive-layout | **Keep.** Nested container widths and reordering are easier to inspect live. |
| [/docs/examples/sections/](/docs/examples/sections/) | Maintainer · material-surfaces | **Move** exhaustive contiguous-surface permutations to the internal playground after extracting a minimal public comparison. |
| [/docs/examples/docking/](/docs/examples/docking/) | Builder · adaptive-minimap | **Keep.** Multiple scroll stops show docking. Add a cue to scroll back, then zoom. |
| [/docs/examples/media/](/docs/examples/media/) | Builder · media-switch | **Keep.** Interactive media fixture should name the expected keyboard and model-return behaviour. |
| [/docs/examples/pane/](/docs/examples/pane/) | Builder · adaptive-layout | **Keep.** Long chapters test scroll ownership. State the minimum usable dimensions before entry. |
| [/docs/examples/elements/column/](/docs/examples/elements/column/) | Builder · native-navigation | **Keep** as the column destination for real links. No separate menu item. |
| [/docs/examples/elements/cube/](/docs/examples/elements/cube/) | Builder · shared-stage | **Keep** the cube as a distinct matched destination. Preserve its identity in any fixture move. |
| [/docs/examples/elements/orb/](/docs/examples/elements/orb/) | Builder · focus-zoom | **Keep** the symmetric orb for framing comparisons. Link from its collection. |
| [/docs/examples/elements/ring/](/docs/examples/elements/ring/) | Builder · comparison-rail | **Keep** the ring for testing carousel-to-detail selection and return. |
| [/docs/examples/elements/torus-knot/](/docs/examples/elements/torus-knot/) | Builder · product-grid | **Keep** the separate knot URL for linked-grid testing. No new lesson needed. |
| [/docs/sections/detail-page/](/docs/sections/detail-page/) | Returning reader · shared-stage | **Keep redirect** to [/docs/detail-pages/](/docs/detail-pages/). |
| [/docs/sections/summaries/](/docs/sections/summaries/) | Returning reader · comparison-rail | **Keep redirect** to [/docs/detail-pages/summaries/](/docs/detail-pages/summaries/). |
| [/docs/interaction/media/](/docs/interaction/media/) | Returning reader · media-switch | **Keep redirect** to [/docs/detail-pages/media/](/docs/detail-pages/media/). |

## Proposed information architecture

Keep Getting Started as the single short path from installation to one linked poster and model. Keep the existing chapter labels and routes where possible. Show a short list within each chapter.

1. **Foundations** · Page Sections, shell, assets, layout and fallback.
2. **Content pages** · composition, Hero, cards, carousel and surfaces.
3. **Detail pages** · structure, summary, media, zoom and minimap, spatial views, assembly, inspection and responsive layout.
4. **Appearance and interaction** · themes, inputs, orientation and messages.
5. **Advanced** · navigation, transitions and performance.
6. **Reference** · components, types, API, tokens, detail and reading pane geometry.
7. **Examples** · working collections, media, docking and pane. Link individual example products from the collections.

**Create** three task guides under Detail pages. Assembly needs ordered step data, a completed overview, current and installed parts, step persistence and a download fallback. Inspection needs target identity, grouping, accessible table callbacks, model picks and occlusion. Separate them so a connector inventory requires no sequence or building tutorial. Zoom and minimap needs one searchable diagram of rail, dock, zoom, reset and exceptions. Keep pose, headings and the feature line together at [features](/docs/detail-pages/spatial-sections/#features). It already answers how to point to a feature. A fourth guide would duplicate the shared camera recipe. Add an input comparison within Interaction with one SpaceMouse setup section.

Keep old fragments at [assembly](/docs/detail-pages/spatial-sections/#assembly) and [inspection](/docs/detail-pages/spatial-sections/#inspection) with short summaries and forward links. Fragments are not sent to a server. Whole-page redirects alone cannot preserve their intent. Retain the three existing compatibility entries, check external README and package links, catalog order, search and previous/next links before moving any content. Preserve incoming anchors or explicitly map them on a retained page. No external traffic or deployed redirects were checked.

## Prioritized acceptance list

| Priority | Task and evidence | Completion check |
|---|---|---|
| P0 · integration | Reconcile Getting Started, foundations and package peer guidance with `packages/sveltekit/package.json` and `packages/core/package.json`. Both consume Page Sections 0.9.3 locally. Verify actual release channel at publication. | A clean example using the displayed command resolves one compatible Page Sections version, builds and renders the poster and live view. |
| P0 · integration | Show ordinary matching before experimental source-first setup. Use `packages/core/src/stage/LiveEnvironmentFlight.ts` matchesProduct and `packages/sveltekit/src/stage/Stage.svelte`. | A copiable example reaches M750 and returns without the flag. Changing placement explains loss of a live match. A duplicate carousel does not steal the Hero click. Direct, offscreen and reduced-motion cases document the fallback. |
| P0 · accuracy | Correct the 80 px claim against `packages/core/src/spatial-element/spatialHero.ts` spatialHeroCompactHeight. Distinguish menu sizing, optional override and no-JS behaviour. | Default is 66 px with working script. A static reload shows content and no scripted contraction. The capability matrix matches the [observations](feature-inventory.md#fallback-observations). |
| P1 · story | Publish the map task and resolve the two wide-view uncertainties in the [run log](feature-inventory.md#verification-log). | Searching “minimap” finds one task with an annotated corner, a compact split exception and a tested reset path. Verify wide inspection zoom and wide wheel restoration before claiming them. |
| P1 · story | Separate Assembly and Inspection samples. `packages/sveltekit/src/spatial-element/SpatialAssemblySection.svelte` keeps a stable pressed label and changes the tooltip. The current English default reads “Fokus on new parts”. | Verify the localized label, tooltip and pressed state independently. Follow door 22 → 19, leave and return, pick from overview, filter tools, then reverse-pick a part. Old links still explain the right task. |
| P1 · story | Document keyboard targets, restored focus, disabled controls and occluded hover. Make host features such as search and commerce explicit. | ArrowRight on a dot updates the selected summary. A product link opens another tab. A row previews a partly hidden silhouette before activation. Test with reduced motion and keyboard only. |
| P2 · editorial | Compare panel presets and qualify input claims. | An annotated scene separates CSS blur, displaced backdrop samples and specular sheen. Record driver, permission, touch and sensor acceptance on real devices before publishing claims. |
| P2 · maintenance | Reduce repeated configuration and retire internal test matrices from the reading path. | One shortest recipe per task remains discoverable. Test old links with JS on and off, rebuild the reference, compare menu and catalog and crawl the static output. |

**Verification boundary.** The checks cover existing local routes and IDs in rendered HTML, including compatibility targets. New guides, future Features URLs, public deployments, external package links and hardware acceptance remain unchecked. Source and browser checks are recorded in the [inventory](feature-inventory.md#verification-log). No redirects or navigation changes are implemented.
