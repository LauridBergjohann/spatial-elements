# @spatial-elements/core

## 1.7.0

### Minor Changes

- Build responsive layered heroes with SpatialCompositionHero, shared portal timing and reusable motion paths. Keep projected windows and text visible through screen handoffs in both directions.

## 1.6.0

### Minor Changes

- Reveal projected surfaces together with the scene, keep monitor content visible during HTML transfers, and delegate scroll restoration when leaving the stage. Compact hero titles now act as controls without selecting text.

## 1.5.0

### Minor Changes

- Fit hero content and camera framing to the available space, hand curved displays over to a continuous backdrop, and carry matching images and text between projected windows and HTML pages in both directions.

## 1.4.0

### Minor Changes

- Allow other links to open the same projected HTML panel, align photo transfers with the final anchor position even on smooth-scrolling sites, and follow late image layout changes. Tune sensor parallax separately from pointer motion on hero cameras and choose a bottom corner for the highlight control.

## 1.3.0

### Minor Changes

- Validate serialized model resources and scene references through an optional entry point. Identify shared images independently of their resolution or URL. Use consistent timing for forward and reverse transitions and provide translatable controls for scenes and assembly steps.

## 1.2.0

### Minor Changes

- b145a40: Project live HTML surfaces onto hero meshes and scene planes. Share backdrop geometry between a display and a destination and drive forward and return travel with a common camera curve.

  Select baked contact shadows for the active lighting and blend them between hero scenes.

## 1.1.1

### Patch Changes

- Make transitions between two heroes quicker and more responsive. Shared objects accelerate through the middle and settle smoothly over 900 ms. Slow frames no longer stretch the animation.

## 1.1.0

### Minor Changes

- 74abedd: Position the open SpatialHeroSection text with contentAlignment and contentVerticalAlignment. The heading moves from the chosen position to the centre of the compact header. Omitting both options preserves the previous layout.

  Shared hero models and their contact shadows now follow a steady vertical path across different cameras and hero heights. Model links mount only when the interactive scene is ready. Keep essential destinations accessible outside the hero.

- Resolve linked hero scenes from a shared shell with resolveHero and observe flights with onHeroTransition. Enable diagnostics to inspect rendering costs and skipped routes. A compact-only heading and an optional overlay keep full-bleed heroes accessible.

  Select hero geometry by projected size with heroLod: 'auto'. Generate GLB resource metadata with defineSpatialAsset from @spatial-elements/core/assets in a Node build script. Fit rooms to the camera orbit and reuse baked colours or UV light maps for static surroundings.

## 1.0.0

Assembly transitions now blend the shadows of the complete model and the selected building step together with the geometry.

### Major Changes

- b2f3102: Require geometry.low and geometry.high on element data instead of glb and optional lodPair. Normalize identical URLs to shared cached resources and support URL-only geometry without generated bounds. Require ContentPage.hdr and SpatialListPage.hdr explicitly instead of inferring category lighting from the first element. Update examples, tests and migration documentation.
- b2f3102: Simplify authoring around flat SpatialElementData and shared SpatialTheme. Remove SpatialStageConfig and BrandStageShell stage/catalog props, register page-owned data automatically, project list assets without includeStage, and provide createSpatialTheme plus optional content defaults. See docs/configuration-migration.md and docs/getting-started.md before upgrading.

### Minor Changes

- 87ed874: Add a themed detail/fullscreen view switch beside 3D help, with localized tooltips and a viewport fallback when the Fullscreen API is unavailable or denied. Fullscreen preserves camera navigation and SpaceMouse, keeps the expanded live minimap and help, and accepts mouse/touch input across the canvas without model picking or hover glow.

  Match the controls' corner radii, restore the fitted view from the detail button and fade its selection with zoom. Project and clip the minimap viewport at its actual size around the shared model center, keeping it stable during orbit. Align the demo header with the brand layouts and keep breadcrumbs visible.

- 9d9fcb9: Add subtle, screen-orientation-aware device motion to list cards, detail geometry, minimaps and the carousel. ListSection and CarouselSection enable the effect automatically without a configuration prop; detail geometry and minimaps can opt in at the stage. Activate supported sensors automatically, request permission on navigation when required, and respect reduced motion. Keep carousel controls stationary, preserve mouse proximity rotation, and give the selected geometry stronger rotation than the shared background perspective.

  Pause sensor processing and animation throughout touch gestures and scrolling, then recalibrate to the new device pose and ease back in without jumps. Stabilize mobile rendering when the browser address bar resizes the viewport and keep visible headers continuous during category-to-detail transitions.

- 254f0d4: Adopt Page Sections 0.4.1 with composable page headings and shared sidebar navigation. Support nested collection/detail route namespaces. Allow a complete navigation snippet inside BrandStageShell, preserve native input on ordinary Page Sections, and align carousel heading measurements with the shared heading markup. Add a public documentation and showcase website, separate minimal demo and test applications, and a single-PR release workflow. Documentation and package READMEs now point to spatial-elements.bergjohann.com.
- 6ef5696: Add optional spatial hero highlights with a replay button, focus outlines and reduced-motion support. Increase hero device tilt sensitivity. Stabilize contact shadows and align model orientation during hero transitions. Keep compact detail geometry anchored when mobile browser controls change height.
- 34dff6f: Hero placements can link to internal or external destinations and supply their own accessible tooltip text. Set `href` to `null` to keep a model visible without a link, focus target or discovery outline. Existing empty strings still disable navigation.
- 0f1f93d: Improve progressive enhancement with a native horizontal scroll-snap carousel fallback. Add a shared spatial turntable with geometry-shaped shadows, pointer response, navigation arrows and contextual cursor hints. Coordinate mouse, touch and trackpad momentum with smooth product selection while preserving text selection and vertical page scrolling.

  Unify carousel and detail summaries and stabilize their transitions, including panel backgrounds, moving hover effects and zoomed model handoff. Keep visible headers continuous across navigation and prevent duplicate fallback geometry when returning from a zoomed detail view.

- d755aac: Render accent silhouettes for inspection hover and selection, with subdued occluded edges and a model-selection revision for revealing list entries. Widen assembly presentation intervals and resolve partial transitions to their dominant endpoint during zoom. Preserve section framing on first hover and share active-section emphasis and minimum heights across feature, assembly and inspection panels.
- 9939318: Add unobtrusive, session-aware 3D interaction guidance with a 40px themed icon button, anchored help, a touch hint and a finite introductory mouse orbit. Add host-supplied interface messages with per-string English fallbacks and document translation/accessibility behavior. Panels support a lift-only hover response and controls that remain available during model close-up.
- d755aac: Support versioned, lazily loaded exact-instance inspection surfaces alongside connection regions. Preserve semantic selection across LODs with local accelerated picking and depth-tested highlights, without modifying shared render assets.
- 9939318: Refine interaction help with recurring hover prompts until actual model interaction, delayed hover dismissal, a synchronized close-up corner position and submenu-style button highlighting. Render native help popovers with the actual themed panel surface, including WebGPU glass, and reduce the panel pointer approach range.
- c20fcd9: Introduce a shared responsive layout contract for content grids, square S/M/L cards,
  carousel summaries, detail media, docking and the document-scrolled 3XL detail pane.
  The same numeric layout resolves DOM and 3D targets. Add explicit ContentGrid and
  ContentBlock authoring, section background roles, separate control/panel radii, a
  persistent navigation shell, media selection and persistent custom summary content.

  Prepared catalog sources can begin their forward transition using numeric destination
  anchors before the detail route mounts. The original model and live panel remain visible
  through loading and binding; custom summary state survives the handoff. Known compact
  destinations can declare `targetPresentation: 'dock'`. Unsupported or unprepared links
  retain the ordinary navigation path, including native history and focus policies.
  The source-first path currently requires `?stagedNavigation=1` while its production
  performance acceptance is evaluated.

  Layout migration is required for applications that rely on the former automatic
  section headlines, default translucent section backgrounds, auto-fill card widths,
  fixed summary heights or private component selectors. Supply `headline` separately
  from the navigation `title`, select section backgrounds explicitly and replace
  structural overrides with grid spans. Existing explicitly authored legacy section
  styles and theme radii keep their documented compatibility behavior.

  Detail media selection always starts with the 3D item, including an empty authored
  `media` array. Selecting an image or video hides the 3D background; history return
  starts with 3D again. Legacy `drawing` entries remain type-compatible but display the
  documented unavailable state until replaced with a supported image or video source.
  Custom exhaustive media handlers must also cover the new `video` and `youtube` variants.

  See `docs/layout-migration.md` and the illustrated Markdown guides in `docs/wiki/`
  for the layout rules, design reasons, accessibility behavior and migration examples.

- 87ed874: Support reactive runtime themes, optional HDR backdrop overrides and resolved color schemes without resetting element interaction. Export a reusable controlled ButtonGroup and use it for the detail/fullscreen switch. Add shell-owned light, dark and system examples with session preference persistence.
- 6ef5696: Share SpatialHero environments and authored product placements with detail pages through the optional environment and environmentOptions fields.

  Use `groundProjection.wallRadius` to project indoor panoramas onto upright walls and `environmentOptions.fadeBackgroundWithSurface` to fade a room with its tabletop at low viewing angles. Use `surface.kind: 'floor'` for a modelled interior with room-scale shadows that stays visible at eye level.

  Add optional depth of field for distant architecture and floors. Fixed product placements can share a shadow atlas across the hero, flight and detail views.

