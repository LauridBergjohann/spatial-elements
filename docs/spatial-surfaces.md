# Spatial Surfaces

Use the [hero guide](../apps/website/src/routes/docs/sections/hero/+page.svelte)
and the [consumer desk](../apps/website/src/lib/showcase/DeskDisplay.svelte)
as working examples.

## Transition guidelines

Choose one owner for each navigation. The application supplies routes, stable
IDs and artwork. Keep native links and a complete server-rendered destination.
The stage takes care of projection, temporary layers and their disposal.
SvelteKit owns URL history, scrolling and focus.

| Destination | Connection | Timing |
| --- | --- | --- |
| Another hero with shared models | Match the placement IDs in one persistent stage | 900 ms, including the prewarmed start |
| A backdrop containing the same artwork | Match `data-portal-trigger`, backdrop ID and `data-portal-item` | 900 ms |
| An ordinary HTML list or article | Register `htmlTransition` on the link and give one opaque panel the matching `data-spatial-html-target` | 900 ms |
| A photo inside a section | Match the placement, `data-spatial-photo` and section image URL | 620 ms |

By default only the registered surface link opens its panel. Opt in with
`matchLinks: 'exact'` to include navigation links and history visits to the
same URL. Use `'pathname'` when queries select filters within one overview.
Pass the original URL through SvelteKit, including repeated parameters. Require
one visible source in the active stage. Leave fragments to anchor navigation.

A print may already be visible during smooth scrolling. Settle the anchor
immediately before measuring, using its scroll margin, and track its bounds
during flight. Check the last frame against the visible image after cleanup
on both narrow and wide layouts. Include a late layout shift in the test.

For touch layouts, choose `highlight.buttonPosition` to leave the nearest
link clear even at maximum tilt. Use camera `sensorParallax` when the tilt
range needs to differ from pointer `parallax`. Check the poster at the same
crop with WebGPU off, then check tilt and reduced motion in the enhanced scene.

For a list, pass the whole window as the preview. Keep its images, background
and text together. Give both panels opaque backgrounds. At 32% of the forward
timeline the window leaves the projected surface at its current four corners.
Between 57% and 86% (513 to 774 ms), fade the preview over the fully opaque
destination with smoothstep. Fading both layers exposes the page background.
A framed print has a different purpose. Keep that photograph at full opacity
while the surrounding page changes.

On the return to a scene, call `returnToSpatial` once from the shared layout's
`onNavigate`. Pass the outgoing layers in paint order and the matching panel
or candidate images. Let the helper choose the most visible image. If it claims
the navigation, skip the generic page transition. Test Back and a normal home
link. An absent target, missing WebGPU or reduced motion must leave a usable
page. Keep temporary copies inert, release every listener and restore inline
styles on completion, interruption, route failure and timeout.

### Navigation and asset handoff

The site chooses connected paths, native links, artwork and fallback page fades.
Use `createHeroResolver` for routes that expose a scene through Kit data.
Check eligibility synchronously. An asynchronous resolver reserves the navigation
while it is pending. Share speculative route loads via `preloadSpatialRoute`.
Never persist that data in a second cache. Keep an outgoing page's last complete
props with `retainSpatialPage` only if Kit supplies parent-only updates on exit.

In the shared layout's `onNavigate`, check `spatialNavigationKind(navigation)`
before starting any generic effect. It reports a reservation tied to that Kit
navigation, including when a later readiness check skips the animation. Invoke
`returnToSpatial` only for navigation to the matching room. For declarative
discovery, mark outgoing siblings with `data-spatial-return-layer` in paint
order. Use one opaque panel or visible image matches inside these layers.

Use a placement's `transition: { type: 'shared-image', target, mediaId }`
when renditions differ. The target is a section ID without #, also used in the
link fragment. Apply `data-spatial-media-id` to the destination image or wrapper.
Use the same placement and surface ID. A marked child can narrow the projected
area. Keep one visible match in each direction and the same aspect ratio.
Never guess from filenames. Without a mapping, keep matching the literal URL.

Use `SpatialBackdrop.prepare` for asynchronous artwork. Observe the supplied
signal when committing a result. Theme changes abort the previous task. Failed
or slow loads must leave usable fallback artwork. Listen on the actual node
via `onSpatialPortal` and dispose subscriptions on unmount. Snapshot renderers
must stop on the transfer signal even when a navigation is interrupted.

### Changing motion

1. Edit [transitionTiming.ts](../packages/core/src/catalog/transitionTiming.ts)
   for the shared travel curve `heroMotion` (cubic-bezier(0.5, 0, 0.5, 1)) and
   nominal travel times. [portalGeometry.ts](../packages/core/src/stage/portalGeometry.ts)
   exposes those durations and caps portal clock steps at 45 ms. Slow frames
   can extend wall time. Route preparation and the failure timeout are separate.
