# Features · editorial coverage

Review of the original notes in brief 04, [inventory](feature-inventory.md), [stories](feature-stories.md), [documentation audit](documentation-audit.md) and first implementation at `217d499`. The new brief determines order and presentation. The inventory records separate technical and behaviour checks for each matching ID. This review does not turn earlier hardware assumptions into test results.

Each topic below names a rendered URL. **Covered** means the statement appears in the copy and follows the implementation. **Scoped** gives the condition, **Corrected** records the reason for a narrower claim, **Open** records a remaining verification. File names refer to the stage and catalog under `packages/core/src`, the spatial components under `packages/sveltekit/src/spatial-element`, and the website under `apps/website/src`.

## Overview and first edition

| Visible location | Status | Notes carried over |
| --- | --- | --- |
| `/features/#principles` | Covered | HTML and models share the page. A familiar object keeps the reader oriented across navigation. Text, links and images precede optional live rendering. These are the three former principles. |
| `/features/#room-flight` | Covered | Former opening film. Desk to M750 and Back now has a labelled poster, title and visible-only playback. |
| `/features/#focus-zoom` | Covered | Zoom clearance and return share one clip. Both deep links are present. The old `#adaptive-minimap` lands on the same heading. |
| `/features/#material-surfaces` | Covered | Same watch and price panel, with movable divider. |
| `/features/#comparison-rail` | Covered | Industrial comparison on the arrow keys. |
| `/features/#build-return` | Covered | Step 22, parts list and return. |
| `/features/#accessible-baseline` | Covered | Hex key product page with and without JavaScript, separated by a slider. |
| `/features/#explore` | Covered | The three illustrated links replace category cards. The old foundations and content-pages IDs remain, with their former lists distributed below. |

The old detail opening, inspection list, guided views, zoom and assembly rows keep their IDs. The controller supplement is visible in the list section. The rail, header and zoom strip moved to the map. The original drawing and manual examples stay associated with the workstation. The outline comparison follows inspection on Detail pages. The detail fragment `#adaptive-layout` links to the four screen sizes on Foundations. `#offline` still opens the document block. The old horizontal chapter bar was retired. A subsequent playback request enabled muted loops in view, with an explicit play action for reduced motion.

## Foundations

The page has seven main headings. Search includes the group headings and all eight subtopics. The local menu lists just the seven main sections.

| Anchor | Demonstration |
| --- | --- |
| #shared-stage | Workbench scene card to category, open case, close-up and return |
| #adaptive-layout | Four captures of the same K860 detail page across seven supported sizes |
| #lighting | Same workstation, camera and viewport in light and dark themes |
| #material-surfaces | Glass and frosted corner. The recording fixture selects the finish. Visitors do not have a finish toggle. |
| #live-interaction | Mouse hover and device orientation on the Consumer desk |
| #input-ownership | Links to touchscreen, trackpad, mouse and keyboard, and SpaceMouse |
| #made-for-everyone | Progressive enhancement on the hex key detail and accessible carousel navigation |

## Content pages

### `/features/content-pages/#composition` and `#page-heading`

- Covered · Ordinary Page Sections and spatial sections can be mixed. A Spatial Object is one mouse and a Spatial Scene supplies a shared desk, camera, light and neighbours. The public Page Sections components overview includes the section list at `#organisms`.

### `/features/content-pages/#room-hero`

Evidence · spatialHero.ts, SpatialHeroSection and segmentHeroes.ts.

- Covered · Multiple products share scale and a support in the hall. Pointer movement, permitted tilt and deliberate rotation show the surroundings.
- Corrected · Full height is the default. A shorter view reveals more content. Industrial uses two thirds capped at 720 px, so half height is only a possible choice. Portrait can have its own arrangement.
- Covered · An authored poster holds the place while loading and when 3D is unavailable.

### `/features/content-pages/#model-hints`

Evidence · HeroHighlight, SpatialHeroSection and the showcase segment route.

- Scoped · The initial outline scan is off by default. The site enables it with replay. Scrolling and reduced motion can suppress the opening effect.
- Covered · Hover and keyboard focus distinguish one interactive object in the accent colour. Selection opens its product page.

### `/features/content-pages/#compact-hero`

Evidence · SpatialHeroSection return action and browser fallback probes at scroll position 880.

- Covered · The camera settles as the header contracts. The remaining room identifies the collection and links back to the top. The scroll header is optional.
- Corrected · With JavaScript and no WebGPU the measured height was 66 px. With scripting off the hero top was −880 px, with unchanged height. No separate WebGL renderer is promised.

### `/features/content-pages/#comparison-rail`

Evidence · SpatialCarouselSection, the two Industrial rails and the Sample Solutions recording.