- 254f0d4: Adopt Page Sections 0.3.0 for common layout, section backgrounds and registries, page composition, cards and responsive navigation. Spatial adapters retain GPU endpoints, persistent card roots, carousel interaction, docking and virtual scrolling.

  Cards use configurable media frames with independent equal-height text areas. SpatialCardGridSection (formerly ListSection) and SpatialListPage accept cardSize, cardVariant, cardTone, mediaAspect, mediaFit, textAlign and editorial itemSpan. SpatialCarouselSection (formerly CarouselSection) keeps rear models above opaque section backgrounds and clips rendering and interaction to the configured surface. The old component names remain deprecated aliases. BrandStageShell accepts brand, items and tools; small layouts expose satellites through Settings. See docs/page-sections-migration.md for changed geometry and private selectors.

- 704cdbe: Add SpatialHeroSection with responsive opening heights, a persistent title, model navigation and optional ground-projected panoramic environments.
- 9d3cf82: Add optional dark background intensity, tiled surface detail and soft backgrounds below products. Support height-corrected HDR panoramas and independent dark theme lighting. Keep the modelled room visible beneath the floor and preserve compact overview framing after manual rotation. Keep product backgrounds at a consistent exposure as surfaces fade. Filter hall lights without coarse mip levels, stabilize sensor motion, improve picking through model openings and allow transitions to cards crossing the fold.

  Keep the detail camera still on hover, use a bounding sphere for touch rotation, open help only on request, and use Page Sections tooltips including the configurable overview label. Hero posters no longer expose product links. Include a separate link to each featured product in the page content.

- d755aac: Add detail-only SpatialFeatureSection with shared scroll-position camera views, arbitrary Svelte content and responsive flow/3XL composition. Manual input persists until actual document scrolling resumes from the visible pose. Authored close-ups preserve content; additional manual zoom uses a relative reference for UI and minimap focus.

  Detail pages now consistently scroll with ordinary wheel input and zoom only with Ctrl+wheel, including HTML panels, trackpad pinch and fullscreen. Mouse drags include empty model background; multi-touch uses stable contact membership and rebaselines on contact changes. SpaceMouse navigation no longer scrolls detail pages back to the hero.

  Split poses use cubic easing between section centres, persist through ordinary content and animate directly to linked features. A manually adjusted hero view stays in place until the first split section enters the reading region, then approaches that pose directly. Detail navigation lists h2 sections; nested feature headings and summary links remain addressable. Zoom clears the sticky header, submenu and split content, and restores a consistently sized minimap with a visible viewport ring. Detail geometry keeps the cursor hint without a hover outline.

  Split content uses the standard section background in 3XL. Normal section runs close with rounded corners around split sections when inset from the viewport.

  Restore ordinary-wheel zoom sensitivity behind Ctrl and couple SpaceMouse dolly to the same section-relative UI zoom as mouse input.

  Show the Ctrl key alongside the mouse-wheel gesture in the detail interaction help.

  Unify detail hero scrolling with bounded upward parallax and a subtle camera orbit, blending into the first split pose while preserving manual navigation and reduced-motion preferences.

  Add optional model-anchored split-section callouts, scroll-faded accent outlines and a left-edge highlight in 3XL. Join 3XL section spacing into the standard document surface. Keep fallback header posters above the header and remember explicit help dismissal for the tab session.

  Limit callouts to the active section, paint leader lines behind document surfaces, and make hero parallax visibly stronger while retaining the bounded, reversible handoff to authored split poses.

  Align callout ownership with the dominant camera pose and extend the shared line/highlight envelope with longer fades and a fully visible centre. Keep short 3XL features visible, including the screwdriver view, and soften fading at panel and viewport boundaries.

  Keep a complete initial product view in 3XL without artificial whitespace: adapt the shared camera focus when the first feature is already visible, preserving direct feature navigation and natural document height. Keep embedded pane sections square and align floating split-panel viewport insets with the summary panel on either side.

  Rename the pre-release public SpatialSplitSection component to SpatialFeatureSection and share its internal frame with SpatialAssemblySection. Add bounded assembly ownership, remembered per-section selection, native accessible controls, complete header previews and sequence-matched zoom minimaps. Migrate all three Brick detail pages and replace summary controls with assembly anchor links.

  Fade omitted assembly parts with scroll progress on the main model and with the existing zoom morph in the minimap. Preserve the selected build, authored material opacity and canonical bounds through reversals, late LOD instances and preview recreation.

  Style assembly navigation and the slider with the shared panel material, Lucide direction icons and a separate step badge. Span the controls across the model area, retain icon-only buttons in narrow layouts, and preserve native range interaction while the controls are visible.

  Reveal the minimap panel background continuously with zoom even when its docked preview has no surface. Start assembly instructions at the final build step and preserve the chosen build through ordinary content after the last spatial section.

  Replace per-part alpha fading with rendered-image transitions: a soft vertical scroll wipe on the main model and a radial zoom wipe shared by sharp and blurred minimap views. Preserve authored materials and transparent edges, reuse temporary targets, and bypass additional draws at transition endpoints.

  Clear assembly badges, buttons and sliders with the shared panel zoom motion, blur and opacity. Reverse the minimap wipe to outside-in and orient main-model wipes to the assembly boundary. Smoothly consume inspection zoom through scroll travel on every detail page without replaying it on reverse scroll. Preserve slight manual adjustments and screen framing beyond the last spatial section.

- b2f3102: Update the supported Three.js peer to ^0.186.1. Applications must upgrade their shared
  Three.js installation; TypeScript consumers should use @types/three 0.186.0.
- f7b22ab: Adopt Page Sections 0.5.0, Three.js 0.187, SvelteKit 3 and current compatible tooling. Use the maintained @lucide/svelte package. SvelteKit consumers require Node.js 22.17 or newer; repository tooling uses Node.js 24.

  Unify spatial cards with Page Sections: replace cardVariant with cardShadow, display supplied descriptions, and preserve responsive card-size allocation unless itemSpan is explicitly supplied. Stretch card placements to equal heights and register the native inner link for keyboard focus, full-card navigation and focus restoration. Keep text and media endpoints separate for 3D transitions. Handle SvelteKit 3 preload errors and shallow navigation hooks without starting spatial route transitions.

  Preserve back/forward transitions for history entries carrying shallow metadata. Keep catalog fade captures in the linear working color space and serialize hidden minimap shader preparation for Three.js 0.187.

### Patch Changes

- Release Spatial Elements 1.0 with shared camera and model movement between hero scenes, responsive detail pages, keyboard controls for galleries and assembly steps, and accessible content without WebGPU or JavaScript. Detail pages now prepare zoom filters during idle time and keep full-width sections aligned with the footer during scrolling.
- 0f1f93d: Fit carousel visibility and preparation to the actual viewport instead of a fixed five-seat window. Space neighbouring models using their display envelope, maintain ordering on wide screens, and share visibility between GPU models, posters and hit targets. Scope detail framing styles to the hero so preloading a detail route cannot enlarge carousel geometry.

  Keep compact side previews in the model area as they recede, clear of the summary below.

  Give transition playback its own bounded safety window after route and shader preparation, preventing slow preparation from cancelling the first animation frames.

- f7b22ab: Adopt Page Sections 0.6.0 in both packages and the website. Use the shared Popup and ButtonGroup for navigation, search and labelled appearance settings, remove the 0.5.1 compatibility controller and native sidebar patches, and expose ContentPage.pageEnd while retaining footer as an alias. Keep virtual scrolling, themed 3D surfaces and the industrial/exclusive showcases intact.

  Share border roles and CSS shadow color, size and intensity controls across Page Sections and spatial panels, including GPU glass. Retain per-material intensity and independent panel shadow overrides.

- 9939318: Keep the detail help button beside the projected summary edge during zoom, with the same final viewport inset as the minimap. Restore the authored refractive glass edge when an initially hidden popup opens. Display compact, theme-accented mouse/touch diagrams beside localized action labels while preserving complete screen-reader instructions.
- 2f9957d: Clarify automatic Three.js peer installation and automate coordinated npm releases through GitHub Flow.
- d755aac: Use quadratic section pose easing while completing only unfinished Assembly content and controls after scrolling stops. Give Assembly content a generous fully visible interval around its station, strengthen hero parallax outside 3XL, and keep the 3XL model pane stationary.

  Bound Assembly and Inspection panels to the reading viewport and share compact layouts between the model and its panel. Feature panels retain their natural content height. Keep inspection inventories in an adaptive internal scroller with a faded preview and prominent Show all action, local selection reveal, and repeat-click deselection. Native wheel input scrolls internal lists or the document according to its target, with normal scroll chaining outside inspection lists.

  Disable single-click zoom during inspection and support double-click model zoom in every detail section.

  On XS/S, choose the zoom minimap's left corner from the unzoomed preview's screen half and retain that corner throughout the zoom gesture.

- f7b22ab: Enlarge carousel models, lower compact model placement, and expand the turntable on wide viewports. Fade distant models as complete rendered silhouettes through the existing depth-blur buffer, preserving material occlusion and avoiding transparent ghost surfaces.

  Allow dragging from empty space inside summary links while keeping text selectable and clicks navigable. Keep summary headings free of hover underlines and restore the accent arrow inside compact panels.