2. Use the same normalized time for the camera, DOM, shadow and reveal layers.
   Call `flightTiming` once per frame. Its `travel` increases in either direction.
   Its `time` runs backwards on return and `motion` is the eased camera position.
   Keep every authored interval in `spatialMotion` in Core. Use `motionInterval`
   for linear fades and `smoothFade` for the opaque panel overlap. Sample the
   portal's copy, reveal, bezel and foreground by position. Sample the panel
   and print by forward time. Only the two document rows follow travel order.
   The environment uses the hero-to-detail position for lighting and support.
   A hidden tray fades between 8% and 86% on this path. Scrolling a snapshot
   back to the first row is a separate preparation step capped at 360 ms.
   Reserve local CSS for decoration. Avoid a second clock or a second easing
   function on a moving layer. Catalog reveals and hover feedback are separate
   interactions and retain their own timings.
3. Check `portalGeometry.spec.ts`, `HeroJourney.spec.ts`, `tests/html-transition.e2e.ts`
   and `tests/apps/spatial-surfaces.app.ts`. Compare the first frame, lift,
   both sides of the blend, midpoint and final swap in both directions. Check
   a cold load, portrait and landscape, keyboard, touch, scroll, resize,
   rapid Back/Forward, reduced motion and a poster without WebGPU.
4. Update this table, the [hero guide](../apps/website/src/routes/docs/sections/hero/+page.svelte)
   and affected recordings together. Document any deliberate timing difference
   and the interaction it serves in the release review.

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

## Matching parts inside an HTML panel

Use the [responsive hero guidelines](responsive-heroes.md) to settle the open layout first. Place a unique `data-spatial-transition-key` on each corresponding pair of image boxes or plain text blocks within the preview and destination. Use stable IDs and roles, for example `pier-title`. Avoid translated text, list indices, nested marked boxes and dataset-wide selectors. A video can receive its own poster. Use an ordinary anchor for each route. If a row links to a detail page, register its own target and return the containing window from `preview`. Mark the outgoing page as a return layer and call `returnToSpatial` in the shared layout.

Keep both opaque panels. Project each matched rectangle inside the same clipping window, sample faces from the panel clock and hand off to the real document at the measured position. The panel crossfade continues for unmatched content. Duplicate or missing keys leave the normal fade intact. Test filtered and reordered lists, a partially visible last row, new line breaks and a one-column destination. Check keyboard, touch, Back and direct entry. Interruption must restore the live content and remove temporary faces.

## Display portals

The hero's `backdrop` snippet also accepts `SpatialSurface` siblings with
`projection="backdrop"`. A positioned parent sets each window's width
and perspective. Its resolution sets the aspect ratio. Size the content
in container units and enable `interactive` for native links. This mode
works without WebGPU. Mesh, world pose and projected size limits apply
only in the default `world` mode. Wrap a window in a single child with
its own border radius. The stage outlines that child on hover and keyboard
focus without enlarging it, compensating for display scale in world mode. Both artwork and
windows can translate with the scene's unitless `--backdrop-x` and
`--backdrop-y` values (−1 to 1, zero for reduced motion).

To place a group of live windows in a shared perspective, pass
`camera={(w,h) => ({ target: [w/2, h/2], distance: w, orbit: [5, 2.5] })}`
to the destination backdrop. Place the centre of each absolute sibling with `left` and
`top`. Begin its fallback transform with `translate(-50%, -50%)`. Set `data-spatial-plane="0.25 -14 -4 2"`
to lift its centre a quarter of the way from target to camera, then rotate
it by fixed Y, X and Z angles in degrees. Depth must be less than 1. Negative depths put a window behind the pivot.
Use CSS for stacking. With `compose`, put named SVG groups that should
occlude the windows in the destination's `foreground` snippet. It fades in during
the second half of the approach, above the windows at `--spatial-foreground-z`
(default 10). Omit those groups from the display artwork. Use the same
layout for server rendering. The stage takes over the transform on mount.

For a child renderer, add `data-spatial-eye` to that sibling and listen
for `spatialplaneview` on it. The event provides `detail.eye` and
`detail.neutral` as XYZ triples in panel widths, relative to its centre
with Y up and Z towards the viewer. Use the neutral value for layout only.
For an off-axis view, project from eye through the panel at Z = 0. For
example the left frustum edge is (left − eye.x) × near / eye.z. The CSS
transform then maps the panel into the same view as all other windows.
The stage reuses the same pose for reverse transitions.
When the title is unpinned, monitor surfaces stay with the model but their links become
inert when the supporting copy has faded.

The [hero guide](../apps/website/src/routes/docs/sections/hero/+page.svelte)
includes a two-route example. Within the same persistent stage, use the same
`SpatialBackdrop` ID, SVG, logical resolution and focal point on both pages.
Use `surface` with a mesh selector at the source. On the destination use the
hero’s `backdrop` snippet, which can display the illustration without a GPU.
An anchor with `data-portal-trigger` names the backdrop. A single child with
`data-portal-item` names the corresponding non-interactive visual on both pages.
Use the same intrinsic dimensions and typography at both ends.

