# Features · editorial coverage

Review of the original notes in brief 04, [inventory](feature-inventory.md), [stories](feature-stories.md), [documentation audit](documentation-audit.md) and first implementation at `217d499`. The new brief determines order and presentation. The inventory records separate technical and behaviour checks for each matching ID. This review does not turn earlier hardware assumptions into test results.

Each topic below names a rendered URL. **Covered** means the statement appears in the copy and follows the implementation. **Scoped** gives the condition, **Corrected** records the reason for a narrower claim, **Open** records a remaining verification. File names refer to the stage and catalog under `packages/core/src`, the spatial components under `packages/sveltekit/src/spatial-element`, and the website under `apps/website/src`.

## Overview and first edition

| Visible location | Status | Notes carried over |
| --- | --- | --- |
| `/features/#principles` | Covered | HTML and models share the page. A familiar object keeps the reader oriented across navigation. Text, links and images precede optional live rendering. These are the three former principles. |
| `/features/#room-flight` | Covered | Former opening film. Desk to M750 and Back now has a labelled poster, title and deliberate playback. |
| `/features/#focus-zoom` | Covered | Zoom clearance and return share one clip. Both deep links are present. The old `#adaptive-minimap` lands on the same heading. |
| `/features/#material-surfaces` | Covered | Same watch and price panel, with movable divider. |
| `/features/#comparison-rail` | Covered | Industrial comparison on the arrow keys. |
| `/features/#build-return` | Covered | Step 22, parts list and return. |
| `/features/#accessible-baseline` | Covered | Two recorded workstation views. The switch changes screenshots only. |
| `/features/#explore` | Covered | The three illustrated links replace category cards. The old foundations and content-pages IDs remain, with their former lists distributed below. |

The old detail opening, inspection list, guided views, zoom and assembly rows keep their IDs. The controller supplement is visible in the list section. The rail, header and zoom strip moved to the map. The original drawing and manual examples stay associated with the workstation. The former detail fragments `#part-outlines` and `#adaptive-layout` lead to cross-links to Foundations. `#offline` still opens the document block. The old horizontal chapter bar and automatic playback were expressly retired.

## Foundations

### `/features/foundations/#shared-stage`

Evidence · BrandStageShell, Stage, LiveEnvironmentFlight and the desk example.

- Covered · The camera and object are part of normal HTML page composition. The stage can survive a route change while labels, article and actions change.
- Scoped · A shared renderer alone cannot guarantee a move. A matching source, placement and environment matter. A direct load opens at the destination.
- Covered · The desk recording and link to the specific collection transition show travel in both directions. The original mobile OS analogy is design motivation, with no platform guarantee.

### `/features/foundations/#adaptive-layout`

Evidence · responsiveLayout, the workstation layout comparison and the shared Page Sections grid.

- Covered · Seven sizes cover the phone, portrait tablet, conventional desktop and wide workspace. Stacked model and copy also work beyond small widths in portrait.
- Covered · The additional scrolling pane leaves the product in sight on large work surfaces. Full-size links preserve drawing and UI detail.
- Corrected · Physical inches, including the proposed 54-inch example, do not determine the layout. The trigger uses 2,300 CSS pixels and at least 512 usable pixels of height.

### `/features/foundations/#material-surfaces`

Evidence · spatialTheme.ts, panelContext.ts, PanelPresentationController, website theme.ts and the watch captures.

- Covered · Panels and controls accept configurable finishes and tint. The copy shows the legibility tradeoff and mentions light and dark themes.
- Covered · Frosted softens the background behind text. Solid gives an opaque surface. Glass leaves detail visible with edge distortion and sheen.
- Corrected · The optical effect samples the scene. The design analogy to Liquid Glass does not establish physical reflections, traced refraction or a comparison with every CSS technique.
- Corrected · The underlying panel type documents Glass as a fallback. The public createSpatialTheme factory specifies Frosted. The site uses Frosted for ordinary and Industrial views and Glass for Exclusive. The text describes the theme.

### `/features/foundations/#part-outlines`

Evidence · InspectionOutlinePass, OutlineInk, outlineStroke, highlighting.app.ts and the drawer comparison.

- Scoped · Local contrast adapts to light and dark backgrounds. There is no guarantee for every colour combination.
- Covered · A broken, quieter edge traces the hidden stretch of the drawer. Hover and focus preview it, selection adds persistent tint.
- Scoped · A list can select even a fully hidden target. A direct pick still requires an exposed surface.

### `/features/foundations/#native-navigation`

Evidence · SpatialCardGridSection, SpatialCarouselSection, SpatialHeroScene and the inventory fallback probes.

- Covered · Product titles and the active carousel link support context menus, new tabs and modified clicks. Browser Back preserves a path to the collection.
- Scoped · Tab and Enter operate links and controls. Arrow keys move carousel selection when a selector has focus. Free orbit uses a pointer.
- Corrected · A canvas hit is distinct from an anchor. The text directs the user to the real product link instead of promising a context menu on every pixel.

### `/features/foundations/#input-ownership`

Evidence · detailInput.ts, SpatialElementInteractionController, SpatialHeroScene, messages.ts and browserPinch.ts.

- Covered · A mouse drag turns the object. Ordinary wheel input scrolls. Ctrl or Command with the wheel zooms toward the pointer.
- Covered · Detail touch starts over the model for orbit and outside its interaction area for page scrolling. Two-finger pinch targets the midpoint. Right drag or a two-finger drag pans when zoomed.
- Scoped · A horizontal start can take rotation on a hero or card. Vertical intent scrolls. A compatible trackpad can pinch to zoom and move horizontally through the carousel. This is separate from browser zoom.

