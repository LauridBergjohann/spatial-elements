---
"@spatial-elements/core": minor
"@spatial-elements/sveltekit": minor
---

Add detail-only SpatialFeatureSection with shared scroll-position camera views, arbitrary Svelte content and responsive flow/3XL composition. Manual input persists until actual document scrolling resumes from the visible pose. Authored close-ups preserve content; additional manual zoom uses a relative reference for UI and minimap focus.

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