The stage matches the monitor link by origin and path. A menu link or
browser Forward to that path uses the same window. The stage captures
the original view once, lets Kit mount the destination and measures the
four corners before moving the lens. Add `data-portal-exit="right"` to
a neighbouring surface's content to slide it aside and fade it out in
the first 240 ms of the shot. Back reverses that movement.
If the poster is still visible on the first click, it supplies the room
while the window travels to the measured destination.

The shot targets 900 ms in portrait and landscape. Slow frames can
extend the trip so the camera and fades finish together. Before measuring the
return position, it commits the projected windows and removes the poster crop.
The camera interpolates
inverse depth, the curved strips flatten into the measured hero and the
bezel follows the same edges. The CSS aspect changes independently of
the GPU buffer size. The inert item follows its four projected corners on
the compositor.
Mark destination siblings with `data-portal-reveal` to fade them in with
the intro. Set `data-portal-reveal="0.7 0.9"` to fade between 70% and 90%
of the measured path on the same timeline as the moving window. Give each
sibling its own interval to stagger them. The time runs backwards on return.
For a custom curve, keep the attribute empty and use `--portal-time`
in a CSS expression for `--portal-reveal`.
To prepare async artwork, set `data-portal-ready="false"` on the destination
node until the first frame is available. The stage allows up to 1.8 s for
optional assets before using the fallback. A sibling with `data-portal-motion`
receives `--portal-time` without an automatic fade. The enclosing `.scene`
emits `spatialportalframe` with the forward fraction as `detail` and
`spatialbackdropmove` with the damped pointer or tilt coordinates `{x,y}`.
Use `data-portal-snapshot` on a canvas with a retained frame to copy its
pixels for the return. A renderer that needs a distinct departure path can listen
for `spatialportaltransfer` on that canvas. Replace `event.detail.target` with
the live canvas, subscribe to `spatialportalreturn` on its new `.scene` and
dispose the renderer when `event.detail.signal` aborts. The return event
reports elapsed time from 0 to 1, even though reveal intervals run backwards.

The hero measures pointer positions locally and eases back to centre at its
edge. Keep an illustration and its surrounding panel inside the same linked
surface for shared hover, focus and parallax. A timed reveal can target a
nested panel independently. The outgoing page keeps its visible rows until
the second half of the shot, then fades into the incoming rows near arrival.
For a layered panorama on a curved display, the destination background takes over between 69% and 85% of eased travel. It follows the outer projected corners. Keep the continuous room projection underneath until the destination sheet is opaque, and leave the foreground in destination coordinates. Use the same interval on return. Check intermediate pixels as well as geometry, especially on cold mobile visits.

The last display projection coincides with the independent hero artwork.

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
visuals. Reduced motion, missing endpoints and a scrolled or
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

Set `portalStep` to elapsed milliseconds divided by the nominal duration
in either direction. HTML and photo flights report `data-elapsed` on
`[data-spatial-html-flight]`.
Read `data-elapsed` and `data-progress` on `[data-portal-flight]`. At step
one compare the projected landmarks with the final page after setting
`root.dataset.portalSwap = ''`. Delete that key and reset the step to zero
before Back. Delete all three keys to restore real time. The manual
clock has a 90-second safety limit.

## Keep the display continuous

- Use the live display for content. Bake only the matching empty wallpaper into the model, for each theme. Do not maintain a second list of articles or a snapshot of user data.
- In shared-object flights, sample the same origin, crop, drift and noise texture in HeroDissolve.background and HeroDissolve.coverage. The latter follows the boundary in the frozen surface's coordinates. The narrow luminous edge belongs to the room, so the incoming text stays behind it. Check both directions and different room heights after any shader change.
- A panel zoom uses one continuous projection during camera movement. Never crossfade individual strips against a differently cropped projection. On return restore the live window at spatialMotion.panel.lift and keep the travelling shell on its moving corners until spatialMotion.panel.dock. Test media, text and shadows on both sides of that overlap.
- Check captions at intermediate widths. If a thumbnail moves above its text, keep each source row aligned with one image so the caption can move around its lower edge.
- Put the travelling shadow on the portal item itself. Decorative wrappers remain at the dock and must not cast a second shadow.
- Use SpatialCompositionHero with named local renderers. Keep layer IDs, boxes, order, pose and motion as data. Use the same start fraction for related tracks. Enter paths end at rest, exit paths start at rest. The four control points use plane-relative percentages for X and Y and CSS pixels for Z. The standalone compositionPath helper preserves the caller's units and returns the unnormalised tangent.
- Sample compositionProgress from spatialportalframe or spatialportalreturn. Travel always advances from 0 to 1. Reverse an enter track once or define an explicit exit in return order. Do not start a parallel timer. A reduced-motion or direct visit must work at rest. Check cancellation, Back, portrait sizing and first paint before changing these timings.
- For conditional layouts, use retainsStage to give regular page scroll, fragment targets and history restoration to SvelteKit. Keep the title selectable only until it acts as the return control.