- f7b22ab: Place compact carousel summaries below the model with a fixed height, flanking borderless arrows and separate selection dots. Make compact summaries and full summary titles native detail links while retaining live summary ownership. Use hover-only text-link underlines and consistent input borders. Honor explicit panel shadow colors across CSS and GPU surfaces, falling back to shared Page Sections shadow controls.

  Activate navigation history subscriptions when the stage becomes ready so browser Back restores focus to the originating summary link.

- 0f1f93d: Reuse the detail silhouette glow for hovered carousel models, allow the selected model to open its detail with drag-safe native navigation, and strengthen card hover depth and accent outlines. Share a bounded outline target and cache stationary masks to retain demand-driven rendering.
- 0f1f93d: Keep catalog cards equally tall with a single-line eyebrow and a reserved two-line title, both ellipsized when necessary. Preserve clipping and the hovered perspective while crossfading into full detail text and back. Add mouse and keyboard text depth to cards and remove pointer-driven motion from detail summary panels.
- 60da54e: Keep a shared environment, contact shadows and camera through hero and detail transitions. Support modelled rooms around tabletops, per-camera preview distance and lightweight surface maps for scene cards. Improve card motion, keyboard focus and compact hero layout.
- 8bbffca: Show cancellable SpaceMouse search feedback and remember explicit disconnection across visits. Fade header actions and matched custom fields in only when their summary counterparts are fully covered, using projected screen bounds in both scrolling and 3XL layouts.
- 0bb3b5c: Decouple 3XL viewer zoom from document scrolling and switch wheel ownership immediately between its separate regions. In stacked layouts, retain scroll/zoom gestures for 380ms, including zoom-out over empty canvas. Correct cursor anchoring so moving the wheel focus no longer drags the model or leaves a stale anchor.

  Add animated click/tap enlargement to the UI-clearance endpoint and a centered return from any zoom. Exclude drags, long presses and multi-touch gestures. Move stacked content sections down during zoom, with lightweight blur on nearby sections and breadcrumbs.

  Let carousel models overflow inset and transparent section boundaries while respecting full-width backgrounds. Cap inset L sections at 1536px with rounded outer corners and aligned submenus. Zoom retains wheel ownership outside the model from the start of panel clearance; shallow zoom releases it immediately. Outward wheel zoom returns to the fitted stage center independently of pointer position.

  Synchronize section movement with the submenu, preserve its 12px viewport inset, and anchor the 3XL pane to the corner controls. Center click enlargement in the entire viewport and let a new click interrupt wheel zoom immediately.

  Keep click-to-reset authoritative over residual wheel events and delayed scroll notifications. Reduce repeated responsive-layout calculations and DOM writes in detail and catalog animation frames, reuse render/zoom scratch state, and compare held scene captures numerically without changing rendering quality, motion curves or SpaceMouse connection behavior.

  Restore two-finger touch panning at a fixed zoom and while pinching in or out. Keep the grabbed point under the moving touch midpoint through scroll reveal and zoom damping, and release it when returning to one-finger rotation. Preserve mouse zoom-out recentering.

  Let empty-stage wheel zoom start as soon as panels begin fading, retaining the gesture through the return to the overview until a 380ms pause. Keep shallow zoom, visible HTML controls and the separate 3XL content region independently scrollable.

- c20fcd9: Fix responsive catalog return transitions, preserve live summary panel state and typography, and allow native touch scrolling over detail panels and media rails. Keep docked geometry visible at the viewport edge, contain wide models within the stage focus area, and ease the 3XL content pane away during zoom. Align detail controls and breadcrumbs with the shared layout contract.

  Load individual icons instead of the icon barrel to reduce development startup work. The repository now provides separate Basics and Showcase applications, with independent development, build and preview commands and a persistent light/dark Showcase navigation shell.

  Place help before SpaceMouse in the detail controls, refine the detail/fullscreen icon strokes, and round only the inward-facing corners of media rail and submenu scroll buttons. Use consistent 8px Industrial theme radii and refresh the logo across the website, demo and package documentation.

- cb4b1e1: Unify 3XL reading-pane surfaces with theme blur and at least 80% opacity. Join compact summaries to their sections with square lower corners, including glass panels. Release hidden content from interaction during zoom and fade geometry outlines with the interface.

  Keep wheel scrolling and model zoom in separate 800ms gestures, route pinch across detail media and summary content to the model, and progressively reveal the page top while zooming. Suppress browser pinch magnification throughout the shell while retaining keyboard/browser-menu zoom.

  Hover outlines follow the live device-orientation transform. Zoom reveals the page from the first inward movement and preserves the cursor or pinch anchor across scroll-dependent projection changes. Touch pinch uses one damped dolly path without duplicate OrbitControls pan or zoom.

  Keep High-resolution outline sources attached to the live sensor-driven model after refinement, handoff and theme changes. Couple page reveal and interface clearance to one reversible timeline when zoom starts from a scrolled position.

  Render the 3XL reading-pane backdrop blur outside the scrolling clip so it actually softens the 3D stage behind all content surfaces. Preserve section colors and at least 80% background opacity without stacking translucent backgrounds.

- 7bb43c0: Keep detail docking and minimap rendering continuous across scrolling and viewport changes. Preserve device tilt when photographs are selected, retain native rotation and screen-space panning sensitivity at every zoom level, and support two-axis trackpad panning only after panels fully clear, in fullscreen, or over the separate 3XL stage, including its empty background. Use gesture direction instead of learned device classification: a clearly horizontal start enables two-axis panning for that gesture in an eligible stage, vertical starts retain ordinary scroll/zoom, and pinch always zooms. Keep gesture ownership stable and preserve mouse and touch navigation. Prevent viewport refits from triggering page reveal and keep section layout stable during scrollspy updates. Use a reversible minimap dock boundary, feather departing content beneath the scroll header, conceal breadcrumbs beneath glass navigation, and distinguish wheel inertia from fresh input when handing off between scroll and zoom.
- deffe3d: Connect to the local SpaceMouse driver only after explicit activation in the 3D controls help. Cancel pending connections when disabled or disposed, avoiding local-device permission prompts during ordinary detail navigation. Restore keyboard focus after the help panel becomes visible. Enable device orientation for both detail geometry and minimaps on the website.

  Restore carousel backdrop blur by clipping overflow without creating a backdrop root. Respect the theme's full tint opacity range and solid surface setting, and keep summary fades from isolating the backdrop. Add browser regressions for sensor motion, explicit driver access and the rendered frosted surface.

- 0f1f93d: Show native full-title tooltips only on truncated cards. Fit models to the rectangular card area and increase text and model depth on hover. Update carousel indicators during dragging, animate distant dot selections, and soften models by distance and panels as they fade. Reuse bounded defocus buffers and a single rear capture for glass compositing while retaining on-demand rendering.
- 1edc100: Keep room perspective and lighting continuous between hero and detail views. Improve assembly and inspection highlighting, navigation to installed parts, double-click and touch zoom, portrait layouts and carousel controls.
- d755aac: Add contrasting inspection silhouette edges, stable camera anchors for expanding document inventories, and an interruptible assembly wipe for coarse scroll input. Document shared panel-side support for feature, assembly and inspection sections.
- 17da6b8: Upgrade Page Sections to 0.9.3. Medium cards use three-column spans on the L container grid and contained media uses a 12px inset. Keep spatial hover geometry stable, preserve poster depth and freeze the foreground card border during staged navigation. Share spatial panel tint/blur with Page Sections popups and sidebars, resolve breadcrumb Home links against the application base and expose content-page Home overrides.
- d755aac: Restore stronger detail-page trackpad pinch zoom while retaining physical Ctrl+wheel sensitivity. Support Command+wheel and show the Mac modifier in interaction help.
- 0f1f93d: Render carousels as native horizontal scroll-snap rails before WebGPU is ready, keeping their intrinsic dimensions and selected summary position during enhancement. Preserve fallback selections and native detail links, fade posters into prepared GPU output, and align initial document and theme styles. Carousel hover and keyboard focus now smoothly remove model defocus and expose the complete element identity through a tooltip.
- d755aac: Broaden Assembly scroll fades and preserve a visible wipe for coarse wheel input without delaying document movement or camera poses. Keep controls and Assembly panel emphasis synchronized with the visible build, including direction changes, reduced motion and adjacent build handoffs.
- c20fcd9: Start catalog navigation sooner by deferring future scroll-quality and close-up shader warmups until after the transition. Avoid unnecessary layout reads for resting corner controls and batch computed-style snapshots without dropping authored styles.

  Show immediate, persistent navigation feedback before transition preparation. Keep it visible across route binding, remove it when motion begins, and clean it up on cancellation, superseding navigation or device loss. Preserve transition timing, reduced-motion behavior and semantic fallback navigation.

- f7b22ab: Add independent border and panelBorder theme colors for controls and surfaces. Icon buttons and ButtonGroups share the card border; panels and navigation use the panel border, with bottom-only edges on docked headers. Transparent colors disable edges without changing layout.
- d755aac: Unify detail camera poses, framing, assembly transitions, section emphasis and controls on one interruptible story playhead. Smooth coarse scroll input, settle unfinished transitions in the travel direction without moving the document, preserve manual handoffs, and add touch rotation/pan inertia with reduced-motion support.

  Gate transitions and completion on visible reading content, retain spring velocity through the scroll tail, and anchor assembly controls inside their document section. Cache their document coordinates so scrolling does not trigger a full panel remeasurement every frame.