- Covered · Several models appear together. The central selection has space for features, a summary and an action such as a supplier link.
- Covered · Mouse drag, swipe, horizontal trackpad input, arrows and dots change selection. The row coasts and slows. The perspective responds to page scrolling.
- Covered · Arrow keys act on focused selectors. A neighbour becomes active. Its title and active model link open details, with browser link actions available.
- Scoped · Default index zero, configurable position or product identity. Both Industrial examples choose the second product.
- Corrected · Without WebGPU or JavaScript a native strip and real product links remain. Animated controls, dynamic summaries and motion are enhancements.

### `/features/content-pages/#product-grid`

Evidence · SpatialCardGridSection, CatalogTransition and the profile link in Industrial.

- Scoped · A Page Sections CardGrid supplies layout conventions, text and links. The upgrade also needs a spatial stage, data and posters.
- Covered · Multiple rows suit large collections. The carousel instead gives one product a detailed summary.
- Covered · Pointer entry and supported tilt give a gentle preview. Dragging turns one object before navigation.
- Covered · Images and anchors preserve browsing, including native tabs, when scripts or GPU support are missing.

### `/features/content-pages/#scene-cards`

Evidence · ScenePreviews, the Showcase overview and its scene definitions.

- Covered · The portal shows a complete room and relationships between products. A product card instead turns one object.
- Scoped · The scene can be shared with the destination. A light or dark poster can precede live rendering. A new page starts from its own camera angle.

### `/features/content-pages/#room-flight`

Evidence · LiveEnvironmentFlight, Stage and the M750 recording.

- Covered · The camera approaches the chosen product, neighbours yield, support and contact shadow stay in the shared environment. Back returns to the room. A support can recede for a view from below.
- Scoped · Identity, compatible levels of detail, placement, lighting and surroundings govern the camera move. Visible card and carousel sources pass on their own framing. Direct links and reduced motion need no full flight.

## Detail pages

### `/features/detail-pages/#media-switch` and `#page-heading`

Evidence · SpatialElementPage, SpatialElementMediaRail and the workstation front elevation.

- Covered · The product shares the page with properties, actions and article content. Its media rail can switch between model, product images, drawings and videos.
- Scoped · Fit is per item. A drawing can stay entirely visible while an environmental photograph fills its frame. Select the model to return. A guided spatial section can also reselect it.
- Covered · The former wide example now lives at `/features/foundations/#adaptive-layout` with a visible return path from the media discussion.

### `/features/detail-pages/#focus-zoom`

Evidence · SpatialElementInteractionController.getRevealFocus, PanelPresentationController and the ratchet recording.

- Covered · Zoom clears controls and moves panels to the edge. Orbit and pan expose a detail. The preview gives orientation. Zooming out or selecting the map restores the wider view.
- Scoped · A guided section can frame a feature. Additional user zoom drives interface clearance.

### `/features/detail-pages/#adaptive-minimap`

Evidence · SpatialElementMediaRail.updateDock, MinimapController, MinimapGeometry and detail-minimap-corner.app.ts.

- Covered · Normal media thumbnail, docked reminder and zoom map appear together as three labelled views.
- Covered · On a complex or repetitive model the sharp window localises the visible region. Surrounding blur, accent stroke and changing corner radii distinguish the window as it approaches a corner.
- Scoped · Hover enlargement is configurable. Pointer motion or permitted sensor motion can shift perspective.
- Corrected · The map can reset zoom. Its position and availability depend on layout and focus. A wide assembly or inspection section can hide the rail until zoom. A header may show the whole product while a zoom map follows the build. No promise of a fixed corner or an always-visible reset.

### `/features/detail-pages/#guided-features`

Evidence · SpatialFeatureSection and the Zyklop Speed feature sequence.

- Covered · The locking button and spinning sleeve illustrate product benefits. A connector is another possible target. Text, photos or video can explain a position.
- Covered · Stacked feature sections can alternate the panel side. The camera approaches each feature with its own pose and magnification on scroll.
- Scoped · A line from heading to model depends on an authored anchor.

### `/features/detail-pages/#guided-build` and `#offline`

Evidence · SpatialAssemblySection, showcase assembly data, documents.json and the PDF download tests.

- Covered · Guided construction is shown on a brick model and the workstation. Flat-pack furniture in the notes is another possible use. No furniture partner integration is implied.
- Covered · The initial completed overview offers a start action. Previous, Next and slider remain alternative entries. There is a final overview beyond the last instruction.
- Covered · Per-step text, part pictures and quantities support complex builds. Focus can grey earlier pieces while new pieces keep their colour.
- Covered · Tray hover or selection can locate a piece hidden behind others. The installation-step pick has a separate section.
- Covered · The workstation links to a 24-page Spatial Elements guide with 35 illustrated steps and a responsive preview of three, five or seven sheets. The car video links to Maxi. No guide was reassigned.

