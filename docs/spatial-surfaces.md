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
projection disables the surface. Scene cards stay static. A surface with
`poster` uses its authored CSS placement before WebGPU is ready, including
on the server. Match the crop of the poster and use native links. The same
element receives the live transform. Without this option, world surfaces
stay hidden until their first valid projection. Backdrop surfaces use
their parent layout directly. A hero with `highlight` includes visible,
interactive surfaces in its left-to-right scan. A soft diagonal band follows
the same timing and falloff on the surface border and on the model silhouette.
Reduced motion keeps a static contour for manual replay.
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

The hero's `backdrop` snippet also accepts `SpatialSurface` siblings with
`projection="backdrop"`. A positioned parent sets each window's width
and perspective. Its resolution sets the aspect ratio. Size the content
in container units and enable `interactive` for native links. This mode
works without WebGPU. Mesh, world pose and projected size limits apply
only in the default `world` mode. Wrap a window in a single child with
its own border radius. The stage outlines that child on hover and keyboard
focus, compensating for display scale in world mode. Both artwork and
windows can translate with the scene's unitless `--backdrop-x` and
`--backdrop-y` values (−1 to 1, zero for reduced motion).

The [hero guide](../apps/website/src/routes/docs/sections/hero/+page.svelte)
includes a two-route example. Within the same persistent stage, use the same
`SpatialBackdrop` ID, SVG, logical resolution and focal point on both pages.
Use `surface` with a mesh selector at the source. On the destination use the
hero’s `backdrop` snippet, which can display the illustration without a GPU.
An anchor with `data-portal-trigger` names the backdrop. A single child with
`data-portal-item` names the corresponding non-interactive visual on both pages.
Use the same intrinsic dimensions and typography at both ends.

The stage matches the monitor link by origin and path. A menu link or
browser Forward to that path uses the same window. The browser starts a
zoom while Kit navigates. Add `data-portal-exit="right"` to the content
inside a neighbouring surface to slide it aside and fade it out in 240 ms.
Back reverses that movement. The stage measures the four corners without
the launch zoom and transfers the current magnification to the live lens.
If the poster is still visible on the first click, it supplies the room
while the window travels to the measured destination.

The shot targets 900 ms. The launch accounts for up to 180 ms of that
time. A slow mount or a long frame extends the trip so the camera and
the fades can finish together. Before measuring the
return position, it commits the projected windows and removes the poster crop.
The camera interpolates
inverse depth, the curved strips flatten into the measured hero and the
bezel follows the same edges. The CSS aspect changes independently of
the GPU buffer size. The inert item follows its four projected corners on
the compositor. The launch zoom affects its starting pose only, so the
window grows steadily even if the new route takes several frames to mount.
Mark destination siblings with `data-portal-reveal` to fade them in with
the intro. Set `data-portal-reveal="0.7 0.9"` to fade between 70% and 90%
of the measured path on the same timeline as the moving window. Give each
sibling its own interval to stagger them. The time runs backwards on return.
For a custom curve, keep the attribute empty and use `--portal-time`
in a CSS expression for `--portal-reveal`.
Only the live destination receives input. The last display
projection coincides with the independent hero artwork.

Set `displayResolution` when the panel and artwork have different logical
sizes. An optional `compose(width, height, progress)` returns uniform
poses `{x, y, scale}` keyed by SVG `data-backdrop-plane` names. Use the same
function on both pages. Progress is zero on the display and one on the
detail page. Keep positions proportional to the frame, including any
overscan for parallax. Use a single group for layers that move together.

Back or a link to the original page can reuse one parked desk for up to
a minute. For a detail page with its own return link, pass the desk as
`returnScene` to the detail backdrop. Its same-origin `href` identifies the
return route. The stage keeps that scene available while the backdrop is
mounted and can prepare it on direct visits, even after a reload. Navigation, input,
focus changes, resize, a theme change or leaving the tab release the
visuals. Portrait, reduced motion, missing endpoints and a scrolled or
changed layout bypass the effect. Keep a regular link outside the hero.
The current profile assumes a front-facing horizontal curve and an
unobstructed panel with all its strips visible.

### Comparing identical frames

Before activating the link, set the following in a local browser.

```js
const root = document.documentElement
root.dataset.portalTest = ''
root.dataset.portalStep = '0'
```

Set `portalStep` to elapsed milliseconds divided by 900 in either direction.
Read `data-elapsed` and `data-progress` on `[data-portal-flight]`. At step
one compare the projected landmarks with the final page after setting
`root.dataset.portalSwap = ''`. Delete that key and reset the step to zero
before Back. Delete all three keys to restore real time. The manual
clock has a 90-second safety limit.