- f7b22ab: Keep carousel summary panels in front of the selected model at every viewport size, including full-size panels with overlapping geometry. Fade the detail subnavigation's top border together with its docking corner animation, preserving the header overlap without a gap or doubled edge.

  Use identical compact content spacing in carousel and detail property panels. Give full carousel panels more viewport height and higher height limits while retaining a preview of the following section and scrolling for unusually long content in short windows. Keep carousel sizing independent of neighbouring sections, increase compact carousel separation, and align detail controls, media borders and embedded 3XL panels with the shared theme. Refresh the Chronograph fallback poster to match its authored detail camera.

- d755aac: Add SpatialInspectionSection with shared HTML/model hover and selection, stable semantic items referencing multiple canonical-frame regions, bounded ownership and gesture-safe depth-aware picking. Preserve the existing detail scene, camera, assembly presentation, zoom transitions and preview isolation. Add the reviewed three-item/four-target ASV101 connections pilot.
- 20d1253: Compose SpatialObject and SpatialScene entries in the same card grids and carousels. Live previews share their cameras with SpatialHero for transitions in both directions. Reduce initial scene transfers, improve object framing and drive the card outline, glow and motion from a shorter mouse approach.
- d755aac: Finish paused transitions into or out of assembly sections on one finite, velocity-continuous path with document-relative framing. Keep feature, inspection and hero-only transitions scroll-controlled. Attach completed motion to the near edge of a held pose, and rebase repeated reversals from the visible frame to prevent vertical jumps or stranded offsets. Keep subsequent document travel synchronous instead of damping it a second time. Skip obsolete poses during fast scrolling, and keep assembly controls sticky within their section. Use hero-based section heights in flow layouts and compact reading sections at 3XL.
- f6ffed4: Reduce redundant scene and carousel rendering, support WebKit trackpad pinch, and stabilize carousel positioning and live hero flights. Scene cards can supply a dark poster and a separate preview mesh without changing product navigation.
- 87ed874: Keep detail summary panels sticky only within their hero section, synchronizing their surface and content clipping during scroll. Size summaries from their content so long titles, wrapped features and late font changes remain inside the panel. Prevent fullscreen corner controls from pinning summary panels during ordinary page scrolling.
- d755aac: Synchronize detail model poses, framing and submenu indicators with the document's visual scroll position. Remove their extra temporal lag, keep movement flowing through section poses, and take a direct path when fast scrolling skips intermediate sections. Preserve release continuation only for unfinished assembly transitions.

  Restore native touch scrolling and release momentum on the empty 3D stage while retaining model rotation and pan inertia. Show a pointer cursor, without the 3D-arrow hint, over selectable inspection parts.

  Reduce assembly transition stalls by reusing outline geometry for visibility updates, caching full/scroll-quality transition targets, warming their pipelines offscreen, and reusing endpoint visibility buffers.

- 9939318: Keep native help content and its glass surface aligned in every zoom frame. Move the help control closer to the summary and keep its corner inset clear of classic scrollbars.
- 9939318: Improve touch interaction across collection and detail pages. Carousel model areas coordinate horizontal rotation and vertical page scrolling in the same gesture, with direction changes and damped momentum on both axes. Scrolling outside model areas and two-finger page zoom remain native. Model rotation and pinch gestures release ownership correctly so the next gesture works immediately and background scrolling remains available. Restrict hover effects to mouse input, avoid touch hover raycasts, and coalesce animated rendering with shared scroll updates.
- d755aac: Resolve the active spatial section, panel emphasis, feature connector and submenu together on the same presentation frame. Preserve ordinary section navigation and nested heading ownership while retaining the last model pose.

  Extend the shared Assembly model wipe and control fade to 20–80% of each scroll interval, preserving the fully visible hold and content-only completion after scrolling stops.

- 9939318: Synchronize the summary panel and help control along a shared close-up path, completing control travel and minimap expansion when the panels finish fading. Add a host-localizable mouse navigation hint with a SpaceMouse link beneath the gesture diagrams.

## 1.0.0-beta.28

### Minor Changes

- 7f0219c: Hero placements can link to internal or external destinations and supply their own accessible tooltip text. Set `href` to `null` to keep a model visible without a link, focus target or discovery outline. Existing empty strings still disable navigation.

## 1.0.0-beta.27

### Patch Changes

- Keep room perspective and lighting continuous between hero and detail views. Improve assembly and inspection highlighting, navigation to installed parts, double-click and touch zoom, portrait layouts and carousel controls.

## 1.0.0-beta.26

### Patch Changes

- Orbit objects and scenes in cards and heroes with inertial motion and horizontal touch gestures. Preserve the active navigation source and the shared camera through model changes.
- Add coordinated part highlighting, step inventories and a return to the completed model for assembly guides.
- 93104f0: Reduce redundant scene and carousel rendering, support WebKit trackpad pinch, and stabilize carousel positioning and live hero flights. Scene cards can supply a dark poster and a separate preview mesh without changing product navigation.

## 1.0.0-beta.25

### Patch Changes

- Keep a shared environment, contact shadows and camera through hero and detail transitions. Support modelled rooms around tabletops, per-camera preview distance and lightweight surface maps for scene cards. Improve card motion, keyboard focus and compact hero layout.

## 1.0.0-beta.24

### Patch Changes

- b9d689d: Compose SpatialObject and SpatialScene entries in the same card grids and carousels. Live previews share their cameras with SpatialHero for transitions in both directions. Reduce initial scene transfers, improve object framing and drive the card outline, glow and motion from a shorter mouse approach.

## 1.0.0-beta.23

### Minor Changes

- a2d393c: Add optional dark background intensity, tiled surface detail and soft backgrounds below products. Support height-corrected HDR panoramas and independent dark theme lighting. Keep the modelled room visible beneath the floor and preserve compact overview framing after manual rotation. Keep product backgrounds at a consistent exposure as surfaces fade. Filter hall lights without coarse mip levels, stabilize sensor motion, improve picking through model openings and allow transitions to cards crossing the fold.

  Keep the detail camera still on hover, use a bounding sphere for touch rotation, open help only on request, and use Page Sections tooltips including the configurable overview label. Hero posters no longer expose product links. Include a separate link to each featured product in the page content.

## 1.0.0-beta.22

### Minor Changes

- f99f7a2: Add optional spatial hero highlights with a replay button, focus outlines and reduced-motion support. Increase hero device tilt sensitivity. Stabilize contact shadows and align model orientation during hero transitions. Keep compact detail geometry anchored when mobile browser controls change height.
- e464756: Share SpatialHero environments and authored product placements with detail pages through the optional environment and environmentOptions fields.

  Use `groundProjection.wallRadius` to project indoor panoramas onto upright walls and `environmentOptions.fadeBackgroundWithSurface` to fade a room with its tabletop at low viewing angles. Use `surface.kind: 'floor'` for a modelled interior with room-scale shadows that stays visible at eye level.

  Add optional depth of field for distant architecture and floors. Fixed product placements can share a shadow atlas across the hero, flight and detail views.

## 1.0.0-beta.21

### Minor Changes

- Add SpatialHeroSection with responsive opening heights, a persistent title, model navigation and optional ground-projected panoramic environments.

## 1.0.0-beta.20

### Added

- Shared detail-section camera views, responsive framing and optional feature-to-model connectors on one stage.
- Cumulative Assembly presentation with remembered steps, scroll-controlled vertical wipes and zoom-controlled minimap wipes. Main model, preview and minimap retain stable full-product bounds and authored materials.
- Inspection definitions for canonical connection regions and versioned, lazily loaded exact part surfaces. Semantic picking persists across LODs; hover and selected outlines include contrasting and occluded edges.

### Improved

- Use one document clock for pose, framing, section emphasis and navigation, with easeInOutQuad and direct paths across skipped sections. Preserve manual interaction and terminal poses without vertical correction jumps. Keep the 3XL model pane stationary.
- Give Assembly fades 80% of each scroll leg and a 400 ms full-range presentation speed limit for coarse input. Complete only unfinished content/controls after a pause; never continue camera positioning. Hide Assembly emphasis when its visible content has faded out.
- Restore native touch-page momentum on empty stage areas, touch rotation/pan inertia and stronger precision pinch zoom. Support Command+wheel on macOS, Ctrl+wheel, and double-click zoom; inspection single clicks select parts.
- Reuse transition buffers, render targets, outline geometry and warmed pipelines. Exact endpoints require no additional transition draws.
- Respect reduced motion, HTML fallbacks and stable responsive layout. Choose the compact zoom minimap corner from its preview position.

## 1.0.0-beta.19

### Patch Changes

- Match minimap and isolated capture HDR intensity to the environment-lit detail model. Remove capture-only fill/key lights to avoid overexposed previews and brightness changes during minimap transitions.

- Add optional cumulative model sequences with instance-scoped controls. Synchronize building steps across detail LODs and minimaps, preserve camera framing and reset state on navigation.

