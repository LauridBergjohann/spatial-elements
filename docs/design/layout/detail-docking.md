# Detail docking and section navigation

This implements the XS–2XL dock contract in [detail-layout.md](detail-layout.md). The fixed 3XL pane is a separate composition: it owns its header and bottom submenu. Its rail fades at the first split transition and reappears above it. A short 3XL viewport uses the normal 2XL fallback defined by the shared resolver.

## One set of geometry rules

`resolveSpatialElementDockLayout()` derives the header, minimap fit square, submenu maximum and section obstruction offset from `resolveDetailLayout()`. It does not select another compact breakpoint or measure an invisible destination header. The only input measured from content is the submenu's intrinsic width. XS/S use the full available width. Larger layouts cap the intrinsic width and scroll horizontally when necessary.

| Layout | Header | Minimap fit | Submenu |
| --- | --- | --- | --- |
| XS/S | 76px | 80px | 44px, full width, square corners |
| M | 80px | 80px | 40px |
| L | 86px | 80px | 44px |
| XL | 86px | 112px | 44px |
| 2XL | 86px | up to 138px, constrained by the outer band | 44px |

The minimap fit square is vertically centered on the header. It may overhang its short surface; the header height remains fixed. The normal model scale is one, with explicitly authored dock-view scales retained. The projected model is centered vertically in the header, with a top-edge constraint when centering would clip it. Pose blending starts before the header appears; positional alignment follows the header reveal so the model stays inside its rail panel until handoff. Source and dock fit-square dimensions interpolate continuously, and resizing retains the live minimap and its render resources. The lower 2XL boundary needs a documented normalization: `T = min(0.07W,138,max(0,L-24-8))`, then `R=L-24-T`. At 1809px this gives a 104.5px thumbnail with an 8px outer inset, preserving the content anchor and the 24px rail-to-stage gap.

The header uses a single-line 18/24px title in XS/S and 24/32px in M+, with an optional 14/20px eyebrow. Visual ellipsis does not remove the complete accessible text. Empty eyebrows leave no blank row. The compact CTA appears after the summary action passes above the dock; the hidden source action then becomes inert. It is restored when scrolling back.

## The submenu keeps its actual DOM

There is one `SpatialElementTabList`. Its first link uses the supplied overview icon with the original accessible label; later links come from the Section registry. The source panel is the Svelte owner for the entire route lifetime.

Before docking, the list is inside its normal spatial panel. At the common boundary, the controller moves that same node into a viewport overlay with a DOM glass surface and hides the source surface. Moving it back restores its original DOM position. The list, links, event handlers and component effects are retained. No second navigation is rendered, and no cloned interactive controls become active.

Where available, `Element.moveBefore()` preserves browser-managed state during the move. The fallback records the focused node and horizontal scroll position and restores both without scrolling the document. This is in-route persistence; it does not claim to solve route-lifetime ownership of arbitrary summary snippets.

The split composition supplies an empty `[data-spatial-detail-pane-submenu]` host. The controller transfers the same list to it and the pane uses CSS intrinsic sizing to centre it within the available width. Only after transfer does `[data-spatial-detail-pane-tabs]` hide the old source anchor. Without JavaScript, the source anchor itself provides the CSS-positioned pane submenu. Returning to a flow layout restores that same list before measuring its document anchor.

The measured source width and canonical dock width must match. The detail page places the native source at `x=8` in M/L and at the normal content-container edge in XL/2XL. Docking occurs when the source top reaches the header bottom. A short radius morph changes only the surface; it does not resize the navigation or shift text. The DOM backdrop extends one pixel across the surface seam without changing endpoint coordinates.

## Scroll and anchor ownership

The document remains the scroll owner. Under enhanced scrolling, only the minimap inside the translated document receives the visual-scroll compensation; the detached header and submenu already use viewport coordinates. Under native scrolling that compensation is zero. Applying it in both modes would move the supposedly fixed minimap downward while the page scrolls.

The shared obstruction is header bottom plus the available submenu height and the layout's reading gap. The controller publishes it as `--spatial-element-section-scroll-offset`; Sections and the existing scrollspy use the same value. XS/S reserve 120px for the 76px header and 44px submenu. The first section starts immediately below the menu. In split composition the flow override is removed and the pane supplies its body-top obstruction. Existing hash links and section identifiers remain native links.

During manual scrolling, a change of section moves the highlight and underline to the active link in 180ms. Reversing direction resumes from the visible position. Reduced motion skips the glide. A deliberate animated anchor jump uses the scroll animation directly. The scrollspy normally selects the section entering the upper quarter of the visible reading region. At the actual document end it selects a visible final section even when that short section cannot reach the activation line. This exception requires a nonzero scroll range; a short page must not initially jump to its final section. The 3XL reading region comes from the resolved pane body, including its lower submenu reservation.

A source frame with zero width or height is not renderable, including inside the culling preload margin. Projection's internal 1px minimum must not resurrect hidden compact-shell satellites. The live submenu retains its full width and square corners on XS/S after reparenting.

The source panel reserves its full height while its list is in the overlay. Content therefore does not shift during the surface change. Font completion, content changes and resize trigger an intrinsic-width update; regular scroll frames use cached geometry. Sections keep their real layout height throughout scrolling; only offscreen backdrop work is culled. Native scroll anchoring is disabled in the enhanced virtual document so it cannot compete with the shared scroll frame. Resize measurements and dock restoration happen in one frame. Sensor evaluation remains active for the minimap even when a photograph is selected. Viewport camera refits rebase the zoom baseline and pending dolly distances without starting a page-reveal gesture.

## Verification

The public `/demo/layout-docking` fixture includes long translated labels, an overflowing submenu, a long title/eyebrow, an action and eight document sections with focusable controls. `tests/detail-docking.e2e.ts` covers SSR without JavaScript, all flow-layout header sizes, native and WebGPU DOM identity/focus, direct hashes and keyboard navigation to a far section. Core tests cover safe-area/scrollbar arithmetic, the 2XL edge normalization and native versus virtual minimap compensation.

The 3XL pane's fixed submenu, pane-header action and split-layout anchor mapping are validated with the dedicated 3XL integration rather than inferred from the flow-layout tests.
