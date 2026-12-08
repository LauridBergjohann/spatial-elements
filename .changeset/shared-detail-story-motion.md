---
'@spatial-elements/core': patch
'@spatial-elements/sveltekit': patch
---

Unify detail camera poses, framing, assembly transitions, section emphasis and controls on one interruptible story playhead. Smooth coarse scroll input, settle unfinished transitions in the travel direction without moving the document, preserve manual handoffs, and add touch rotation/pan inertia with reduced-motion support.

Gate transitions and completion on visible reading content, retain spring velocity through the scroll tail, and anchor assembly controls inside their document section. Cache their document coordinates so scrolling does not trigger a full panel remeasurement every frame.