- Upgrade Page Sections to 0.9.3. Medium cards use three-column spans on the L container grid and contained media uses a 12px inset. Keep spatial hover geometry stable, preserve poster depth and freeze the foreground card border during staged navigation. Share spatial panel tint/blur with Page Sections popups and sidebars, resolve breadcrumb Home links against the application base and expose content-page Home overrides.

## 1.0.0-beta.18

### Patch Changes

- Keep carousel summary panels in front of the selected model at every viewport size, including full-size panels with overlapping geometry.

- Fade the detail subnavigation's top border together with its docking corner animation, preserving the header overlap without a gap or doubled edge.

- 4ed4a7d: Use restrained carousel model framing with independent carousel/grid poses, place compact summaries below models, increase compact model separation, and expand the turntable on wide viewports. Fade distant models as complete rendered silhouettes through the existing depth-blur buffer, preserving material occlusion and avoiding transparent ghost surfaces.

  Allow dragging from empty space inside summary links while keeping text selectable and clicks navigable. Keep summary headings free of hover underlines and restore the accent arrow inside compact panels.

- 452e6c1: Place compact carousel summaries below the model with a fixed height, flanking borderless arrows and separate selection dots. Make compact summaries and full summary titles native detail links while retaining live summary ownership. Use hover-only text-link underlines and consistent input borders. Honor explicit panel shadow colors across CSS and GPU surfaces, falling back to shared Page Sections shadow controls.

  Activate navigation history subscriptions when the stage becomes ready so browser Back restores focus to the originating summary link.

- Use identical compact content spacing in carousel and detail property panels. Give full carousel panels more viewport height and higher height limits while retaining a preview of the following section and scrolling for unusually long content in short windows. Keep carousel sizing independent of neighbouring sections, increase compact carousel separation, and align detail controls, media borders and embedded 3XL panels with the shared theme. Refresh the Chronograph fallback poster to match its authored detail camera.

## 1.0.0-beta.17

### Patch Changes

- Adopt Page Sections 0.6.0 in both packages and the website. Use the shared Popup and ButtonGroup for navigation, search and labelled appearance settings, remove the 0.5.1 compatibility controller and native sidebar patches, and expose ContentPage.pageEnd while retaining footer as an alias. Keep virtual scrolling, themed 3D surfaces and the industrial/exclusive showcases intact.

  Share border roles and CSS shadow color, size and intensity controls across Page Sections and spatial panels, including GPU glass. Retain per-material intensity and independent panel shadow overrides.

- 748cf39: Add independent border and panelBorder theme colors for controls and surfaces. Icon buttons and ButtonGroups share the card border; panels and navigation use the panel border, with bottom-only edges on docked headers. Transparent colors disable edges without changing layout.

## 1.0.0-beta.16

### Major Changes

- Require geometry.low and geometry.high on element data instead of glb and optional lodPair. Normalize identical URLs to shared cached resources and support URL-only geometry without generated bounds. Require ContentPage.hdr and SpatialListPage.hdr explicitly instead of inferring category lighting from the first element. Update examples, tests and migration documentation.
- Simplify authoring around flat SpatialElementData and shared SpatialTheme. Remove SpatialStageConfig and BrandStageShell stage/catalog props, register page-owned data automatically, project list assets without includeStage, and provide createSpatialTheme plus optional content defaults. See docs/configuration-migration.md and docs/getting-started.md before upgrading.

### Minor Changes

- Keep 3XL scroll compensation local to fixed frames, avoiding inherited per-frame style invalidations across the detail content.
- Wait for renderer initialization before submitting frames requested by theme or navigation changes, including collection pages without a detail viewport.
- Add a themed detail/fullscreen view switch beside 3D help, with localized tooltips and a viewport fallback when the Fullscreen API is unavailable or denied. Fullscreen preserves camera navigation and SpaceMouse, keeps the expanded live minimap and help, and accepts mouse/touch input across the canvas without model picking or hover glow.

  Match the controls' corner radii, restore the fitted view from the detail button and fade its selection with zoom. Project and clip the minimap viewport at its actual size around the shared model center, keeping it stable during orbit. Align the demo header with the brand layouts and keep breadcrumbs visible.

- Add subtle, screen-orientation-aware device motion to list cards, detail geometry, minimaps and the carousel. ListSection and CarouselSection enable the effect automatically without a configuration prop; detail geometry and minimaps can opt in at the stage. Activate supported sensors automatically, request permission on navigation when required, and respect reduced motion. Keep carousel controls stationary, preserve mouse proximity rotation, and give the selected geometry stronger rotation than the shared background perspective.

  Pause sensor processing and animation throughout touch gestures and scrolling, then recalibrate to the new device pose and ease back in without jumps. Stabilize mobile rendering when the browser address bar resizes the viewport and keep visible headers continuous during category-to-detail transitions.

- Adopt Page Sections 0.4.1 with composable page headings and shared sidebar navigation. Support nested collection/detail route namespaces. Allow a complete navigation snippet inside BrandStageShell, preserve native input on ordinary Page Sections, and align carousel heading measurements with the shared heading markup. Add a public documentation and showcase website, separate minimal demo and test applications, and a single-PR release workflow. Documentation and package READMEs now point to spatial-elements.bergjohann.com.
- Improve progressive enhancement with a native horizontal scroll-snap carousel fallback. Add a shared spatial turntable with geometry-shaped shadows, pointer response, navigation arrows and contextual cursor hints. Coordinate mouse, touch and trackpad momentum with smooth product selection while preserving text selection and vertical page scrolling.

  Unify carousel and detail summaries and stabilize their transitions, including panel backgrounds, moving hover effects and zoomed model handoff. Keep visible headers continuous across navigation and prevent duplicate fallback geometry when returning from a zoomed detail view.

- Add unobtrusive, session-aware 3D interaction guidance with a 40px themed icon button, anchored help, a touch hint and a finite introductory mouse orbit. Add host-supplied interface messages with per-string English fallbacks and document translation/accessibility behavior. Panels support a lift-only hover response and controls that remain available during model close-up.
- Refine interaction help with recurring hover prompts until actual model interaction, delayed hover dismissal, a synchronized close-up corner position and submenu-style button highlighting. Render native help popovers with the actual themed panel surface, including WebGPU glass, and reduce the panel pointer approach range.
- Introduce a shared responsive layout contract for content grids, square S/M/L cards,
  carousel summaries, detail media, docking and the document-scrolled 3XL detail pane.
  The same numeric layout resolves DOM and 3D targets. Add explicit ContentGrid and
  ContentBlock authoring, section background roles, separate control/panel radii, a
  persistent navigation shell, media selection and persistent custom summary content.

  Prepared catalog sources can begin their forward transition using numeric destination
  anchors before the detail route mounts. The original model and live panel remain visible
  through loading and binding; custom summary state survives the handoff. Known compact
  destinations can declare `targetPresentation: 'dock'`. Unsupported or unprepared links
  retain the ordinary navigation path, including native history and focus policies.
  The source-first path currently requires `?stagedNavigation=1` while its production
  performance acceptance is evaluated.

  Layout migration is required for applications that rely on the former automatic
  section headlines, default translucent section backgrounds, auto-fill card widths,
  fixed summary heights or private component selectors. Supply `headline` separately
  from the navigation `title`, select section backgrounds explicitly and replace
  structural overrides with grid spans. Existing explicitly authored legacy section
  styles and theme radii keep their documented compatibility behavior.

  Detail media selection always starts with the 3D item, including an empty authored
  `media` array. Selecting an image or video hides the 3D background; history return
  starts with 3D again. Legacy `drawing` entries remain type-compatible but display the
  documented unavailable state until replaced with a supported image or video source.
  Custom exhaustive media handlers must also cover the new `video` and `youtube` variants.

  See `docs/layout-migration.md` and the illustrated Markdown guides in `docs/wiki/`
  for the layout rules, design reasons, accessibility behavior and migration examples.

- Support reactive runtime themes, optional HDR backdrop overrides and resolved color schemes without resetting element interaction. Export a reusable controlled ButtonGroup and use it for the detail/fullscreen switch. Add shell-owned light, dark and system examples with session preference persistence.
- Adopt Page Sections 0.3.0 for common layout, section backgrounds and registries, page composition, cards and responsive navigation. Spatial adapters retain GPU endpoints, persistent card roots, carousel interaction, docking and virtual scrolling.

  Cards use configurable media frames with independent equal-height text areas. SpatialCardGridSection (formerly ListSection) and SpatialListPage accept cardSize, cardVariant, cardTone, mediaAspect, mediaFit, textAlign and editorial itemSpan. SpatialCarouselSection (formerly CarouselSection) keeps rear models above opaque section backgrounds and clips rendering and interaction to the configured surface. The old component names remain deprecated aliases. BrandStageShell accepts brand, items and tools; small layouts expose satellites through Settings. See docs/page-sections-migration.md for changed geometry and private selectors.

- Update the supported Three.js peer to ^0.186.1. Applications must upgrade their shared
  Three.js installation; TypeScript consumers should use @types/three 0.186.0.
