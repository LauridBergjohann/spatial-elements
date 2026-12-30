# Responsive hero guidelines

Choose a composition for the open hero before adjusting a camera. The open layout owns the scroll range, the poster, projected surfaces and both transition endpoints. The compact header is sampled from that range.

## Choose a composition

- Omit `layout` to keep an existing shot unchanged.
- Choose `split` for text beside a subject. Set `contentAlignment` to the side that has room for the copy.
- Choose `stacked` for copy above the artwork. Use `sceneAspectRatio` (width divided by height) for the desired area below the text, and `minSceneHeight` and `maxSceneHeight` in CSS pixels. A custom backdrop can position its children with `--spatial-scene-height`.
- Choose `overlay` for a full-bleed composition with text on top. Check contrast and keep links clear of the main subject.
- In `auto`, the section switches from split to stacked below `stackBelow` (840 CSS pixels). Enable `stackPortrait` for taller viewports that still need stacked artwork.

The stage measures the open copy with its real navigation, breadcrumb padding and wrapping. Set the preferred open `height` for split and overlay. The viewport budget uses the small viewport height, including the header. Reserve bottom controls by default. Only opt out if the artwork already leaves space beside them. Keep the minimum legible even when larger fonts force a longer page.

## Frame the subject

For an authored portrait camera use `subject` in stacked mode. Mark its top and bottom as fractions of the uncropped reference height. Use the same coordinates on the fallback poster. Include the shadow and all active targets. A subject at 0.45–0.95 lets the solver remove clear wall above the model while retaining its footprint. Set `minHeight` on the subject to preserve a known composition at shorter reference heights. For an art-directed CSS crop, set `--spatial-hero-preferred-height` on the hero. An overlaid poster surface can use `--spatial-frame-height` and `--spatial-frame-offset` to follow the same scale and centre as the camera.

Read measurements from the expanded block. Never use its translated heading or a shrinking canvas as a new layout input. Calculate fit in Core and pass it to the same camera responsible for projection and picking. The transition must begin from the submitted frame.

## Review a change

Exercise a short phone, a tall phone, a portrait tablet and a wide viewport. Check both sides of the layout boundary, large text, two languages, orientation changes, keyboard focus, scan controls and the first section below the hero. Compare the poster with the first live frame. Verify links without WebGPU and with reduced motion. For a moving scene follow the [transition guidelines](spatial-surfaces.md#transition-guidelines), including a direct visit and Back.
