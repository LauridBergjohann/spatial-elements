# Feature stories · editorial proposal

All four Features paths are proposed destinations. No route or recording ships with this plan. Use the [inventory](feature-inventory.md) for reproduction limits and the [audit](documentation-audit.md) for missing developer guidance. Suggested navigation order is Features · Showcase · Getting Started · Documentation · About. A feature page should show the result, offer the real example and link to the shortest way to recreate it.

## /features/

Lead with the desk. A familiar mouse, a pointer and Back explain the experience without a legend. The strongest alternative is [part-history](feature-inventory.md#part-history). Hovering an installed door on Maxi at 22 reveals 19, then a click rewinds and selects it. That is more unusual and directly tested, but requires a visitor to understand a partially assembled car, a step indicator and the meaning of tint. Keep it as the Detail chapter opener. The desk also demonstrates both directions of navigation in one shot.

Follow with **four** highlights. Change scale first, then switch to an ordinary keyboard interaction, then tell the more demanding assembly story. End on persistent access with a still that works even if no clip plays. This alternates a furnished room, a single tool, a product comparison, a build and ordinary HTML. Each recording needs a fresh visit or the named setup. No deep link encodes a hover, a build step or a particular zoom. For every clip, respect reduced motion with the specified resting image and offer explicit playback. Keep controls and captions outside important geometry.

### room-flight

[room-flight](feature-inventory.md#room-flight) · [model-hints](feature-inventory.md#model-hints) · Hero · **In context**

**From desk to detail and back**\
Find the mouse on a familiar desk. Follow it into its own page and return to the same room.

- **9 seconds.** Open Consumer at the top, 1440 × 900, wide enough to retain the keyboard and speakers. Start after loading with the pointer clear. At 1 s move over the M750 until the edge appears. Click at 2.5 s. Let the summary settle and hold two seconds. Use browser Back, slide the cursor off and hold the original desk for the cut.
- Keep the pointer visible. Match the mouse and tabletop across the flight. Preserve the browser Back affordance or briefly label it “Back”. For the poster use the outlined mouse beside the keyboard. Use hover rather than waiting for the optional automatic scan.
- [Explore the desk](/showcase/consumer/) · [Connect a Hero to a detail view](/docs/advanced/transitions/#hero-and-compact-destinations). Browser pick, Enter and both flight directions checked. Record on a warm, enhanced source with ordinary motion. The existing guide needs the matching checklist. Direct loading the mouse would lose the opening.

### adaptive-minimap

[adaptive-minimap](feature-inventory.md#adaptive-minimap) · [focus-zoom](feature-inventory.md#focus-zoom) · **Orientation**

**Zoom in. Keep your bearings.**\
Inspect the ratchet head while a small view of the whole tool shows where you are.

- **7 seconds.** Open Zyklop Speed at 1440 × 1000 in the initial model view. Point inside the tool, Ctrl-wheel in until the panels clear. Hold with the viewport ring visible. Click the map and wait for the rail and summary to settle before the loop.
- Show a cursor and a small synchronized crop of the top-left map. No separate animation of the ring. For the poster use close-up with the complete ratchet and ring in the corner. Keep docking and corner panning for the chapter.
- [Inspect the ratchet](/showcase/workbench/zyklop-speed/) · [See the zoom layout](/docs/reference/detail-layout/#zoom-and-fullscreen). Desktop zoom, map travel and return sampled. The separate wide inspection double-click case is unresolved. Use the stated desktop wheel path.

### comparison-rail

[comparison-rail](feature-inventory.md#comparison-rail) · [native-navigation](feature-inventory.md#native-navigation) · **Keyboard navigation**

**Compare without leaving the page**\
Move to the next product and its specifications follow.

- **6 seconds.** Scroll to Sample Solutions on Industrial, fresh state, Open Shelving Unit selected. Put keyboard focus on the second dot. Press Right, hold the workstation and its three links for two seconds, press Left and hold for the loop. Capture a single rail and its summary.
- Hide the pointer. Retain the focus indicator and briefly show the arrow key. For the poster use workstation selected, a neighbour, the dots and the summary. Right on the dot and the changed text were observed. Focus on the product anchor is the wrong setup.
- [Compare the sample solutions](/showcase/industrial/) · [Choose the starting item](/docs/sections/carousel/#selection). Landing requires scrolling. Leave the external Visit action untouched.

### build-return

[build-return](feature-inventory.md#build-return) · [guided-build](feature-inventory.md#guided-build) · **Assembly**

**Pick up where you left off**\
Scroll from a half-built car to the complete model. Return to the same step without moving the slider.

- **8 seconds.** Enter Assembly instructions on Police Car Maxi and set the slider to 22 before capture. At 1916 × 908 hold the number, scroll toward the parts list until the model is complete, pause, scroll back and hold 22. Use the same wheel direction throughout each leg. End at the original camera pose.
- Keep the whole silhouette and slider readable. A small “Step 22” caption at both ends is enough. For the poster use half-built body beside its parts tray with 22 visible. No cursor needed. Both directions and the recovered pose were measured. A direct load starts with the completed product.
- [Try the Maxi instructions](/showcase/playground/brick-police-maxi/) · [Connect a build sequence](/docs/detail-pages/spatial-sections/#assembly). The guide needs a clearer distinction between the last numbered instruction and overview.

### accessible-baseline

[accessible-baseline](feature-inventory.md#accessible-baseline) · **Progressive enhancement**

**The instructions stay within reach**\
Even without a live model, visitors can read the product information and open the assembly PDF.

- **Paired stills, no loop.** Open the workstation in equivalent fresh profiles with WebGPU enabled and JS disabled. Frame the same instruction heading and PDF link, with a matching overview crop above each. Keep the actual fallback notice. A still makes the surviving words readable at the visitor's pace and avoids suggesting a live mode switch.
- Label both conditions, no cursor. Use the no-JS instruction view alone for narrow screens. No hover, working slider or animated Hero claim in fallback. The PDF link was present. Check the actual download again before recording.
- [Find the workstation guide](/showcase/industrial/item-workstation/) · [Supply a readable fallback](/docs/detail-pages/accessibility/#posters). A normal link cannot turn JavaScript off. Explain this under the comparison.

## /features/foundations/

1. [Native links](feature-inventory.md#native-navigation) and [input ownership](feature-inventory.md#input-ownership). Show the Profile link opening another tab, then a phone gesture diagram. Keep [shared-stage](feature-inventory.md#shared-stage) in the implementation links.
2. [Adaptive layout](feature-inventory.md#adaptive-layout) and [accessible baseline](feature-inventory.md#accessible-baseline). Pair phone and ultrawide crops, then the three capability states. Reuse the fallback still.
3. [Surfaces](feature-inventory.md#material-surfaces) and [outlines](feature-inventory.md#part-outlines). Show the same edge crossing a panel and a partly hidden drawer. Hold light and dark states individually. Avoid an unsupported optics claim.
4. [Orientation](feature-inventory.md#device-motion). Use an actual tilt recording only after hardware review. Keep [SpaceMouse](feature-inventory.md#space-mouse) in setup guidance until demonstrated.

## /features/content-pages/

1. [Room Hero](feature-inventory.md#room-hero), [hints](feature-inventory.md#model-hints) and [compact return](feature-inventory.md#compact-hero). Industrial orbit and collapse as separate short clips.
2. [Scene cards](feature-inventory.md#scene-cards) alongside [product cards](feature-inventory.md#product-grid). Show a whole room and a single tool at the same card size.
3. [Comparison](feature-inventory.md#comparison-rail) and [room flight](feature-inventory.md#room-flight). Pair summary selection with a source diagram showing which routes have a room. Reuse overview footage.

## /features/detail-pages/

1. [Part history](feature-inventory.md#part-history) and [linked inventory](feature-inventory.md#linked-inventory). Open with the tested door pick at 22, hold the step-19 tooltip, click, pause on the marked instance, restore 22 off camera. Next show a filtered tool list and one Wurm connector still.
2. [Guided features](feature-inventory.md#guided-features) and [media switching](feature-inventory.md#media-switch). Trace the ratchet's release to its callout and compare a workstation drawing with the model.
3. [Zoom](feature-inventory.md#focus-zoom) and [minimap](feature-inventory.md#adaptive-minimap). Show rail, dock and zoom as a labelled strip. Reserve the moving crop for corner alignment.
4. [Instructions](feature-inventory.md#guided-build), [return](feature-inventory.md#build-return) and [task fullscreen](feature-inventory.md#section-fullscreen). Reuse the wipe. Pair a portrait task with a wide tool inspection.

## First prototype for step 2

Prototype the desk Hero and one compact media/text row using the minimap example. Existing Page Sections sections, content grids, blocks, headings and links can organize these pages. An authored recording is distinct from a live Spatial Hero. Test focal cropping at narrow widths, legibility of a corner inset, poster reservation, muted inline playback, a pause control, captions, viewport-based stop and reduced-motion opt-in. Measure transfer before enabling a second moving example. The comparison still needs no playback UI. Decide whether recurring media controls need a shared component only after this test. No prototype, assets or public changes are part of this proposal.