- Adopt Page Sections 0.5.0, Three.js 0.187, SvelteKit 3 and current compatible tooling. Use the maintained @lucide/svelte package. SvelteKit consumers require Node.js 22.17 or newer; repository tooling uses Node.js 24.

  Unify spatial cards with Page Sections: replace cardVariant with cardShadow, display supplied descriptions, and preserve responsive card-size allocation unless itemSpan is explicitly supplied. Stretch card placements to equal heights and register the native inner link for keyboard focus, full-card navigation and focus restoration. Keep text and media endpoints separate for 3D transitions. Handle SvelteKit 3 preload errors and shallow navigation hooks without starting spatial route transitions.

  Preserve back/forward transitions for history entries carrying shallow metadata. Keep catalog fade captures in the linear working color space and serialize hidden minimap shader preparation for Three.js 0.187.

### Patch Changes

- Fit carousel visibility and preparation to the actual viewport instead of a fixed five-seat window. Space neighbouring models using their display envelope, maintain ordering on wide screens, and share visibility between GPU models, posters and hit targets. Scope detail framing styles to the hero so preloading a detail route cannot enlarge carousel geometry.

  Keep compact side previews in the model area as they recede, clear of the summary below.

  Give transition playback its own bounded safety window after route and shader preparation, preventing slow preparation from cancelling the first animation frames.

- Keep the detail help button beside the projected summary edge during zoom, with the same final viewport inset as the minimap. Restore the authored refractive glass edge when an initially hidden popup opens. Display compact, theme-accented mouse/touch diagrams beside localized action labels while preserving complete screen-reader instructions.
- Clarify automatic Three.js peer installation and automate coordinated npm releases through GitHub Flow.
- Reuse the detail silhouette glow for hovered carousel models, allow the selected model to open its detail with drag-safe native navigation, and strengthen card hover depth and accent outlines. Share a bounded outline target and cache stationary masks to retain demand-driven rendering.
- Keep catalog cards equally tall with a single-line eyebrow and a reserved two-line title, both ellipsized when necessary. Preserve clipping and the hovered perspective while crossfading into full detail text and back. Add mouse and keyboard text depth to cards and remove pointer-driven motion from detail summary panels.
- Show cancellable SpaceMouse search feedback and remember explicit disconnection across visits. Fade header actions and matched custom fields in only when their summary counterparts are fully covered, using projected screen bounds in both scrolling and 3XL layouts.
- Decouple 3XL viewer zoom from document scrolling and switch wheel ownership immediately between its separate regions. In stacked layouts, retain scroll/zoom gestures for 380ms, including zoom-out over empty canvas. Correct cursor anchoring so moving the wheel focus no longer drags the model or leaves a stale anchor.

  Add animated click/tap enlargement to the UI-clearance endpoint and a centered return from any zoom. Exclude drags, long presses and multi-touch gestures. Move stacked content sections down during zoom, with lightweight blur on nearby sections and breadcrumbs.

  Let carousel models overflow inset and transparent section boundaries while respecting full-width backgrounds. Cap inset L sections at 1536px with rounded outer corners and aligned submenus. Zoom retains wheel ownership outside the model from the start of panel clearance; shallow zoom releases it immediately. Outward wheel zoom returns to the fitted stage center independently of pointer position.

  Synchronize section movement with the submenu, preserve its 12px viewport inset, and anchor the 3XL pane to the corner controls. Center click enlargement in the entire viewport and let a new click interrupt wheel zoom immediately.

  Keep click-to-reset authoritative over residual wheel events and delayed scroll notifications. Reduce repeated responsive-layout calculations and DOM writes in detail and catalog animation frames, reuse render/zoom scratch state, and compare held scene captures numerically without changing rendering quality, motion curves or SpaceMouse connection behavior.

  Restore two-finger touch panning at a fixed zoom and while pinching in or out. Keep the grabbed point under the moving touch midpoint through scroll reveal and zoom damping, and release it when returning to one-finger rotation. Preserve mouse zoom-out recentering.

  Let empty-stage wheel zoom start as soon as panels begin fading, retaining the gesture through the return to the overview until a 380ms pause. Keep shallow zoom, visible HTML controls and the separate 3XL content region independently scrollable.

- Fix responsive catalog return transitions, preserve live summary panel state and typography, and allow native touch scrolling over detail panels and media rails. Keep docked geometry visible at the viewport edge, contain wide models within the stage focus area, and ease the 3XL content pane away during zoom. Align detail controls and breadcrumbs with the shared layout contract.

  Load individual icons instead of the icon barrel to reduce development startup work. The repository now provides separate Basics and Showcase applications, with independent development, build and preview commands and a persistent light/dark Showcase navigation shell.

  Place help before SpaceMouse in the detail controls, refine the detail/fullscreen icon strokes, and round only the inward-facing corners of media rail and submenu scroll buttons. Use consistent 8px Industrial theme radii and refresh the logo across the website, demo and package documentation.

- Unify 3XL reading-pane surfaces with theme blur and at least 80% opacity. Join compact summaries to their sections with square lower corners, including glass panels. Release hidden content from interaction during zoom and fade geometry outlines with the interface.

  Keep wheel scrolling and model zoom in separate 800ms gestures, route pinch across detail media and summary content to the model, and progressively reveal the page top while zooming. Suppress browser pinch magnification throughout the shell while retaining keyboard/browser-menu zoom.

  Hover outlines follow the live device-orientation transform. Zoom reveals the page from the first inward movement and preserves the cursor or pinch anchor across scroll-dependent projection changes. Touch pinch uses one damped dolly path without duplicate OrbitControls pan or zoom.

  Keep High-resolution outline sources attached to the live sensor-driven model after refinement, handoff and theme changes. Couple page reveal and interface clearance to one reversible timeline when zoom starts from a scrolled position.

  Render the 3XL reading-pane backdrop blur outside the scrolling clip so it actually softens the 3D stage behind all content surfaces. Preserve section colors and at least 80% background opacity without stacking translucent backgrounds.

- Keep detail docking and minimap rendering continuous across scrolling and viewport changes. Preserve device tilt when photographs are selected, retain native rotation and screen-space panning sensitivity at every zoom level, and support two-axis trackpad panning only after panels fully clear, in fullscreen, or over the separate 3XL stage, including its empty background. Use gesture direction instead of learned device classification: a clearly horizontal start enables two-axis panning for that gesture in an eligible stage, vertical starts retain ordinary scroll/zoom, and pinch always zooms. Keep gesture ownership stable and preserve mouse and touch navigation. Prevent viewport refits from triggering page reveal and keep section layout stable during scrollspy updates. Use a reversible minimap dock boundary, feather departing content beneath the scroll header, conceal breadcrumbs beneath glass navigation, and distinguish wheel inertia from fresh input when handing off between scroll and zoom.
- Connect to the local SpaceMouse driver only after explicit activation in the 3D controls help. Cancel pending connections when disabled or disposed, avoiding local-device permission prompts during ordinary detail navigation. Restore keyboard focus after the help panel becomes visible. Enable device orientation for both detail geometry and minimaps on the website.

  Restore carousel backdrop blur by clipping overflow without creating a backdrop root. Respect the theme's full tint opacity range and solid surface setting, and keep summary fades from isolating the backdrop. Add browser regressions for sensor motion, explicit driver access and the rendered frosted surface.

- Show native full-title tooltips only on truncated cards. Fit models to the rectangular card area and increase text and model depth on hover. Update carousel indicators during dragging, animate distant dot selections, and soften models by distance and panels as they fade. Reuse bounded defocus buffers and a single rear capture for glass compositing while retaining on-demand rendering.
- Render carousels as native horizontal scroll-snap rails before WebGPU is ready, keeping their intrinsic dimensions and selected summary position during enhancement. Preserve fallback selections and native detail links, fade posters into prepared GPU output, and align initial document and theme styles. Carousel hover and keyboard focus now smoothly remove model defocus and expose the complete element identity through a tooltip.
- Start catalog navigation sooner by deferring future scroll-quality and close-up shader warmups until after the transition. Avoid unnecessary layout reads for resting corner controls and batch computed-style snapshots without dropping authored styles.

  Show immediate, persistent navigation feedback before transition preparation. Keep it visible across route binding, remove it when motion begins, and clean it up on cancellation, superseding navigation or device loss. Preserve transition timing, reduced-motion behavior and semantic fallback navigation.

- Keep detail summary panels sticky only within their hero section, synchronizing their surface and content clipping during scroll. Size summaries from their content so long titles, wrapped features and late font changes remain inside the panel. Prevent fullscreen corner controls from pinning summary panels during ordinary page scrolling.
- Keep native help content and its glass surface aligned in every zoom frame. Move the help control closer to the summary and keep its corner inset clear of classic scrollbars.
- Improve touch interaction across collection and detail pages. Carousel model areas coordinate horizontal rotation and vertical page scrolling in the same gesture, with direction changes and damped momentum on both axes. Scrolling outside model areas and two-finger page zoom remain native. Model rotation and pinch gestures release ownership correctly so the next gesture works immediately and background scrolling remains available. Restrict hover effects to mouse input, avoid touch hover raycasts, and coalesce animated rendering with shared scroll updates.
- Synchronize the summary panel and help control along a shared close-up path, completing control travel and minimap expansion when the panels finish fading. Add a host-localizable mouse navigation hint with a SpaceMouse link beneath the gesture diagrams.

## 1.0.0-beta.15

### Patch Changes

