<script lang="ts">
	import WebsitePage from '#lib/WebsitePage.svelte';
	import { HeadingSection, Section } from '@page-sections/svelte';
</script>

<WebsitePage page={{ title: 'Spatial Hero' }} showContentMenu>
	<HeadingSection
		section={{
			id: 'page-heading',
			title: 'Spatial Hero',
			headingLevel: 1,
			introduction: 'A shared spatial scene that becomes a persistent page title.'
		}}
	/>
	<Section section={{ id: 'composition', title: 'Composition', headline: 'One scene, one title' }}>
		<p>
			Place <a href="/docs/reference/components/#spatial-hero-section">
				<code>SpatialHeroSection</code>
			</a> first inside a ContentPage. Keep the existing CardGrid below it as an alternative navigation.
			The same HTML H1 stays centered as the hero collapses to an 80px header. The main menu keeps its
			existing brief sticky range and scrolls away. No ContentMenu is required.
		</p>
		<p>
			The <a href="/showcase/playground/">Playground</a> uses the three existing police cars,
			preserving their authored scale. Its configuration lives in
			<code>apps/website/src/lib/showcase/playgroundHero.ts</code>.
		</p>
		<pre><code
				>{`<ContentPage hdr={pageHdr} page={{ title: 'Playground' }}>
  <SpatialHeroSection
    section={{ id: 'hero', title: 'Playground' }}
    description="Your existing page description"
    environment={environment}
    elements={items.map(element => ({ element, position: [0, 0, 0] }))}
    camera={{ position: [0, 0.4, 0.8], target: [0, 0.05, 0] }}
    overlayTone="auto"
    highlight
    fallbackImage="/assets/hero.webp"
    scrollHeader={{ height: 80, backToTopLabel: 'Back to top' }}
  />
  <SpatialCardGridSection section={{ id: 'examples', title: 'Examples' }} list={items} />
</ContentPage>`}</code
			></pre>
	</Section>
	<Section
		section={{
			id: 'highlight',
			title: 'Model hints',
			headline: 'Show which products are interactive'
		}}
	>
		<p>
			Add <code>highlight</code> to send a short band of light down the visible silhouettes of linked
			products. It runs once after the scene appears. The scan button replays the hint without changing
			the view. Hover and keyboard focus take priority on the corresponding product.
		</p>
		<pre><code
				>{`highlight
highlight={{ autoStart: false, label: 'Find products' }}
highlight={{ button: false }}`}</code
			></pre>
		<p>
			Without this option the hint is disabled. Both switches default to true when enabled. The
			label sets the accessible name and tooltip, which default to “Highlight interactive models”.
			Scrolling cancels the hint. Returning from a detail page keeps the existing scene. Reduced
			motion suppresses automatic playback and replaces manual playback with a static outline for
			1.4 seconds. The poster has no product buttons. Include links to each product in the page
			content.
		</p>
	</Section>
	<Section section={{ id: 'height', title: 'Height', headline: 'Choose how much to reveal' }}>
		<p>
			Use the default for a complete collection. For a selection, reserve room for the next section.
			The menu is included in the opening height. A fraction uses the small viewport height (<code>
				svh
			</code>) and must be greater than zero and at most one. A positive limit applies in CSS
			pixels. Invalid values fall back to the defaults. CSS length strings still work.
		</p>
		<pre><code
				>{`// Omit height for the default 100svh
height={{ viewportFraction: 2 / 3 }}
height={{ maxPx: 720 }}
height={{ viewportFraction: 2 / 3, maxPx: 720 }}
scrollHeader={{ height: 80 }}`}</code
			></pre>
		<p>
			At 900px the combined example opens at 600px and collapses over 520px. At 1200px it opens at
			720px. The compact height is the lower bound. Enable <code>showBreadcrumbs</code> to keep the
			page trail above the scene. The <a href="/showcase/workbench/">Workbench</a> uses this layout.
		</p>
	</Section>
	<Section section={{ id: 'ground', title: 'Ground projection', headline: 'A photographed floor' }}>
		<pre><code
				>{`const environment: SpatialEnvironment = {
  hdr: '/assets/showcase/hero/hall.hdr',
  background: '/assets/showcase/hero/hall.webp',
  rotation: -0.625,
  backgroundBlur: 0.175,
  groundProjection: { captureHeight: 1.5, radius: 25, wallRadius: 6.18, resolution: 1024 }
}`}</code
			></pre>
		<p>
			This example uses metres. The estimated lens height above Y = 0 stays constant when the layout
			changes. The sphere radius must exceed this height and contain the camera. Use a full 2:1
			equirectangular panorama or select
			<code>background: 'hdr'</code> to reuse the lighting source. A separate display image must have
			the same orientation. The cube face size defaults to 512 pixels.
		</p>
		<p>
			The default projection assumes a flat floor and distant walls. For an interior, set
			<code>wallRadius</code> to the approximate distance from the lens to nearby walls or columns.
			A vertical cylinder keeps these features upright. The detail camera gradually switches to a
			softer panorama before crossing the wall. Use a clear area of the photo, since a single radius
			cannot capture structures at every depth. Align products with <code>restOnSurface</code> and
			use
			<code>contacts</code> for individual feet. A projected environment replaces the solid surface.
		</p>
		<p>
			For free rotation, <a href="/showcase/industrial/">Industrial</a> uses a modelled hall in
			<code>objects</code>
			and a separate concrete <code>surface</code>. Set
			<code>surface.kind</code> to <code>'floor'</code> to keep the room visible at eye level. The
			floor fades when the viewer approaches the ground. The default
			<code>'tabletop'</code> also responds to the viewing angle.
		</p>
		<p>
			For a modelled floor, <code>depthOfField</code> softens the room while keeping the products
			and their accessories sharp. Set <code>near</code> and <code>far</code> to the view depths
			where the floor starts and finishes blending into the blurred room. A <code>radius</code>
			of <code>0.013</code> gives a blur radius of 1.3% of the shorter viewport side.
		</p>
		<p>
			For fixed poses, supply a single row of shadow images in <code>surface.shadowAtlas</code>
			and select a <code>shadowTile</code> on each placement. Keep the same light direction and product
			orientation on every layout. Disable shadow casting on the light to avoid doubling the shadow.
		</p>
	</Section>
	<Section
		section={{ id: 'environment', title: 'Environment', headline: 'Lighting and physical space' }}
	>
		<p>
			<code>SpatialEnvironment</code> separates the room from its elements. Supply a local HDR for
			cached environment lighting, intensity, Y-axis rotation in radians, exposure and optional
			directional lights. Choose <code>background: 'hdr'</code> for a panorama, or a local image URL for
			a separately prepared background. A local .hdr panorama can provide a different backdrop while models
			share the detail page’s lighting. Background images should match the camera, horizon and lighting.
		</p>
		<p>
			Use <code>objects</code> for static GLB/glTF resources with position, rotation, scale and
			shadow flags. A lightweight <code>surface</code> provides a real tabletop or ground plane with
			a local color texture. Use <code>normalMap</code> and <code>normalScale</code> for subtle
			relief. The green channel of <code>roughnessMap</code> multiplies the surface roughness. All
			three maps share the surface rotation and repeat settings. Set <code>panoramaIntensity</code> to
			light the surface from the visible HDR panorama while keeping the models in studio lighting.
		</p>
		<p>
			To keep an accessory with one model, give its entry in <code>objects</code> the matching
			<code>spatialElementId</code>. For example, the Brio camera owns its stand. A direct visit to
			another desk product can skip that GLB.
		</p>
		<p>
			The Playground uses Lythwood Lounge and Oak Veneer 01 under CC0. See its
			<a href="/assets/playground/credits.txt">asset credits</a>.
		</p>
	</Section>
	<Section
		section={{
			id: 'placement',
			title: 'Placement and navigation',
			headline: 'Compose for the viewport'
		}}
	>
		<p>
			Each entry uses an existing SpatialListItem with position, rotation and optional scale.
			Positions use authored model units, rotations use radians; do not normalize each model
			independently when their physical sizes matter. <code>portraitCamera</code> and each element’s
			<code>portrait</code>
			pose allow a depth-based composition on phones. <code>compactCamera</code> is an optional subtle
			desktop camera movement.
		</p>
		<p>
			Hovering a model draws its silhouette in the theme accent and shows its title with the Page
			Sections tooltip. The same links support keyboard focus and Enter. Click or tap a model to
			open its detail page. Gaps within the projected convex hull are selectable too. Vertical
			scrolling and cancelled gestures leave the page in place. The stage transfers the selected
			geometry between the scene and the detail view. Returning to a scrolled grid uses the visible
			card instead.
		</p>
		<p>
			Set <code>backgroundIntensity</code> to adjust the backdrop independently of product lighting.
			For tabletop HDRs, <code>panoramaProjection</code> positions the capture point above the
			surface. Set its height and room radius in scene units. The camera then sees the room shift as
			it orbits. In dark mode, <code>darkBackgroundIntensity</code> dims the room and surface, while
			<code>darkLightIntensity</code> scales the environment and directional lights.
		</p>
		<p>
			A tiled <code>surface.detailMap</code> adds close-up detail. Its size uses scene units. Enable
			<code>environmentOptions.softBackgroundBelow</code> to keep a blurred room when the surface fades
			below the product. A modelled hall keeps its walls and ceiling visible throughout the orbit.
		</p>
		<h3 id="reusable-scenes">Share a scene between previews and heroes</h3>
		<p>
			A scene describes the room and its contents. The page supplies headings, sections and links.
			Give every placement a local ID, even when two placements refer to the same object. The scene
			determines their environment. The original object's detail settings remain independent.
		</p>
		<pre><code
				>{`const tool: SpatialObject = {
  kind: 'object', id: 'tool', title: 'Ratchet', href: '/tools/ratchet/',
  geometry: { low: '/ratchet-low.glb', high: '/ratchet.glb' },
  hdr: '/studio.hdr', fallbackImage: '/ratchet.webp'
}
const bench: SpatialScene = {
  kind: 'scene', id: 'bench', title: 'Workbench', href: '/tools/',
  environment: { hdr: '/shop.hdr', background: 'hdr' },
  camera: { position: [0, 1, 2], target: [0, 0, 0] },
  fallbackImage: '/shop.webp',
  placements: [
    { id: 'left', object: tool, position: [-0.3, 0, 0] },
    { id: 'middle', object: tool, href: '/tour/', label: 'Take the tour' },
    { id: 'right', object: tool, position: [0.3, 0, 0], href: null }
  ]
}
const list = [tool, bench, { source: bench, itemKey: 'second', href: '/tour/' }]`}</code
			></pre>
		<p>
			The left ratchet opens its own detail page. The middle one links to a tour. The right
			one is decoration and stays out of the scan. Use <code>href: null</code> or
			<code>href: ''</code> to disable a link. Omit <code>href</code> to inherit the object’s
			link. An object without a link stays decorative unless you give it a destination.
		</p>
		<p>
			The same options work on direct hero elements. In the
			<a href="/showcase/consumer/">desk scene</a>, a picture frame links to an external site.
			Its <code>label</code> supplies the tooltip and link text. A blank label uses the object
			title. Only the object’s own route starts the shared camera move.
		</p>
		<pre><code
				>{`<SpatialCardGridSection section={{ id: 'tools', title: 'Tools' }}
  {list} contentPlacement="overlay" textTone="light" />
<SpatialCarouselSection section={{ id: 'tour', title: 'Tour' }} {list} />

<!-- On the destination page -->
<SpatialHeroSection section={{ id: 'intro', title: bench.title }}
  {...spatialHeroFrom(bench)} />`}</code
			></pre>
		<p>
			Import the types and <code>spatialHeroFrom</code> from
			<code>@spatial-elements/sveltekit</code>. For a single object, supply a positioned shot as a
			second argument with camera, environment, fallbackImage and optional placement. The existing
			inline hero options continue to work.
		</p>
		<p>
			When a ready preview links to a matching hero in the same shell, its live camera and all
			placements travel together. Scene ID, model sources, camera and environment must agree. The
			stage uses smaller buffers and the low geometry in the list. It loads the detailed models
			after the flight. Returning to the original listing moves the scene back into its visible card
			or carousel seat. Direct visits, reduced motion and mismatched destinations use normal
			navigation. Posters and native links stay available while loading and when WebGPU is
			unavailable.
		</p>
		<p>
			Use <code>environment.themes</code> to light the same geometry for the resolved PageShell
			mode. Both variants inherit the base independently. A light list replaces the entire list,
			including <code>[]</code>. A missing dark variant keeps the legacy dimming multipliers.
			Providing a dark variant, even <code>{'{}'}</code>, disables automatic dimming.
		</p>
		<pre><code
				>{`const environment: SpatialEnvironment = {
  intensity: 0.6,
  surface: { size: [3, 2], color: '#dae0ea' },
  themes: {
    light: { exposure: 1.05 },
    dark: { intensity: 0.5, surface: { color: '#383e44' }, lights: [] }
  }
};`}</code
			></pre>
		<p>
			Share the same environment and placement data with the detail page. Keep
			<code>hdr</code> on the element for cards and previews. Detail lighting uses
			<code>environment.hdr</code> when supplied. A direct URL loads just the product and its room. Activating
			that product in the matching hero moves the camera through the live scene. Cards and carousels keep
			their own origin.
		</p>
		<pre><code
				>{`const placement = {
  restOnSurface: true,
  position: [0.27, 0, 0.065],
  rotation: [Math.PI / 2, 0, -0.36]
} satisfies SpatialPlacement

const detail = {
  ...tool,
  environment: workbench,
  environmentOptions: {
    placement,
    surfaceVisibility: 'auto',
    splitSections: 'isolate'
  }
} satisfies SpatialElementData`}</code
			></pre>
		<p>
			The default <code>surfaceVisibility</code> is <code>auto</code>. The work surface fades near
			grazing angles and disappears below the product. Choose <code>always</code> to keep a solid
			support during orbit, or <code>hidden</code> to omit it. Ground projection also fades outside
			its valid range. Set <code>fadeBackgroundWithSurface: true</code> to fade the room to the
			theme background together with the tabletop when viewing a model from below. Use
			<code>contacts: []</code> for a suspended product with its own stand.
		</p>
		<p>
			<code>splitSections</code> controls the transition into the first split view.
			<code>keep</code> retains the room and surface by default.
			<code>background</code> retains the room alone. <code>isolate</code> reveals the theme
			background while preserving reflections and lighting, as on
			<a href="/showcase/workbench/zyklop-speed/#zyklop-kugelarretierung">Zyklop Speed</a>.
		</p>
		<p>
			The camera follows pointer movement slightly. Leaving the scene keeps the current angle.
			Scrolling smoothly reduces the offset to zero before the header reaches its compact height.
			With <code>deviceOrientation</code> enabled on the stage, it also follows permitted device tilt.
			The effect stops in the compact header.
		</p>
		<p>
			Drag the scene to orbit its shared target. On touchscreens, start with a horizontal swipe
			anywhere on the scene, then turn in either direction. A vertical swipe scrolls the page. Tap
			or click a product to open it. Pinch or use Ctrl/Command with the wheel to zoom. When zoomed
			in, move two fingers together, drag with the right mouse button or hold Shift while dragging
			to pan.
		</p>
		<p>
			The camera turns all the way around a fixed target. Horizontal dragging keeps the camera at
			the same height. Vertical dragging passes through both poles. The surface fades away as you
			look underneath the products. You can zoom up to 40× and pan within the original frame. To
			restrict travel, configure
			<code>yaw</code>, <code>pitch</code>, <code>maxZoom</code> and <code>pan</code> on
			<code>camera.orbit</code>, or set it to <code>false</code> to disable manual control. The view returns
			to its initial framing as the header collapses. Navigation starts from the visible angle and lands
			at the destination's own framing, including on Back.
		</p>
	</Section>
	<Section
		section={{
			id: 'fallback',
			title: 'Fallback and accessibility',
			headline: 'HTML remains available'
		}}
	>
		<p>
			Provide <code>fallbackImage</code> and optionally <code>portraitFallbackImage</code>, ideally
			rendered from the actual scene. They remain visible until the GPU scene is ready and when
			WebGPU is unavailable. The title, description, actions snippet, optional brand snippet, scroll
			indicator and clickable header are HTML. Localize the two button labels through the component
			options.
		</p>
		<p>
			Choose <code>overlayTone="light"</code> for a light shade and dark type, or
			<code>overlayTone="dark"</code> for the default dark shade and light type. With
			<code>overlayTone="auto"</code> the overlay follows the current theme. The whole compact header
			returns to the top. You can select the title and description.
		</p>
		<p>
			Reduced motion disables camera travel and title scaling. The same scroll-driven clipping and
			navigation remain available. Native history and scroll restoration are preserved. Set <code>
				scrollHeader={false}
			</code>
			to let the entire hero scroll away, or change <code>height</code> from its default 100svh to a CSS
			length. Stable viewport units avoid mobile address-bar jumps; resize and orientation changes recalculate
			the layout.
		</p>
	</Section>
	<Section
		section={{ id: 'performance', title: 'Performance', headline: 'One renderer, on demand' }}
	>
		<p>
			The persistent Stage owns the hero scene, asset leases and HDR cache. A CanvasTarget provides
			its DOM output using the existing renderer and frame scheduler. The buffer keeps the full hero
			dimensions during scrolling; CSS clips it without stretching. It is resized only on layout
			changes, capped at DPR 1 and 2,073,600 pixels. The compact header does not request additional
			frames while reading.
		</p>
		<p>
			Use 1K HDRs, simple surrounding geometry and baked or modest directional shadows. The selected
			high geometry is cached and released through the existing asset manager. Every hero output,
			material, texture, observer and event listener is released when the section unmounts. Avoid
			large HDRs or dynamic reflections for a decorative background.
		</p>
	</Section>
</WebsitePage>
