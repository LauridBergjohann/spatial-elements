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

## Future portal navigation

Keep the native anchor as the fallback. On an eligible same-tab navigation,
measure the selected window from its stable ID and `getWorldMatrix()`.
Transform its four logical corners to world space, animate the region to
the full display, then fit the camera to those corners. Hand over to the
existing journey clock with one focus owner. Bypass the move for reduced
motion and restore the original pose and focus on cancellation or Back.
