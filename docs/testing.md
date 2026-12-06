# Testing

`detail-scroll-zoom.app.ts` checks gradual close-up release and reverse scrolling in an ordinary hero, a hero before features, the final feature and an assembly. It also checks camera and projected-model stability after light zoom/pan through trailing content. Assembly control tests check intermediate GPU/DOM alignment, perspective growth, blur, opacity, hidden input inertness and restoration after zoom.

`showcase-assembly.app.ts` covers responsive controls, initial final-step selection, persistent assembly presentation, native/history links, fallback and scroll/zoom image transitions at 1440px and 3XL. GPU checks assert unchanged material opacity, reversible transition progress, shared minimap state and no extra endpoint captures at rest. Intermediate and endpoint screenshots are retained for projection, transparent-edge and surface review. Unit tests cover temporary endpoint visibility, renderer-state restoration on failures, target reuse and disposal.

`showcase-split-sections.app.ts` covers fallback content, all six Wera views, both content sides, XS through 3XL and the 480px-high flow fallback. With `SPATIAL_GPU=1` it additionally checks Ctrl+wheel over content without keydown, manual pose retention/resumption, fullscreen document scrolling, scroll boundaries, direct section entry, minimap reference stability and Chromium's touch dispatch pipeline. It also checks late long content, anchor navigation after manual input, native panel drags/context menus, right-button background panning and forwarding from nested scroll containers. The camera diagnostics are available only with the existing `?stage-test=1` gate. The original stage has two canvas surfaces; the test compares its count before/after sections and requires zero canvases inside a split section.

Unit regressions cover wheel modifier routing/delta modes, stable reading intervals, reverse scroll, fast skips, frame-independent manual origins, a separate UI reveal distance, persistent relative zoom and the touch sequence 1 → 2 → 3 → 2 → 1 → 0 including cancellation. Legacy geometry/inertia wheel heuristics remain confined to standalone viewer paths; their previous detail expectations have been replaced by the explicit modifier contract.

Chromium/CDP touch dispatch and synthetic SpaceMouse matrix updates do not replace device testing. Before device acceptance, check physical mouse and trackpad pinch, iOS Safari and Android Chrome (especially a second finger added after native HTML scrolling has started), native fullscreen/Escape, touchcancel/pointercancel, and a real SpaceMouse with its local driver. No SpaceMouse hardware or physical multitouch certification is implied by these automated suites.

- npm run check:ci checks exact Playwright dependency/container alignment.
- npm run check:release checks the reviewed package versions, lockfile and consumed changesets.
- npm run check runs the shared layout check, package builds and Svelte/TypeScript checks for all apps.
- npm test covers the core, SSR, geometry and transition contracts.
- npm run check:docs verifies generated type tables, compiles Svelte documentation snippets and checks built internal links and anchors when output exists.
- npm run build:apps builds demo, tests and website.
- npm run test:apps checks public navigation, themes, live code, no-shop notices, mobile/no-JavaScript content and the minimal consumer demo.
- showcase-docs.app.ts follows the beginner reading order, exercises field/type navigation and search, changes the live CardGrid/Carousel controls and verifies light/dark Hero artwork. SPATIAL_GPU=1 also exercises those collections with WebGPU.
- Set SPATIAL_GPU=1 when running npm run test:apps to additionally require real WebGPU rendering and nested Wera collection/detail history navigation, with Wera and watch screenshots. This opt-in fails if enhancement is unavailable.
- The carousel drag and framing suites also require SPATIAL_GPU=1: they inspect rendered model readiness, layer ordering and transitions. Standard CI reports these tests as skipped; an opted-in GPU run must reach `enhanced` and never silently accepts `fallback`. Run just these suites with `SPATIAL_GPU=1 npm run test:apps -- showcase-carousel-drag.app.ts showcase-carousel-framing.app.ts` (PowerShell: `$env:SPATIAL_GPU='1'; npm run test:apps -- showcase-carousel-drag.app.ts showcase-carousel-framing.app.ts`).
- npm run test:e2e runs the full rendering fixtures against apps/tests on port 4174.
- npm run verify:packages installs tarballs in an independent minimal SvelteKit consumer; npm run verify:published does the same with exact npm versions after release.

CI uses the pinned Playwright Noble container for browser dependencies and Node 24. It runs deterministic native/unsupported-GPU regressions and public website tests. Actual GPU rendering, scene transfers and performance require the dedicated fixture suites on a suitable WebGPU device; a fallback pass is not a GPU pass. Retain traces and screenshots for failures. Test servers never reuse unrelated running servers.
