# Spatial Elements · Feature inventory

**Local snapshot · 18 December 2026** · `codex/industrial-hall-lighting` at `dbac8727d1529dff7a6d92ccfd8e3579a71760e9` plus the working tree. This is a review for the first stable release. It makes no claim about production URLs, published binaries or other devices. See [stories](feature-stories.md) and [documentation audit](documentation-audit.md).

## Scope and evidence

- The starting status had 149 entries. The local versions include changes to the hall and its lights, media, product grouping, carousel start, outlines, focus and sequence rendering, portrait layout, picking, gestures, navigation and tests. The room capture fix and regression checks in this session are additional. Treat results for those areas as working-tree behaviour. No capability from another branch is counted. No branch-only candidate was needed to explain these flows.
- Both workspace packages are 1.0.0-beta.26. The baseline uses Page Sections core/Svelte 0.9.3, Three 0.187.0, Svelte 5.59.1, Kit 3.4.0, Playwright 1.65.1 and 3Dconnexion JS 0.8.1. Start at `packages/core/src/index.ts` (data, layout, assets, stage) and `packages/sveltekit/src/index.ts` (components and navigation). Earlier list/carousel names are aliases. The beta changelogs and `apps/tests/src/routes/(registered)/story/[slug]/+page.svelte` are discovery aids. The current website is the proof surface. The two timing reports concern its Industrial workstation. No fixes to other features were attempted as part of this inventory.
- Used the existing local preview on port 4175, rebuilt from source. Reviewed all five segments and the built route set (40 Showcase pages including the index and five landings), catalog, examples and reference. No new public routes. Widths below are CSS pixels. Chrome with WebGPU enabled locally cannot certify Safari, real touch, scroll momentum, accessibility with assistive technology or performance on another GPU.
- **B** browser observation, **T** executed test, **C** source finding, **?** unresolved. No B/T means code evidence only. For live 3D assume JS, working WebGPU, a mounted stage and loadable assets unless stated. A URL opens the page, then perform the indicated action. Under **C**, `G/` expands to `packages/core/src/stage/`, `K/` to `packages/core/src/catalog/`, `S/` to `packages/sveltekit/src/spatial-element/`, `W/` to `apps/website/src/lib/showcase/` and `R/` to `apps/website/src/routes/showcase/`. File stems identify the component or class unless a member is named. Docs links refer to built HTML. Proposed revisions have no assumed anchors.
- **+** denotes a distinct discovery or an important capability missing from the notes. Category, title, source and status in this register form part of each profile below. Placement **lead** means Features overview, **chapter** means its category page. Internal mechanisms explain an effect and are not separate installation steps.

## Register · 25 main features

### Foundations · 9

