---
"@spatial-elements/core": patch
"@spatial-elements/sveltekit": patch
---

Synchronize detail model poses, framing and submenu indicators with the document's visual scroll position. Remove their extra temporal lag, keep movement flowing through section poses, and take a direct path when fast scrolling skips intermediate sections. Preserve release continuation only for unfinished assembly transitions.

Restore native touch scrolling and release momentum on the empty 3D stage while retaining model rotation and pan inertia. Show a pointer cursor, without the 3D-arrow hint, over selectable inspection parts.

Reduce assembly transition stalls by reusing outline geometry for visibility updates, caching full/scroll-quality transition targets, warming their pipelines offscreen, and reusing endpoint visibility buffers.
