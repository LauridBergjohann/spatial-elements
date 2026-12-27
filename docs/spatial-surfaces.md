# Spatial Surfaces

Use the [hero guide](../apps/website/src/routes/docs/sections/hero/+page.svelte)
and the [consumer desk](../apps/website/src/lib/showcase/DeskDisplay.svelte)
as working examples.

## Rendering

A surface belongs to a mounted hero. Svelte owns the DOM and its event
handlers. The stage updates the CSS matrix when it projects model anchors,
using the same view, projection and CSS viewport as the WebGPU submission.
A plane maps logical pixels into the target's local coordinates. Its world
transform includes placement, import pose and glTF parents. Preserve the
homogeneous W through the viewport transform so the browser projects
pointer hits and text with the same perspective. The wrapper inherits the
hero crop, scroll blur and compact state.

Three's CSS3DRenderer would require a separate scene of DOM objects and
management of their parents during Svelte navigation. It would still lack
the WebGPU depth buffer. Drawing HTML on a mesh would support depth tests
but require texture updates and a separate interaction and focus system.
The current approach reuses the display geometry for placement and keeps
each DOM subtree intact. It adds no renderer, texture, animation loop or
per-frame measurement of the controls.

## Geometry and visibility

Use a distinct XY display primitive with +Z facing the viewer. Keep it
available at every geometry level. For a gently curved horizontal profile
the two vertical edges of each region sample the vertex depths once.
A single chord across the 802 mm home-office panel would miss its centre
by about 47 mm. Two independent 41.8% windows reduce the maximum chord
error to about 8 mm. Splitting one link across texture strips would duplicate
focus targets. A mask alone cannot correct the plane's perspective.

The frame, light and camera are clear of the inset windows. Check the plant
at both yaw limits. Place surfaces away from foreground geometry and avoid
overlapping surfaces. DOM paint order determines overlap, with no arbitrary
per-pixel depth test. A hidden parent, missing target, rear view or invalid
projection disables the surface. The poster and scene cards stay static.
A hero journey carries inert DOM copies with the crop of each cached room.
Shared models that move independently need a dedicated attachment during
flight. The frozen copies fade near the endpoints.

## Local integration

With sibling checkouts and Node 24, install with `npm ci` in each repository
on first use. Run `npm run dev` at the Spatial Elements root. After both
package builds finish, run `npm run spatial:local` and `npm run dev -- --host
127.0.0.1 --port 5173 --strictPort` in bergjohann-com. Edit a Svelte component
in the package and watch the desk update. Stop the consumer before running
`npm run spatial:published` to restore the saved npm packages. Run
`npm run dev -w @spatial-elements/website` in a third terminal to view
the showcase on port 5174 without restarting the library watchers.

## Display portals

The [hero guide](../apps/website/src/routes/docs/sections/hero/+page.svelte)
includes a two-route example. Within the same persistent stage, use the same
`SpatialBackdrop` ID, SVG, logical resolution and focal point on both pages.
Use `surface` with a mesh selector at the source. On the destination use the
hero’s `backdrop` snippet, which can display the illustration without a GPU.
An anchor with `data-portal-trigger` names the backdrop. A single child with
`data-portal-item` names the corresponding non-interactive visual on both pages.
Use the same intrinsic dimensions and typography at both ends.

The navigation bridge waits for Kit's route data before taking control.
Four zero-size DOM probes measure the item with all ancestor transforms.
A fixed, inert copy follows a four-corner homography. The original anchor
keeps native routing, focus semantics and modifier keys. At the display,
each strip projects a reference to the same SVG group onto its own chord.
The first, middle and last strip supply the panel axes and centre in world
space. The live camera dollies from its last submitted pose. The last part
of the dolly interpolates the chords into a common plane with square pixels.
The stage keeps the backing buffer stable and varies the CSS projection.

At 0.67 the submitted strips must cover the viewport including a safety
margin. The full SVG holds that exact crop during the route commit.
The destination then shrinks to its measured height, introduces depth and
reveals the content. The return reverses the order, waiting for the desk
to render under the held image. Moving to a different route clears the
return context. Missing targets, reduced motion, narrow or portrait layouts,
resizing, Escape and an eight-second animation guard leave Kit in charge.
Keep controls out of the backdrop and retain links outside the GPU hero.
The current profile assumes a horizontal curve, a front-facing XY display
and no arbitrary foreground occluder. Leave artwork beyond all four edges.

### Comparing identical frames

For a local test in the browser, set the following on the home page before
activating the marked link. The manual clock has a 90-second safety limit.

```js
const root = document.documentElement
root.dataset.portalTest = ''
root.dataset.portalStep = '0.37'
```

Set `root.dataset.portalStep = '0.67'` and wait for the element marked
`data-portal-flight` to report `data-side="room"` and `data-progress="0.67000"`.
Capture the image. Set `root.dataset.portalSwap = ''` and wait for
`data-side="hero"` at the same progress before capturing again. Set
`root.dataset.portalStep = '1'` to finish. Delete `root.dataset.portalSwap`
before Back, repeat in reverse and finish at zero. Delete both
`root.dataset.portalStep` and `root.dataset.portalTest` to restore normal timing.