| ID | Title | Origin and status |
|---|---|---|
| [shared-stage](#shared-stage) + | One stage across pages | Kit + core, implemented |
| [native-navigation](#native-navigation) | Links that stay links | HTML + Kit, implemented |
| [accessible-baseline](#accessible-baseline) | Read before rendering | HTML + Kit + site assets, partial interaction |
| [adaptive-layout](#adaptive-layout) | Room to read | Page Sections + spatial layout, implemented |
| [material-surfaces](#material-surfaces) | Readable layers | Core + Kit + site presets, implemented |
| [input-ownership](#input-ownership) | Scroll or inspect | Core, implemented |
| [device-motion](#device-motion) | Tilt to look around | Core + Kit, conditional |
| [space-mouse](#space-mouse) | Navigate with a SpaceMouse | Optional bridge, conditional |
| [part-outlines](#part-outlines) | Follow a hidden edge | Core rendering, implemented |

### Content Pages · 7

| ID | Title | Origin and status |
|---|---|---|
| [room-hero](#room-hero) | Explore a setting | Kit + authored scenes, implemented |
| [model-hints](#model-hints) | Find interactive products | Core + Kit, opt-in |
| [compact-hero](#compact-hero) | Keep a way back | Kit, implemented with JS |
| [scene-cards](#scene-cards) | Look into a room | Kit + core, implemented |
| [product-grid](#product-grid) | Turn before opening | Page Sections layout + spatial cards, implemented |
| [comparison-rail](#comparison-rail) | Compare in place | Kit + core, implemented |
| [room-flight](#room-flight) + | Follow a product out and back | Core + Kit, conditional |

### Detail Pages · 9

| ID | Title | Origin and status |
|---|---|---|
| [media-switch](#media-switch) + | Switch between views | Kit, implemented |
| [focus-zoom](#focus-zoom) | Clear the view | Core, implemented |
| [adaptive-minimap](#adaptive-minimap) | Keep your bearings | Core + Kit, conditional |
| [guided-features](#guided-features) | Point to a detail | Kit + authored views, implemented |
| [guided-build](#guided-build) | Build at your pace | Core + Kit + site guide, implemented |
| [build-return](#build-return) | Leave a step and resume | Core, implemented |
| [part-history](#part-history) + | Find the step from the part | Core + site mappings, implemented |
| [linked-inventory](#linked-inventory) | Connect a row and a part | Kit + site table, implemented |
| [section-fullscreen](#section-fullscreen) + | Keep the task in fullscreen | Kit + core, conditional |

## Foundations

### shared-stage

Keep the current object in view while its page arrives. Mount one persistent shell around routes and supply stable element data, geometry and posters. The asset manager can use a preview/detail pair. A cold URL has no moving source. Ordinary matched transitions work without experimental staging. Preparing endpoints alone does not start the optional source-first path.

**C** `S/../stage/Stage.svelte` checks for the stagedNavigation query key and an enhanced experience, `K/assets/SpatialElementAssetManager.ts`, `K/CatalogTransition.ts`. **B** the Consumer return below worked without that key. **?** No separate staged latency measurement. Try [/showcase/consumer/](/showcase/consumer/), open the mouse and go Back. [Persistent layout](/docs/foundations/page-shell/#persistent-layout) covers ownership. [Transition introduction](/docs/advanced/transitions/#introduction) needs a normal-path example first. **Docs only**, lifecycle diagram.

### native-navigation

Open a second product without giving up the first. Tab to a product title, use Enter or open its native link in another tab. The spatial hit target and the DOM link are distinct. A Hero canvas picks geometry and routes activation through a link. Do not promise a browser context menu at every canvas pixel. Restored focus should not trigger another deliberate product pick.

**C** `S/SpatialCardGridSection.svelte`, `S/CarouselSpatialElement.svelte`, `S/SpatialHeroSection.svelte` model-links, `G/SpatialHeroScene.ts` pointer handling. **B** Ctrl-click on Profile opened a second tab in both fallback contexts. Enter on the M750 link and Back worked. Try the Profile title on [/showcase/industrial/](/showcase/industrial/). [Navigation](/docs/advanced/navigation/#shared-elements) explains matching, lacks a modifier-key example. **Chapter**, cursor and visible tab bar.

### accessible-baseline

Read product information while the model loads or when rendering fails. Supply HTML copy, actual links, poster dimensions, alternatives and a useful download. Page content comes first. The site's delayed notice and noscript copy belong to the website. Reduced motion also changes behaviour on capable devices, including travel and automatic hints.

**B** see the matrix below, including reduced-motion fallback runs. **C** `S/../stage/Stage.svelte`, `S/SpatialElementPage.svelte`, `apps/website/src/routes/+layout.svelte`. Try [/showcase/industrial/item-workstation/](/showcase/industrial/item-workstation/) with JS disabled before reload. [Posters](/docs/detail-pages/accessibility/#posters) gives a good starting recipe but needs a matrix. **Lead**, paired stills.

### adaptive-layout

Read beside the product when space permits. Resize [/showcase/industrial/item-workstation/](/showcase/industrial/item-workstation/) from a phone to 2754 × 980 and scroll inside the reading pane. The public layout resolves seven sizes. At 2300 px and at least 512 usable pixels high the wide composition can split. A safe-area deduction can change that decision. Portrait split sections stack even beyond small widths. The embedded panel and the page layout are separate choices.

**C** `packages/core/src/spatial-element/responsiveLayout.ts` resolveDetailLayout, sibling `SpatialElementPaneController.ts`, `S/SpatialSectionFrame.svelte`. **B/T** 390 px and wide rail states sampled. **?** No physical 54-inch test. [Ultrawide](/docs/detail-pages/responsive-layout/#ultrawide) and [geometry](/docs/advanced/reading-pane/#geometry) explain the two scroll owners. **Chapter**, paired widths with scroll markers.

### material-surfaces

Keep labels readable over moving detail. Compare the summary over the industrial hall with [/showcase/exclusive/chronograph/](/showcase/exclusive/chronograph/). Switch theme and move the watch behind a panel edge. Default and Industrial site palettes request frosted surfaces. Exclusive requests glass. The panel theme also supports solid. The package glass default is separate from site choices.

**C** `apps/website/src/lib/theme.ts` websiteTheme, industrialTheme, watchesTheme, `S/../stage/Panel.svelte` CSS backdrop-filter and surface layers, `G/LiquidGlassPanel.ts` refractionOffset and sheenMaterial. Frosted blurs the backdrop in CSS. The GPU glass path displaces samples of the captured backdrop near edges and draws controlled specular sheen. These are screen-space effects. There is no proof of ray-traced reflections, physical optical accuracy or impossibility in CSS. **?** Compare a moving straight edge on hardware before publishing a close-up. [Panel schema](/docs/reference/types/#stage-panel-theme) gives controls but lacks that comparison. **Chapter**, matched crops.

### input-ownership

Scroll past a product or move in for a closer look. On [/showcase/consumer/logitech-m750/](/showcase/consumer/logitech-m750/) scroll outside the model, then aim at the wheel and use modified wheel zoom. Detail accepts orbit and two-finger pinch around the midpoint, with panning when zoomed. Wheel modifiers, browser gestures and ordinary scrolling are distinguished. On cards and Hero a horizontal touch start can claim rotation while vertical intent scrolls. A card does not provide the full detail controls.

**C** `G/SpatialElementInteractionController.ts`, `G/SpatialHeroScene.ts`, `S/SpatialCardGridSection.svelte`. **B** mouse pick and ordinary scroll verified separately. **?** Mac trackpad pinch vs mouse, touch cancellation, browser zoom and simultaneous fingers require devices. [Gesture ownership](/docs/detail-pages/media/#gesture-ownership) covers detail, missing a context comparison. **Chapter**, one hand and one pointer example.

### device-motion

Reveal depth without a drag. On a permitted phone open [/showcase/](/showcase/), hold still, tilt, scroll and stop. Lists and carousel have automatic sensor support. The website opts the shell into orientation for other surfaces. Permission may need a trusted action in a secure context. Calibration, suspension during scroll and reduced motion limit the effect. Do not promise every 3D view always moves.

**C** `apps/website/src/routes/+layout.svelte` deviceOrientation, `K/listDeviceOrientation.ts`, `K/CarouselDeviceCamera.ts`. **?** Physical phone, denied grant, browser toolbar and recalibration untested. [Hardware pass](/docs/interaction/orientation/#hardware-acceptance-pass) is a useful exact link. **Chapter**, film the device after acceptance.

### space-mouse

Use a six-axis desktop controller to move around a detailed object. Open [/showcase/industrial/item-workstation/](/showcase/industrial/item-workstation/) and enable the SpaceMouse control on a supported installation. The optional 3Dconnexion bridge needs a compatible device, driver/service and local connection permission. Failure leaves other input available. No equivalent general claim for cards and Hero.

**C** `G/SpaceMouseAdapter.ts` and `S/SpaceMouseControl.svelte`. **?** No device connected or driver prompt tested. [Detail help](/docs/interaction/help/#detail-page-interaction-help) is adjacent only. Add a setup and troubleshooting section. **Docs only** until a physical recording is possible.

### part-outlines

Trace a component behind another surface. In Components on [/showcase/industrial/item-workstation/](/showcase/industrial/item-workstation/) point to Drawer unit, then select it. Look through the worktop. Preview follows focus or hover. Selection adds tint and persists. Hidden strokes differ from visible edges. The stroke treatment adapts locally, without guaranteeing contrast on every background. Use the list for fully covered parts that cannot receive a direct hit.

**C** `G/InspectionOutlinePass.ts`, `G/OutlineInk.ts`, `G/outlineStroke.ts`, `K/CatalogModelOutline.ts`. **T** Maxi occlusion case in `tests/apps/highlighting.app.ts`. **?** Validate the precise drawer angle and both palettes for recording. [Inspection](/docs/detail-pages/spatial-sections/#inspection) conflates some hover and selection cases. **Chapter** and [Detail chapter](feature-stories.md#featuresdetail-pages), detail crop.

## Content Pages

### room-hero

See how several products fit together. On [/showcase/industrial/](/showcase/industrial/) orbit the shelving, guard, assembly table and workstation as a group. Compare [/showcase/playground/](/showcase/playground/) for a living room. A scene supplies product placements, scale, camera presets, light and support. The website can request a cheaper Hero LOD and change the portrait fit. Orbit below a product to see the support recede. A modelled floor responds to eye clearance, a tabletop also to angle. A projected ground instead has a range of valid viewpoints and fades outside it. A softened room need not be the lighting HDR.

**B** Industrial opening verified. **T** Shelving orbit loaded the modelled hall, floor and lighting, then held the cached shadow at rest. The Exclusive chronograph retained its studio lighting and background while the tray stayed with the Hero. **C** `W/segmentHeroes.ts`, `W/environments.ts` placements, `G/environmentVisibility.ts`, `G/DetailEnvironment.ts`. **?** No dedicated Showcase demonstration of every projected-ground limit. [Ground](/docs/sections/hero/#ground) and [environment](/docs/sections/hero/#environment) are useful, add a side-view distinction. **Chapter**, one slow orbit.

### model-hints

Discover what can be opened. Load [/showcase/consumer/](/showcase/consumer/) at the top, move onto the mouse, then replay the highlight control. The optional scan suggests several targets. Hover or keyboard focus identifies one. The component defaults to highlight off. The site enables it. Auto-start and the replay button are independently optional. Scrolling and reduced motion suppress automatic travel.

**C** `G/HeroHighlight.ts`, `S/SpatialHeroSection.svelte`, `R/[segment]/+page.svelte`. **B** pointer cursor on M750 and link activation. **?** Check scan timing against cold loading before capture. [Model hints](/docs/sections/hero/#highlight) suffices. **Lead** as the opening beat of [room-flight](#room-flight).

### compact-hero

Return to the collection without hunting for the top. On [/showcase/industrial/](/showcase/industrial/) scroll until the scene becomes a narrow return target and activate it. The default open height is one viewport. `packages/core/src/spatial-element/spatialHero.ts` spatialHeroHeightCSS accepts a fraction, cap or CSS height. Consumer, Workbench and Industrial use two thirds capped at 720 px. Exclusive uses a full viewport. Camera offsets settle as the header contracts. Clipping is distinct from fitting the whole model to a 66 px canvas.

**C** `W/segmentHeroes.ts` selection, `S/SpatialHeroSection.svelte` toTop. **B** 66 px even in JS fallback, no such contraction with JS disabled. [Composition](/docs/sections/hero/#composition) needs a corrected compact height, [height](/docs/sections/hero/#height) describes options. **Chapter**, vertical scroll and return.

### scene-cards

Peek inside a room before entering. On [/showcase/](/showcase/) move slowly across the Industrial card, enter, then go Back. The scene and its destination share authored data. Poster, foreground and text have separate jobs. The site chooses light text over a dark overlay and can provide a second poster for dark mode. A static poster is usable before the preview is ready.

**C** `R/+page.svelte`, `W/playgroundHero.ts` playgroundScene, `G/ScenePreviews.ts`, `S/SpatialCardGridSection.svelte`. **B** five linked poster presentations on fallback. **?** Check live first-hover continuity in WebKit. [Reusable scenes](/docs/sections/hero/#reusable-scenes) is more precise than the general grid introduction. **Chapter**, hover and open.

### product-grid

Inspect a tool without leaving the list. On [/showcase/workbench/](/showcase/workbench/) move across Joker, drag to turn, then activate the title. Passive motion is damped on entry. Deliberate rotation leaves a local pose. A new page starts from its authored view. Grid size, aspect, copy and backgrounds are composable. Page Sections supplies layout conventions. Spatial items still require valid data, assets and a shell.

**C** `R/[segment]/+page.svelte`, `S/SpatialCardGridSection.svelte`, `K/CatalogTransition.ts`. **T** Joker destination comparison in `tests/apps/showcase-environment.app.ts`. **?** No blanket prop parity or catalog size limit tested. [Grid settings](/docs/sections/card-grid/#settings) and [collection](/docs/sections/card-grid/#real-collection) cover the starting point. **Chapter**, controlled drag beside a static card.

### comparison-rail

Read a new product summary without opening another page. Scroll to Sample Solutions on [/showcase/industrial/](/showcase/industrial/). Focus the second selector dot and press Right. The workstation replaces the shelving summary. A side item can select, the active product link opens details. Controls, horizontal movement, scroll-dependent perspective and optional summaries serve different purposes. Selection defaults to index 0. An explicit item key takes precedence over an index. Both Industrial rails request index 1. The price and Visit action are illustrative site content.

**B** observed both summaries and their feature links after ArrowRight on a dot. The same key on a product anchor did not advance selection. **C** `S/SpatialCarouselSection.svelte` startKey and keydown, `S/CarouselSpatialElement.svelte`, `K/CarouselDeviceCamera.ts`. **?** Native horizontal trackpad momentum. [Selection](/docs/sections/carousel/#selection) already covers starting keys. Add the precise arrow-key target. **Lead**, single keyboard switch.

### room-flight

Keep a product in sight from its setting to its own page. Open [/showcase/consumer/](/showcase/consumer/), point to the mouse and click, then use browser Back. A live match checks element, compatible model and LOD pair, environment signature including resolved HDR and exact placement. The camera approaches the product while adjacent objects yield. The support, contact shadow, scene illumination and optional task lighting are evaluated in the common world. The room capture now keeps its crop when the temporary render target changes size. A split section can isolate the object. A later manual orbit does not become a saved product configuration.

**B** M750 hit at 1440 × 900, detail [/showcase/consumer/logitech-m750/](/showcase/consumer/logitech-m750/), Back, active flight frames both ways. **T** workstation single world and Joker arrival comparison. **C** `G/LiveEnvironmentFlight.ts` compatibleWorld and matchesProduct, `G/RoomFocus.ts` renderDetail, `K/CatalogTransition.ts`. Grid and carousel contribute their own visible source. They need no shared furnished room. Direct and reload have no source. Back depends on the destination surface being available at the restored scroll position. Duplicate products make source identity important. Reduced motion bypasses the artificial wait. **?** No guarantee of identical intermediate pixels, every history entry or every device. [Hero destinations](/docs/advanced/transitions/#hero-and-compact-destinations) and [surface choice](/docs/advanced/navigation/#choosing-the-surface) need a common eligibility recipe. **Lead**, hero loop.

## Detail Pages

### media-switch

Move from a product to a drawing and back. On [/showcase/industrial/item-workstation/](/showcase/industrial/item-workstation/) choose Front elevation, then the model. Media entries can include images or video with individual fit. An alternate medium releases the spatial story and its controls. Entering a registered spatial view can reselect 3D. A new route does not inherit the previous photo.

**B** pressed state changed even with WebGPU blocked and JS working. **C** `S/SpatialElementPage.svelte` selectMedia and active view handling. **?** No playback or codec matrix. [Media lifetime](/docs/detail-pages/media/#a-shared-fit-separate-media-lifetimes) covers switching well. **Chapter**, one close-up cut to line art.

### focus-zoom

Give the object the space previously occupied by controls. Zoom toward the ratchet head on [/showcase/workbench/zyklop-speed/](/showcase/workbench/), then return. Observe the panels leaving the viewport and the preview following the zoom. A section's authored magnification establishes a framing. Additional user zoom drives interface clearance. Selecting a part and zooming are different gestures in an interactive list.

**C** `G/SpatialElementInteractionController.ts` getRevealFocus, `G/PanelPresentationController.ts`, `G/MinimapController.ts`. **T** compact zoom endpoints at 390 in `tests/apps/detail-minimap-corner.app.ts` using injected zoom. **T** The split zoom and ring assertion passed on Zyklop Speed at 1440 × 1000. **?** Physical pinch precision. [Zoom and fullscreen](/docs/reference/detail-layout/#zoom-and-fullscreen) needs cross-links from media. **Lead** with [adaptive-minimap](#adaptive-minimap).

### adaptive-minimap

See which part of the whole object fills the screen. On [/showcase/playground/brick-police-micro/](/showcase/playground/), hover the live preview, scroll to dock, zoom, then pan toward a corner. Watch the outline of the visible window, softened outside area and corner radii. Select the live map to reset the view. A reset is not a request to discard a saved build step.

The media entry can act as rail preview, scroll-header reminder or zoom locator. These presentations depend on layout and focus. Hover scale is configurable. The header can show the complete product while zoom uses the effective assembly. The rail can disappear in wide Assembly and Inspection. A 390 px zoom from overview ended bottom-left and a split zoom top-left. Do not promise permanent visibility or a fixed corner. Alternate photo/video mode is separate.

**B** Desktop Zyklop Speed at 1440 × 1000, Ctrl-wheel moved the map from (8, 106) at 80 px to (8, 8) at 178 px. Clicking its centre returned map focus to zero and width to about 80 px. **C** `S/SpatialElementMediaRail.svelte` updateDock, `G/MinimapController.ts`, `G/minimap/MinimapGeometry.ts`, `G/minimap/MinimapProjection.ts`, `G/MinimapBlurPipeline.ts`. **T** compact test and minimap unit suites. **T** The scrolled-away preview returned to the dock in `tests/apps/showcase.app.ts`. **?** See the wide inspection exception in the run log. Hardware tilt and exact corner appearance still require capture. [Docking](/docs/reference/detail-layout/#docking-while-reading) plus [zoom](/docs/reference/detail-layout/#zoom-and-fullscreen) are fragmented. Add a task-level guide. **Lead**, inset showing the window while the main camera moves.

### guided-features

See exactly which part a claim describes. On [/showcase/workbench/zyklop-speed/](/showcase/workbench/), scroll to “Secure hold. Quick release.” and on to the next explanation. Six views use a rotated reference and normalized bounds. The author supplies the pose, focus, relative zoom and optional callout anchor. A heading supplies the other end of the line. Without an anchor the panel can still indicate activity. Rich copy is ordinary child content.

**T** `tests/apps/showcase-split-sections.app.ts` exercised Zyklop split zoom. **C** `S/SpatialFeatureSection.svelte`, `W/zyklopSplitSections.ts` zyklopSplitSections, `G/DetailStoryMotion.ts`. **?** Check heading placement in portrait and long translations. [Feature example](/docs/detail-pages/spatial-sections/#features) already gives a precise deep link. **Chapter**, line and target held in one frame.

### guided-build

Start with the complete product and choose how to learn. Open Assembly instructions on [/showcase/playground/brick-police-maxi/](/showcase/playground/). Choose Start interactive build or use the slider. The parts tray groups quantities. With focus enabled previous pieces recede and new ones keep their material. Toggle focus without changing step. The final overview is accessible beyond the last instruction. Download and tray content come from the example. Other integrations supply their own sequence and markup.

**B** selected slider value 22. **T** keyboard activation and focus preservation in `tests/apps/highlighting.app.ts`. **C** `S/SpatialAssemblySection.svelte`, `G/ModelSequenceController.ts`, `G/AssemblyFocus.ts`. [Assembly](/docs/detail-pages/spatial-sections/#assembly) needs an updated toggle label and separate sample for the final overview. **Chapter**, slider and focus comparison.

### build-return

Read ahead without losing your place. Choose 22 in Maxi as above. Scroll above the assembly, return, scroll toward Inspection and return again. The partial model gives way to a complete one through a directional wipe. Camera interpolation and wipe progress are separate. The stored step can differ from the effective presentation. This is section-local state. An assembly at the end of a story may stay active into ordinary copy.

**B** 1916 × 908, assembly at scrollY 1635, sampled 715 and 2565. Slider remained 22, later effective step 44. Both returns restored progress 1 and camera position approximately (0.554, 0.452, 0.554). **C** `G/SequenceTransitionPass.ts`, `G/DetailStoryMotion.ts`. **T** `tests/apps/detail-assembly-render-lifecycle.app.ts` checks prepared output reuse. [Assembly motion](/docs/detail-pages/spatial-sections/#assembly) needs a before/during/after example. **Lead**, one round trip. A direct load cannot reproduce the saved step.

### part-history

Find when an existing part was installed. On [/showcase/playground/brick-police-maxi/](/showcase/playground/), enter Assembly and set the slider to 22. Hover the left door and click. The tooltip names step 19 before selection. The slider follows and the clicked placement is tinted. Picking a physical instance differs from activating its grouped tray entry. Requires pickable targets mapped to insertion steps. Mouse preview is optional for activation.

**T** `tests/apps/highlighting.app.ts` installed-door test, item `92262.dat:272`. The completed overview also accepted a pick before and after a return. **C** `G/DetailInspection.ts`, `S/SpatialAssemblySection.svelte`. [Assembly](/docs/detail-pages/spatial-sections/#assembly) mentions selection but needs a model-to-step recipe. **Chapter**, cursor and slider together. Also the strongest alternative Hero.

### linked-inventory

Find a component from either side. Choose Set contents on [/showcase/workbench/kraftform-kompakt/](/showcase/workbench/), filter for Zyklop Speed ratchet, hover a row, select, then leave it. Reverse by pointing at a visible part. Preview clears, selection remains until toggled or replaced. Grouped list selection and model instance selection need distinct IDs. An off-screen row or clipped section can be revealed without forcing a fully visible section to move.

The Showcase table adds search, sort, a compact preview and responsive columns. Those are not automatic in a custom snippet. Compare [/showcase/industrial/wurm-asv101/](/showcase/industrial/wurm-asv101/) for connection icons and Maxi for repeated bricks. Only mapped inventories are available.

**C** `S/SpatialInspectionSection.svelte`, `W/InspectionTable.svelte`, `W/inspectionData.ts` inspectionIds, `G/DetailInspection.ts`. **T** Workstation rails stayed selected through a light-to-dark switch and resize. Reload cleared that selection. A wide Maxi row click outside the title toggled selection before the zoom assertion. **?** Check each connection icon and touch scrolling on devices. [Inspection](/docs/detail-pages/spatial-sections/#inspection) needs a grouped and reverse-pick example. **Lead**, synchronized row and object.

### section-fullscreen

Give a task more room without leaving the instructions. On [/showcase/workbench/kraftform-kompakt/](/showcase/workbench/) filter Set contents before opening Fullscreen. Select a row and exit. Assembly instead keeps the step controls. Portrait can stack the panes. At wide widths a previously embedded panel becomes independent. This depends on the active spatial section and is separate from the regular viewer.

**T** `tests/apps/inspection-controls.app.ts` retained the tool filter and selection through exit. **C** `S/SpatialElementPage.svelte`, `S/SpatialSectionFrame.svelte`, `G/StageFullscreenController.ts`. **?** Native fullscreen permissions, iOS behaviour and Escape depend on browser. [View switch](/docs/interaction/help/#detail-page-view-switch) needs section-specific state examples. **Chapter**, portrait comparison.

## Reconciliation with the notes

| Note | IDs | Editorial boundary |
|---|---|---|
| Web integration, continuity, enhancement | shared-stage, native-navigation, accessible-baseline | Stable DOM content, recoverable URLs and matching views are three separate promises. |
| General transitions | room-flight, scene-cards, build-return | Scene expansion, a product flight and an in-page wipe have different prerequisites. The staged early-start option is experimental. |
| Materials, Frosted and Glass | material-surfaces | Describe sampled distortion and highlights. No evidence of traced reflections. |
| Devices, wide displays, palette and accessibility | adaptive-layout, material-surfaces, accessible-baseline | Demonstrate widths and safe areas. A diagonal measurement cannot predict layout. Theme choice does not certify contrast or accessibility. |
| Mouse, keyboard, touch and trackpad | native-navigation, input-ownership, comparison-rail | Arrow shortcuts are scoped. Distinguish an operating-system gesture from a page gesture. |
| SpaceMouse, orientation | space-mouse, device-motion | Support depends on surface and permission. Sensor input can be suspended. |
| Outlines | part-outlines, model-hints | Hidden silhouettes can be indicated through selection. Occlusion still matters to hit testing. |
| Hero setting, height, introduction, return and fallback | room-hero, model-hints, compact-hero | Fractional height is configurable. Half height is not the observed standard. No-JS collapse disproved locally. |
| Carousel navigation, comparison, CTA and native access | comparison-rail, native-navigation | A summary depends on supplied content. Native links survive. Enhanced arrows, easing and live geometry do not all survive. |
| Card grid migration, movement and scene portals | product-grid, scene-cards | Shared composition does not make the asset schemas identical. Poster links work without 3D. |
| Detail immersion, media and three preview states | focus-zoom, media-switch, adaptive-minimap | The map is conditional. Reset, media change and route exit have different scopes. |
| Feature sections | guided-features | The connector needs authored anchors. Ordinary rich content needs no new renderer. |
| Instructions, part origin and wipe | guided-build, part-history, build-return, section-fullscreen | Focus is switchable. Section return within a visit differs from durable progress across URLs. |
| Inspection | linked-inventory, part-outlines, section-fullscreen | Table conveniences belong to the site. Hover alone does not commit a selection. |

## Fallback observations

Fresh static-site loads in Chrome with JS and navigator.gpu unavailable, then with JS disabled. Desktop 1916 × 908 and phone-size 390 × 844 probes, including reduced motion. The first path entered stage fallback. No alternative live WebGL route was observed. This is capability removal, not a simulation of every driver failure.

| Surface | JS present, no WebGPU | No JavaScript |
|---|---|---|
| Industrial Hero | Poster, title, scroll contraction to 66 px at the top. Live model navigation hidden/inert. | Poster and copy scroll away. At scrollY 1100 the phone Hero was at −1100, still about 563 px tall. No live picks. |
| Showcase and Industrial grids | Scene images and product anchors. Ctrl-click on Profile opened a second tab. | Same link and second tab verified. No interactive orbit. |
| Both Industrial carousels | Labeled product links and poster rail. No visible enhanced previous/next buttons. | Native overflow and links remain. No proof of animated selection, every summary or a complete keyboard path. |
| Workstation detail | Product heading, poster, thumbs and assembly PDF. Front elevation selected. Step and picking controls unavailable. | Heading, poster, thumbnail content and PDF link remain. No scripted media switching or interactive build. Site noscript message. |

## Verification log

- `npm run build` then `npm run build -w apps/website` succeeded. Local production preview reused. `npm run dev:website` was unnecessary. No public deployment checked.
- `node node_modules/vitest/vitest.mjs run RoomFocus DetailEnvironment LiveEnvironmentFlight StageExperience.frameScheduling --maxWorkers=2` passed 23 tests after updating the renderer spy. Repeating with `Minimap responsiveLayout environmentVisibility HeroHighlight` passed 141. The room probe logged a constant normalized crop near (0.966, 0.931) at a stationary eye across 1916 × 908, 1571 × 745 and 1051 × 498 targets and across scroll settling at y = 214. A real resize still invalidates the cache. A separate Chrome frame sample compared the strongest column contrast in a fixed strip of the upper scene. Its location remained fixed across the final three sampled frames after scrolling. This is a local check for jumps, not a frame-rate benchmark.
- Chrome via Playwright against the local build. Direct probes used the existing stage-test instrumentation for camera and sequence samples. Other probes used the DOM, native mouse, keyboard, history, popup and reduced-capability contexts. Run the app tests with SPATIAL_GPU=1 and `node node_modules/@playwright/test/cli.js test -c .artifacts/pw17i.config.mjs` plus the named cases below. This configuration is local. For reproduction use one worker, Chrome, unsafe WebGPU enabled, port 4175 and temporary output outside the checkout.
- Selected cases in `tests/apps/` across four batches, 17 distinct cases. First 4/7 passed, then 3/4 including a new case and retries, then 5/6 and 3/3. Workstation reveal and installed-door navigation passed on an isolated rerun after failing during concurrent browser activity. The first failures were a missed intermediate reveal and an intercepted Previous click. Timing sensitivity remains possible.
- The following cases passed at least once. See `showcase-environment.app.ts` workstation, Joker, shelf orbit and watch, `highlighting.app.ts` Maxi silhouette, appearance change, installed door, keyboard focus, clipped inventory and completed build pick, `detail-assembly-render-lifecycle.app.ts` repeated wipe, `detail-minimap-corner.app.ts` 390, `inspection-controls.app.ts` filtered fullscreen exit, `showcase-split-sections.app.ts` split zoom and ring, `showcase.app.ts` returned dock.
- Two wide-layout cases remain open. `inspection-controls.app.ts` wide hidden rail passed row activation but twice reported zero maps after a double-click. `showcase-split-sections.app.ts` direct 3XL entry retained the map during zoom but UI focus was still 0.342 after the test wheel input instead of zero. A separate 2754 × 1000 Maxi probe also showed zero after double-click, then one after injected zoom and still one after a map click. Injected zoom is not physical hardware. The hall crop was measured separately. Do not promise those exact recovery paths. No broad test-suite pass is claimed.
- Remaining hardware checks include sensor grants and axes, SpaceMouse service, touch arbitration, macOS trackpad and Safari, native fullscreen and keyboard/screen-reader review. All Features URLs in the companion plan are proposals. Existing route and fragment checks use local rendered files only.


### Inventory integrity

A read-only Node check over the three Markdown files compared register IDs to headings, note reconciliation, stories and audit references. It resolved relative fragments, checked existing site paths and literal HTML IDs against `apps/website/build`, and expanded the source prefixes above against the checkout. All 25 IDs are unique. All 51 generated Docs routes are represented. The check covered 203 links including 111 fragment references. The workstation download exists with a PDF signature. No network crawl or proposed route was included. The starting status entries were preserved and `git diff --check` passed.