### `/features/foundations/#device-motion`

Evidence · listDeviceOrientation, CarouselDeviceCamera and deviceOrientation on the website shell.

- Covered · A small perspective change reveals depth and suggests interaction. Calibration and suspension during scrolling keep it restrained.
- Corrected · Lists and carousels have automatic support. The website opts in elsewhere. Secure access, sensor availability, a possible permission gesture and motion preferences limit the effect.
- Open · No physical phone or permission prompt was exercised in this pass.

### `/features/foundations/#space-mouse`

Evidence · SpaceMouseAdapter, SpaceMouseControl and SpatialElementHelp.

- Covered · Push, pull and twist explain translation and rotation on six axes while the other hand operates the pointer.
- Corrected · The optional bridge belongs to supported desktop detail views. Cards and heroes have separate input. A compatible device, driver service and local access are required.
- Open · Physical hardware and driver connection need a separate check. The link opens interaction help, the closest existing guide.

### `/features/foundations/#accessible-baseline`

Evidence · browser comparison on Industrial with WebGPU blocked and with scripting off, workstation captures, feature SSR tests and inventory fallback table.

- Covered · Keyboard focus, reduced automatic motion, HTML information and PDF access remain part of the reading path. No certification claim.
- Scoped · JavaScript with WebGPU enables turning, picking and builds. Without GPU support, posters, thumbnail switching and the shrinking header remain.
- Corrected · With scripting off the hero scrolls away. Links, scrollable carousel images, product information and downloads remain. A scripted build and selection controls cannot be assumed.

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
- Covered · The workstation has a visible fan of five supplied preview sheets, its original 20-page German PDF and its own showcase link. The car video links to Maxi. No guide was reassigned.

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
- Scoped · List groups and individual model picks differ. Hidden parts remain reachable through rows. The outline comparison now lives at `/features/foundations/#part-outlines`.

### `/features/detail-pages/#section-fullscreen`

Evidence · detail view switch, assembly fullscreen test and inventory inspection probe.

- Covered · Active assembly keeps step controls. Inspection retains filter and selection. Return to Detail view continues the article.
- Scoped · This task requires an active spatial section. Portrait layouts may stack, and a wide embedded panel becomes independent in fullscreen.

## Media backlog

All ten entries below are explicitly marked planned videos in `lib/features/media.ts`. Replace the media key of the topic in `catalog.ts` when a suitable recording is available. Related alternatives are context only. They do not purport to demonstrate missing interactions.

| Page | ID | Desired video | Available context |
| --- | --- | --- | --- |
| Foundations | native-navigation | Open active product in another tab | Carousel clip shows keyboard selection only |
| Foundations | input-ownership | Pinch and pan with visible fingers | Ratchet zoom clip |
| Foundations | device-motion | Tilt a phone, let the desk settle | Desk still |
| Foundations | space-mouse | Controller and workstation moving together | Workstation layout still |
| Content pages | model-hints | Initial scan, keyboard focus and replay | Mouse flight includes pointer interaction |
| Content pages | compact-hero | Contract the hall and return to top | Static room view |
| Content pages | product-grid | Turn a profile inside its card | Industrial grid live link |
| Content pages | scene-cards | Move across the room card and enter it | Desk still |
| Detail pages | media-switch | Workstation to drawing and back | Rail strip and on-site drawing |
| Detail pages | section-fullscreen | Filter tools and open the task at full size | Tool inventory clip |

The eight existing recordings and posters are retained. The metadata durations in seconds are 8.70 for room-flight, 6.93 for adaptive-minimap, 5.70 for comparison-rail, 8.23 for build-return, 7.40 for part-history, 6.87 for linked-inventory, 5.73 for guided-features and 6.27 for guided-build. The visible badge uses one decimal place. The three chapter pictures remain in the compact closing links.

## Editorial and verification boundaries

- The audit still calls for task guides for assembly, inspection, map reset and SpaceMouse. The current links reach spatial sections, docking, zoom, interaction help and the view switch. The native link topic points to shared navigation. No new Docs fragments were invented.
- The hero height prose in older Docs and the low-level panel default can mislead readers. This review follows the observed 66 px header and the public theme constructor. Documentation editing is deferred.
- Real motion permissions, driver access, physical trackpads and device-specific map placement remain hardware checks. The site avoids unconditional support or persistent storage claims.
- The feature browser suite checks rendered HTML, local destinations, both navigation columns, keyboard selection, explicit playback, native controls, responsive rows, search, history and the existing PDF paths. Review captures are local artifacts, outside the package.

## Local acceptance pass

- The static output contains 6 overview entries followed by 9, 7 and 9 canonical sections on the respective chapters. Header, breadcrumbs and both sidebars use the website navigation and Page Sections 0.10.0. The left, centre and right edges matched Documentation at 1920 × 900.
- The common row uses Section registration and the Page Sections grid scope. Its inner container query places media between explanation and actions when the central column is narrow. This reading order is why a local row replaces the previous alternating MediaTextSection.
- Chrome checks covered 1920 and 1440 × 900, 820 × 1180 and 390 × 844 with light and dark themes. No document exceeded its viewport width. Native HTML checks used a separate context with JavaScript disabled. The compact menu, direct anchors, search, reload and Back were exercised.
- All seven feature browser tests passed. The production build, Svelte diagnostics, formatting, boundaries and documentation checks passed. The external Page Sections components page returned HTTP 200 and contained the organisms list.
- Local desktop overviews use a tall viewport at 1920 px width because the virtual scrolling layer clips ordinary full-page screenshots. Mobile crops use 390 × 844. The eight review files live under `.artifacts/features-04/review/` and are excluded from Git.