- Keep detail docking and minimap rendering continuous across scrolling and viewport changes. Preserve device tilt when photographs are selected, retain native rotation and screen-space panning sensitivity at every zoom level, and support two-axis trackpad panning only after panels fully clear, in fullscreen, or over the separate 3XL stage, including its empty background. Use gesture direction instead of learned device classification: a clearly horizontal start enables two-axis panning for that gesture in an eligible stage, vertical starts retain ordinary scroll/zoom, and pinch always zooms. Keep gesture ownership stable and preserve mouse and touch navigation. Prevent viewport refits from triggering page reveal and keep section layout stable during scrollspy updates. Use a reversible minimap dock boundary, feather departing content beneath the scroll header, conceal breadcrumbs beneath glass navigation, and distinguish wheel inertia from fresh input when handing off between scroll and zoom.

## 1.0.0-beta.14

### Patch Changes

- Start empty-stage wheel zoom when panels begin fading and retain it through the return to the overview until a 380ms pause. Preserve immediate scrolling outside shallow zoom and independent 3XL content scrolling.

- Restore two-finger panning at a fixed zoom and during inward or outward pinch gestures, including scroll reveal and the damped zoom tail. Preserve one-finger rotation and mouse zoom-out recentering.

- Complete click-to-reset despite residual wheel events and delayed scroll notifications. Reduce repeated layout calculations, DOM writes and temporary allocations in detail, catalog transitions, rendering and SpaceMouse buffering without changing visual output or animation curves.

- Synchronize section movement with the submenu, preserve its 12px viewport inset, and anchor the 3XL pane to the corner controls. Center click enlargement in the entire viewport and let a new click interrupt wheel zoom immediately.

- Let carousel models overflow inset and transparent section boundaries while respecting full-width backgrounds. Zoom retains wheel ownership outside the model from the start of panel clearance; shallow zoom releases it immediately. Outward wheel zoom returns to the fitted stage center independently of pointer position.

- Decouple 3XL viewer zoom from document scrolling and switch wheel ownership immediately between its separate regions. In stacked layouts, retain scroll/zoom gestures for 380ms, including zoom-out over empty canvas. Correct cursor anchoring so moving the wheel focus no longer drags the model or leaves a stale anchor.

  Add animated click/tap enlargement to the UI-clearance endpoint and a centered return from any zoom. Exclude drags, long presses and multi-touch gestures. Move stacked content sections down during zoom, with lightweight blur on nearby sections and breadcrumbs.

## 1.0.0-beta.13

### Patch Changes

- Keep High-resolution outlines attached to the live model after refinement, handoff and theme changes. Unify page reveal and interface clearance when zooming from a scrolled position.

- Keep hover outlines synchronized with device orientation. Start page reveal at the first inward zoom and preserve the cursor or pinch anchor while scrolling. Use one damped touch zoom path to avoid duplicate dolly and pan.

- Unify 3XL reading-pane surfaces with theme blur and at least 80% opacity. Join compact summaries to their sections with square lower corners, including glass panels. Release hidden content from interaction during zoom and fade geometry outlines with the interface.

  Keep wheel scrolling and model zoom in separate 800ms gestures, route pinch across detail media and summary content to the model, and progressively reveal the page top while zooming. Suppress browser pinch magnification throughout the shell while retaining keyboard/browser-menu zoom.

## 1.0.0-beta.12

### Patch Changes

- Center docked minimap silhouettes within the header while keeping hover enlargement inside the viewport. Synchronize stacked minimap travel with the media rail, restore compact carousel padding, correct header corners, and center 42px quantity controls with the actions in 3XL. Refresh showcase presentation poses.

- Exclude Android desktop-mode SpaceMouse controls, reveal compact actions at half coverage, and use full-height quantity inputs with tooltips. Preserve offscreen scene pixels and summary height while scrolling, correct compact layout gaps and navigation corners, and synchronize minimap and breadcrumb motion.

- Adapt summary columns and compact headers to available space. Preserve title and eyebrow across layouts, contain 3XL header controls, begin the scroll reveal at minimap docking, and keep minimap geometry and mobile media aligned during scroll and zoom.

- Show cancellable SpaceMouse search feedback and remember explicit disconnection across visits. Fade header actions and matched custom fields in only when their summary counterparts are fully covered, using projected screen bounds in both scrolling and 3XL layouts.

## 1.0.0-beta.11

### Patch Changes

- Reconnect previously used SpaceMouse sessions after reload even when the browser still reports permission as prompt. Keep first visits opt-in and denied permissions blocked. Clarify the connect/disconnect tooltips.

- Restore SpaceMouse reconnection with legacy local-network permissions and remember successful connections for browsers without a supported permission query. Explicit permission decisions take precedence; automatic failures remain silent.

- Load WebGPU rendering only after a usable adapter probe; defer the SpaceMouse adapter and SDK until requested. Add a desktop-only themed SpaceMouse icon, actual connection status, silent granted reconnection, permission recovery and a brief connection toast.

- Preserve optional summary content such as manufacturer logos and price fields throughout carousel/detail transitions. Correct ACES color compensation so geometry outlines and minimap borders retain their authored theme colors, including saturated accents.

- Keep enabled SpaceMouse navigation attached to the active browser window. Reveal offscreen detail geometry with an animated scroll to the top, preserving the 3XL split layout's scroll position. Release driver focus when leaving the detail viewer. Keep navigation glass and satellite surfaces aligned with their content throughout zoom.

- Offer a visible SpaceMouse control with an explanation before requesting local-driver access. Reconnect automatically when loopback access is already granted, observe revocation, and offer retry from help. Cancel pending connections when disabled or disposed, avoiding local-device permission prompts during ordinary detail navigation. Restore keyboard focus after the help panel becomes visible. Enable device orientation for both detail geometry and minimaps on the website.

  Restore carousel backdrop blur by clipping overflow without creating a backdrop root. Respect the theme's full tint opacity range and solid surface setting, and keep summary fades from isolating the backdrop. Honor glass navigation surfaces on collection pages as well as details. Add browser regressions for sensor motion, permission states, the rendered frosted surface and the route-scoped Watches glass theme.

## 1.0.0-beta.10

### Patch Changes

- Keep navigation sticky for the first 32px of scrolling and overlap the 3XL detail submenu by half its height.

- Smooth silhouette outlines with denser edge sampling and coverage that closes pale antialiasing seams. Match detail-mask resolution to the rendered scene and preserve the theme accent through the stage's tone mapping.
- Use a crisp 3px hover outline by default, skip optional halo sampling when disabled, and retain bounded, reusable silhouette targets. Native media panels preserve rail clipping during zoom and docking.
- Release overlapping transition and zoom interaction locks independently so detail media stays selectable after navigation. Keep bound submenu references when panels are portaled, and synchronize glass-panel decorations with the docking fade.
- Add per-image contain/cover framing for detail media. Read minimap selection without rebuilding its live model, and let native media panels follow zoom visibility while retaining their scroll clipping.
- Scrolling inside a long detail media rail no longer docks the page header prematurely or blocks the first thumbnail. The dock threshold follows the page position independently of the rail's own scroll offset.
- Allow small image thumbnails independently of full-resolution media. Expand the website showcase with reviewed Wera, Logitech and item geometry, bounded WebP images and actual-model fallback renders; preserve sensitive overlapping grip surfaces while reducing material submissions and texture memory.
- Avoid resolving and copying styles for hidden navigation subtrees during transitions. Preserve the displayed image URL in decorative snapshots so route changes do not trigger broken or duplicate responsive-image requests.
- Match transitions using registered spatial element identities and authored links instead of URL conventions. Support grid-to-grid and carousel-to-carousel transitions alongside mixed layouts, and preserve history navigation across arbitrary route prefixes.

### Minor Changes

- Adopt Page Sections 0.4.1 with composable page headings and shared sidebar navigation. Support nested collection/detail route namespaces. Allow a complete navigation snippet inside BrandStageShell, preserve native input on ordinary Page Sections, and align carousel heading measurements with the shared heading markup. Add a public documentation and showcase website, separate minimal demo and test applications, and a single-PR release workflow. Documentation and package READMEs now point to spatial-elements.bergjohann.com.

## 1.0.0-beta.9

### Minor Changes

- Adopt Page Sections 0.3.0 for common layout, section backgrounds and registries, page composition, cards and responsive navigation. Spatial adapters retain GPU endpoints, persistent card roots, carousel interaction, docking and virtual scrolling.

  Cards use configurable media frames with independent equal-height text areas. SpatialCardGridSection (formerly ListSection) and SpatialListPage accept the shared card layout options, including cardSize, cardTone, cardVariant, mediaAspect, mediaFit, textAlign and editorial itemSpan. SpatialCarouselSection (formerly CarouselSection) renders rear models above opaque section backgrounds and clips spatial output to the configured surface. Old component names remain deprecated aliases. BrandStageShell accepts brand, items and tools; small layouts expose satellites through Settings. See docs/page-sections-migration.md for changed geometry and private selectors.

## 1.0.0-beta.8

### Minor Changes

