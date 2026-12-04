---
"@spatial-elements/core": minor
"@spatial-elements/sveltekit": minor
---

Add detail-only SpatialSplitSection with shared scroll-position camera views, arbitrary Svelte content and responsive flow/3XL composition. Manual input persists until actual document scrolling resumes from the visible pose. Authored close-ups preserve content; additional manual zoom uses a relative reference for UI and minimap focus.

Detail pages now consistently scroll with ordinary wheel input and zoom only with Ctrl+wheel, including HTML panels, trackpad pinch and fullscreen. Mouse drags include empty model background; multi-touch uses stable contact membership and rebaselines on contact changes. SpaceMouse navigation no longer scrolls detail pages back to the hero.

Split poses use cubic easing between section centres, persist through ordinary content and animate directly to linked features. A manually adjusted hero view stays in place until the first split section enters the reading region, then approaches that pose directly. Detail navigation lists h2 sections; nested feature headings and summary links remain addressable. Zoom clears the sticky header, submenu and split content, and restores a consistently sized minimap with a visible viewport ring. Detail geometry keeps the cursor hint without a hover outline.

Split content uses the standard section background in 3XL. Normal section runs close with rounded corners around split sections when inset from the viewport.

Restore ordinary-wheel zoom sensitivity behind Ctrl and couple SpaceMouse dolly to the same section-relative UI zoom as mouse input.

Show the Ctrl key alongside the mouse-wheel gesture in the detail interaction help.

Unify detail hero scrolling with bounded upward parallax and a subtle camera orbit, blending into the first split pose while preserving manual navigation and reduced-motion preferences.

Add optional model-anchored split-section callouts, scroll-faded accent outlines and a left-edge highlight in 3XL. Join 3XL section spacing into the standard document surface. Keep fallback header posters above the header and remember explicit help dismissal for the tab session.

Limit callouts to the active section, paint leader lines behind document surfaces, and make hero parallax visibly stronger while retaining the bounded, reversible handoff to authored split poses.

Align callout ownership with the dominant camera pose and extend the shared line/highlight envelope with longer fades and a fully visible centre. Keep short 3XL features visible, including the screwdriver view, and soften fading at panel and viewport boundaries.

Reserve a responsive overview phase in 3XL so detail pages initially show the complete product. Size the combined summary and introduction to at least 80% of the reading region and hold the hero for the first 10% of scroll travel before approaching the first feature at its centre. Preserve direct feature navigation and natural sizing for longer introductions.