### `/features/detail-pages/#build-return`

Evidence · Maxi recording and inventory browser probe with stored step 22 and complete effective model.

- Covered · A partial build transitions to the complete model for the previous or following section. A linear sweep reverses on return. The video follows the parts-list path.
- Scoped · Step 22 survives the in-page excursion. Section state does not promise persistence across reloads. Ordinary copy after a final construction section can leave the partial model active.

### `/features/detail-pages/#part-history`

Evidence · Maxi placement data, inventory step probe and part-history recording.

- Covered · At step 22 the left door tooltip gives step 19. A pick moves the slider and selects that placement. This uses the verified left door example.
- Scoped · Installed parts in the completed overview also work when mapped to a step. An individual instance differs from a grouped tray entry.

### `/features/detail-pages/#linked-inventory`

Evidence · SpatialInspectionSection, InspectionTable, inspectionData, the tool case recording and FKL003 still.

- Covered · The tool case, brick inventory and electronics terminals have distinct live links. CAN field bus identifies the controller terminals.
- Covered · Rows can show key properties, quantities and size. Filtering and column sort are features of the example table.
- Covered · Hover works in both directions. Focus gives a temporary preview. A row or model selection persists until cleared or changed. A clipped section can move into view.
- Scoped · List groups and individual model picks differ. Hidden parts remain reachable through rows. The outline comparison now lives at `/features/detail-pages/#part-outlines`.

### `/features/detail-pages/#section-fullscreen`

Evidence · detail view switch, assembly fullscreen test and inventory inspection probe.

- Covered · Active assembly keeps step controls. Inspection retains filter and selection. Return to Detail view continues the article.
- Scoped · This task requires an active spatial section. Portrait layouts may stack, and a wide embedded panel becomes independent in fullscreen.

## Media completion

The ten planned videos are now in the catalogue. See the [recording log](../../tooling/features/README.md) for reproduction steps, input simulations, dimensions and measured durations. The site pauses clips when less than a quarter remains in view or the document is hidden. Manual pauses persist across scrolling. Reduced motion keeps playback user-initiated.

| Page | ID | Recording |
| --- | --- | --- |
| Foundations | shared-stage | journey |
| Foundations | mouse-hover | hover |
| Foundations | touchscreen | gestures |
| Foundations | trackpad | trackpad |
| Foundations | mouse-keyboard | wheel |
| Foundations | device-motion | tilt |
| Foundations | space-mouse | controller |
| Content pages | model-hints | scan |
| Content pages | compact-hero | compact-header |
| Content pages | product-grid | cards |
| Content pages | scene-cards | scenes |
| Detail pages | media-switch | rail-switch |
| Detail pages | section-fullscreen | fullscreen |

All 21 recordings have posters, accessible names and controls. Duration and interaction badges have been removed from all chapters.

## Editorial and verification boundaries

- The audit still calls for task guides for assembly, inspection, map reset and SpaceMouse. The current links reach spatial sections, docking, zoom, interaction help and the view switch. The native link topic points to shared navigation. No new Docs fragments were invented.
- The hero height prose in older Docs and the low-level panel default can mislead readers. This review follows the observed 66 px header and the public theme constructor. Documentation editing is deferred.
- Real motion permissions, driver access, physical trackpads and device-specific map placement remain hardware checks. The site avoids unconditional support or persistent storage claims.
- The feature browser suite checks rendered HTML, local destinations, both navigation columns, keyboard selection, explicit playback, native controls, responsive rows, search, history and the existing PDF paths. Review captures are local artifacts, outside the package.

## Original four-page acceptance pass

- The static output contains 6 overview entries followed by 9, 7 and 9 canonical sections on the respective chapters. Header, breadcrumbs and both sidebars use the website navigation and Page Sections 0.10.0. The left, centre and right edges matched Documentation at 1920 × 900.
- The common row uses Section registration and the Page Sections grid scope. Its inner container query places media between explanation and actions when the central column is narrow. This reading order is why a local row replaces the previous alternating MediaTextSection.
- Chrome checks covered 1920 and 1440 × 900, 820 × 1180 and 390 × 844 with light and dark themes. No document exceeded its viewport width. Native HTML checks used a separate context with JavaScript disabled. The compact menu, direct anchors, search, reload and Back were exercised.
- All seven feature browser tests passed. The production build, Svelte diagnostics, formatting, boundaries and documentation checks passed. The external Page Sections components page returned HTTP 200 and contained the organisms list.
- Local desktop overviews use a tall viewport at 1920 px width because the virtual scrolling layer clips ordinary full-page screenshots. Mobile crops use 390 × 844. The eight review files live under `.artifacts/features-04/review/` and are excluded from Git.