- f7cef21: Introduce a shared responsive layout contract for content grids, square S/M/L cards,
  carousel summaries, detail media, docking and the document-scrolled 3XL detail pane.
  The same numeric layout resolves DOM and 3D targets. Add explicit ContentGrid and
  ContentBlock authoring, section background roles, separate control/panel radii, a
  persistent navigation shell, media selection and persistent custom summary content.

  Prepared catalog sources can begin their forward transition using numeric destination
  anchors before the detail route mounts. The original model and live panel remain visible
  through loading and binding; custom summary state survives the handoff. Known compact
  destinations can declare `targetPresentation: 'dock'`. Unsupported or unprepared links
  retain the ordinary navigation path, including native history and focus policies.
  The source-first path currently requires `?stagedNavigation=1` while its production
  performance acceptance is evaluated.

  Layout migration is required for applications that rely on the former automatic
  section headlines, default translucent section backgrounds, auto-fill card widths,
  fixed summary heights or private component selectors. Supply `headline` separately
  from the navigation `title`, select section backgrounds explicitly and replace
  structural overrides with grid spans. Existing explicitly authored legacy section
  styles and theme radii keep their documented compatibility behavior.

  Detail media selection always starts with the 3D item, including an empty authored
  `media` array. Selecting an image or video hides the 3D background; history return
  starts with 3D again. Legacy `drawing` entries remain type-compatible but display the
  documented unavailable state until replaced with a supported image or video source.
  Custom exhaustive media handlers must also cover the new `video` and `youtube` variants.

  See `docs/layout-migration.md` and the illustrated Markdown guides in `docs/wiki/`
  for the layout rules, design reasons, accessibility behavior and migration examples.

### Patch Changes

- Fix responsive catalog return transitions, preserve live summary panel state and typography, and allow native touch scrolling over detail panels and media rails. Keep docked geometry visible at the viewport edge, contain wide models within the stage focus area, and ease the 3XL content pane away during zoom. Align detail controls and breadcrumbs with the shared layout contract.

  Load individual icons instead of the icon barrel to reduce development startup work. The repository now provides separate Basics and Showcase applications, with independent development, build and preview commands and a persistent light/dark Showcase navigation shell.

- 8f647f0: Start catalog navigation sooner by deferring future scroll-quality and close-up shader warmups until after the transition. Avoid unnecessary layout reads for resting corner controls and batch computed-style snapshots without dropping authored styles.

  Show immediate, persistent navigation feedback before transition preparation. Keep it visible across route binding, remove it when motion begins, and clean it up on cancellation, superseding navigation or device loss. Preserve transition timing, reduced-motion behavior and semantic fallback navigation.

## 1.0.0-beta.7

### Minor Changes

- Add subtle, screen-orientation-aware device motion to list cards, detail geometry, minimaps and the carousel. ListSection and CarouselSection enable the effect automatically without a configuration prop; detail geometry and minimaps can opt in at the stage. Activate supported sensors automatically, request permission on navigation when required, and respect reduced motion. Keep carousel controls stationary, preserve mouse proximity rotation, and give the selected geometry stronger rotation than the shared background perspective.

  Pause sensor processing and animation throughout touch gestures and scrolling, then recalibrate to the new device pose and ease back in without jumps. Stabilize mobile rendering when the browser address bar resizes the viewport and keep visible headers continuous during category-to-detail transitions.

## 1.0.0-beta.6

### Minor Changes

- Improve progressive enhancement with a native horizontal scroll-snap carousel fallback. Add a shared spatial turntable with geometry-shaped shadows, pointer response, navigation arrows and contextual cursor hints. Coordinate mouse, touch and trackpad momentum with smooth product selection while preserving text selection and vertical page scrolling.

  Unify carousel and detail summaries and stabilize their transitions, including panel backgrounds, moving hover effects and zoomed model handoff. Keep visible headers continuous across navigation and prevent duplicate fallback geometry when returning from a zoomed detail view.

### Patch Changes

- 9ee5858: Fit carousel visibility and preparation to the actual viewport instead of a fixed five-seat window. Space neighbouring models using their display envelope, maintain ordering on wide screens, and share visibility between GPU models, posters and hit targets. Scope detail framing styles to the hero so preloading a detail route cannot enlarge carousel geometry.

  Keep compact side previews in the model area as they recede, clear of the summary below.

  Give transition playback its own bounded safety window after route and shader preparation, preventing slow preparation from cancelling the first animation frames.

- 9ee5858: Reuse the detail silhouette glow for hovered carousel models, allow the selected model to open its detail with drag-safe native navigation, and strengthen card hover depth and accent outlines. Share a bounded outline target and cache stationary masks to retain demand-driven rendering.
- 9ee5858: Keep catalog cards equally tall with a single-line eyebrow and a reserved two-line title, both ellipsized when necessary. Preserve clipping and the hovered perspective while crossfading into full detail text and back. Add mouse and keyboard text depth to cards and remove pointer-driven motion from detail summary panels.
- 9ee5858: Show native full-title tooltips only on truncated cards. Fit models to the rectangular card area and increase text and model depth on hover. Update carousel indicators during dragging, animate distant dot selections, and soften models by distance and panels as they fade. Reuse bounded defocus buffers and a single rear capture for glass compositing while retaining on-demand rendering.
- 9ee5858: Render carousels as native horizontal scroll-snap rails before WebGPU is ready, keeping their intrinsic dimensions and selected summary position during enhancement. Preserve fallback selections and native detail links, fade posters into prepared GPU output, and align initial document and theme styles. Carousel hover and keyboard focus now smoothly remove model defocus and expose the complete element identity through a tooltip.

## 1.0.0-beta.5

### Minor Changes

- 671b2de: Add a themed detail/fullscreen view switch beside 3D help, with localized tooltips and a viewport fallback when the Fullscreen API is unavailable or denied. Fullscreen preserves camera navigation and SpaceMouse, keeps the expanded live minimap and help, and accepts mouse/touch input across the canvas without model picking or hover glow.

  Match the controls' corner radii, restore the fitted view from the detail button and fade its selection with zoom. Project and clip the minimap viewport at its actual size around the shared model center, keeping it stable during orbit. Align the demo header with the brand layouts and keep breadcrumbs visible.

- a0d51dd: Support reactive runtime themes, optional HDR backdrop overrides and resolved color schemes without resetting element interaction. Export a reusable controlled ButtonGroup and use it for the detail/fullscreen switch. Add shell-owned light, dark and system examples with session preference persistence.

### Patch Changes

- a0d51dd: Keep detail summary panels sticky only within their hero section, synchronizing their surface and content clipping during scroll. Size summaries from their content so long titles, wrapped features and late font changes remain inside the panel. Prevent fullscreen corner controls from pinning summary panels during ordinary page scrolling.

## 1.0.0-beta.4

### Minor Changes

- 4b246c1: Add unobtrusive, session-aware 3D interaction guidance with a 40px themed icon button, anchored help, a touch hint and a finite introductory mouse orbit. Add host-supplied interface messages with per-string English fallbacks and document translation/accessibility behavior. Panels support a lift-only hover response and controls that remain available during model close-up.
- c35e335: Refine interaction help with recurring hover prompts until actual model interaction, delayed hover dismissal, a synchronized close-up corner position and submenu-style button highlighting. Render native help popovers with the actual themed panel surface, including WebGPU glass, and reduce the panel pointer approach range.

### Patch Changes

- 004b6e0: Keep the detail help button beside the projected summary edge during zoom, with the same final viewport inset as the minimap. Restore the authored refractive glass edge when an initially hidden popup opens. Display compact, theme-accented mouse/touch diagrams beside localized action labels while preserving complete screen-reader instructions.
- 8e1e137: Keep native help content and its glass surface aligned in every zoom frame. Move the help control closer to the summary and keep its corner inset clear of classic scrollbars.
- 50f73da: Improve touch interaction across collection and detail pages. Carousel model areas coordinate horizontal rotation and vertical page scrolling in the same gesture, with direction changes and damped momentum on both axes. Scrolling outside model areas and two-finger page zoom remain native. Model rotation and pinch gestures release ownership correctly so the next gesture works immediately and background scrolling remains available. Restrict hover effects to mouse input, avoid touch hover raycasts, and coalesce animated rendering with shared scroll updates.
- 432810f: Synchronize the summary panel and help control along a shared close-up path, completing control travel and minimap expansion when the panels finish fading. Add a host-localizable mouse navigation hint with a SpaceMouse link beneath the gesture diagrams.

## 1.0.0-beta.3

### Performance

- Bound rendering resolution and intermediate render targets, reuse prepared resources and reduce work during scrolling and page transitions.

### Major Changes

- 798ca43: Require geometry.low and geometry.high on element data instead of glb and optional lodPair. Normalize identical URLs to shared cached resources and support URL-only geometry without generated bounds. Require ContentPage.hdr and SpatialListPage.hdr explicitly instead of inferring category lighting from the first element. Update examples, tests and migration documentation.
- 798ca43: Simplify authoring around flat SpatialElementData and shared SpatialTheme. Remove SpatialStageConfig and BrandStageShell stage/catalog props, register page-owned data automatically, project list assets without includeStage, and provide createSpatialTheme plus optional content defaults. See docs/configuration-migration.md and docs/getting-started.md before upgrading.

### Minor Changes

- 798ca43: Update the supported Three.js peer to ^0.186.1. Applications must upgrade their shared
  Three.js installation; TypeScript consumers should use @types/three 0.186.0.

## 0.1.0-beta.2

### Patch Changes

- 2f9957d: Clarify automatic Three.js peer installation and automate coordinated npm releases through GitHub Flow.

## 0.1.0-beta.1

First public beta: spatial content, progressive rendering and prepared navigation.
