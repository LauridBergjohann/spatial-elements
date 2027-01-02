<script module lang="ts">
	export const examples = [
		{
			language: 'svelte',
			code: "\u003cContentPage hdr={pageHdr} page={{ title: 'Playground' }}>\n  \u003cSpatialHeroSection\n    section={{ id: 'hero', title: 'Playground' }}\n    {environment}\n    elements={placements}\n    camera={{ position: [0, 0.4, 0.8], target: [0, 0.05, 0] }}\n    fallbackImage=\"/assets/hero.webp\"\n    overlayTone=\"auto\"\n    highlight\n  />\n  \u003cSpatialCardGridSection section={{ id: 'cars', title: 'Cars' }} list={items} />\n\u003c/ContentPage>"
		},
		{
			language: 'text',
			code: "highlight\nhighlight={{ autoStart: false, label: 'Find products' }}\nhighlight={{ button: false }}"
		},
		{
			language: 'text',
			code: '// Omit height for the default 100svh\nheight={{ viewportFraction: 2 / 3 }}\nheight={{ maxPx: 720 }}\nheight={{ viewportFraction: 2 / 3, maxPx: 720 }}\nscrollHeader={{ height: 80 }}'
		},
		{
			language: 'ts',
			code: "const environment: SpatialEnvironment = {\n  hdr: '/assets/showcase/hero/hall.hdr',\n  background: '/assets/showcase/hero/hall.webp',\n  rotation: -0.625,\n  backgroundBlur: 0.175,\n  groundProjection: { captureHeight: 1.5, radius: 25, wallRadius: 6.18, resolution: 1024 }\n}"
		},
		{
			language: 'ts',
			code: "const tool: SpatialObject = {\n  kind: 'object', id: 'tool', title: 'Ratchet', href: '/tools/ratchet/',\n  geometry: { low: '/ratchet-low.glb', high: '/ratchet.glb' },\n  hdr: '/studio.hdr', fallbackImage: '/ratchet.webp'\n}\nconst bench: SpatialScene = {\n  kind: 'scene', id: 'bench', title: 'Workbench', href: '/tools/',\n  environment: { hdr: '/shop.hdr', background: 'hdr' },\n  camera: { position: [0, 1, 2], target: [0, 0, 0] },\n  fallbackImage: '/shop.webp',\n  placements: [\n    { id: 'left', object: tool, position: [-0.3, 0, 0] },\n    { id: 'middle', object: tool, href: '/tour/', label: 'Take the tour' },\n    { id: 'right', object: tool, position: [0.3, 0, 0], href: null }\n  ]\n}\nconst list = [tool, bench, { source: bench, itemKey: 'second', href: '/tour/' }]"
		},
		{
			language: 'svelte',
			code: "\u003cSpatialCardGridSection section={{ id: 'tools', title: 'Tools' }}\n  {list} contentPlacement=\"overlay\" textTone=\"light\" />\n\u003cSpatialCarouselSection section={{ id: 'tour', title: 'Tour' }} {list} />\n\n\u003c!-- On the destination page -->\n\u003cSpatialHeroSection section={{ id: 'intro', title: bench.title }}\n  {...spatialHeroFrom(bench)} />"
		},
		{
			language: 'ts',
			code: "const environment: SpatialEnvironment = {\n  intensity: 0.6,\n  surface: { size: [3, 2], color: '#dae0ea' },\n  themes: {\n    light: { exposure: 1.05 },\n    dark: { intensity: 0.5, surface: { color: '#383e44' }, lights: [] }\n  }\n};"
		},
		{
			language: 'ts',
			code: "const placement = {\n  restOnSurface: true,\n  position: [0.27, 0, 0.065],\n  rotation: [Math.PI / 2, 0, -0.36]\n} satisfies SpatialPlacement\n\nconst detail = {\n  ...tool,\n  environment: workbench,\n  environmentOptions: {\n    placement,\n    surfaceVisibility: 'auto',\n    splitSections: 'isolate'\n  }\n} satisfies SpatialElementData"
		},
		{
			language: 'svelte',
			code: "\u003cSpatialHeroSection\n  section={{ id: 'desk', title: desk.title }}\n  {...spatialHeroFrom(desk)}\n  preloadScenes={[playground]}\n/>"
		},
		{
			language: 'svelte',
			code: '\u003cSpatialHeroSection\n  {...spatialHeroFrom(desk)}\n  section={{ id: \'intro\', title: \'Workspace\' }}\n  eyebrow="DESIGN STUDIO"\n  description="Explore the desk. Select a product to see how it works."\n  contentAlignment="left"\n  contentVerticalAlignment="center"\n/>'
		},
		{
			language: 'svelte',
			code: "\u003c!-- src/routes/+layout.svelte -->\n\u003cscript lang=\"ts\">\n  import { BrandStageShell, type HeroResolver } from '@spatial-elements/sveltekit'\n  import { theme } from '$lib/theme'\n  let { children } = $props()\n  const resolveHero: HeroResolver = (url) => {\n    if (url.pathname === '/desk/')\n      return import('$lib/desk').then(m => m.desk)\n    if (url.pathname === '/playground/')\n      return import('$lib/playground').then(m => m.playground)\n  }\n\u003c/script>\n\n\u003cBrandStageShell {theme} {resolveHero}\n  onHeroTransition={({ phase, reason }) => console.debug(phase, reason)}>\n  {@render children()}\n\u003c/BrandStageShell>"
		},
		{
			language: 'ts',
			code: "const environment: SpatialEnvironment = {\n  fit: 'camera-orbit', padding: 0.25,\n  objects: [\n    { layer: 'room', resource: walls, baked: true },\n    { layer: 'room', resource: shelves,\n      lightMap: { texture: '/shelves-light.webp', channel: 1 } }\n  ]\n}"
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { SpatialHeroSection, SpatialSurface, spatialHeroFrom } from '@spatial-elements/sveltekit'\n  import { desk } from '$lib/desk'\n  let count = $state(0)\n\u003c/script>\n\n\u003cSpatialHeroSection section={{ id: 'hero', title: desk.title }} {...spatialHeroFrom(desk)}>\n  {#snippet surfaces()}\n    \u003cSpatialSurface id=\"counter\" target={{ material: 'Dusk' }}\n      region={[0.2, 0.3, 0.6, 0.4]} resolution={[720, 200]} minWidth={180} interactive>\n      \u003cbutton style=\"width:100%;height:100%;font-size:56px\"\n        onclick={() => count++}>Count {count}\u003c/button>\n    \u003c/SpatialSurface>\n  {/snippet}\n\u003c/SpatialHeroSection>"
		},
		{
			language: 'svelte',
			code: '\u003cSpatialSurface id="sign" position={[0, 1.2, 0]} rotation={[0, 0.2, 0]}\n  size={[1.2, 0.6]} resolution={[1200, 600]}>\n  \u003cp style="font-size:80px">Welcome\u003c/p>\n\u003c/SpatialSurface>'
		},
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { SpatialHeroSection, SpatialSurface, SpatialBackdrop, spatialHeroFrom } from \'@spatial-elements/sveltekit\'\n  import { desk } from \'$lib/desk\'\n  let { detail = false } = $props()\n  const layout = { resolution: [1200, 500], focus: [740, 160], anchor: [0.55, 0.32] } as const\n  const screen = { target: { material: \'Dusk\' } }\n\u003c/script>\n\n{#snippet sky()}\n  \u003csvg width="1200" height="500" overflow="visible">\n    \u003crect x="-600" y="-300" width="2400" height="1200" fill="#435372" />\n    \u003ccircle cx="740" cy="160" r="52" fill="#ffe1a0" />\n  \u003c/svg>\n{/snippet}\n{#snippet card()}\n  \u003cdiv data-portal-item="map" style="width:300px;height:180px;background:white;color:black">Trail map\u003c/div>\n{/snippet}\n{#snippet backdrop()}\n  \u003cSpatialBackdrop id="lake" {layout} returnScene={desk} children={sky} />\n  \u003cdiv style="position:absolute;right:6%;top:48%">{@render card()}\u003c/div>\n  \u003cdiv data-portal-reveal style="position:absolute;right:6%;top:25%;width:180px">\n    \u003cSpatialSurface id="guide" projection="backdrop" resolution={[180,60]} interactive>\n      \u003ca href="/trails/#guide">Open guide\u003c/a>\n    \u003c/SpatialSurface>\n  \u003c/div>\n{/snippet}\n{#snippet surfaces()}\n  \u003cSpatialBackdrop id="lake" {layout} surface={screen} segments={12} children={sky} />\n  \u003cSpatialSurface id="trail" {...screen} region={[0.06,0.2,0.4,0.58]} resolution={[300,180]} interactive>\n    \u003ca href="/trails/" data-portal-trigger="lake">{@render card()}\u003c/a>\n  \u003c/SpatialSurface>\n{/snippet}\n\u003cSpatialHeroSection {...spatialHeroFrom(desk)} section={{ id: \'hero\', title: detail ? \'Trails\' : \'Desk\' }}\n  backdrop={detail ? backdrop : undefined} surfaces={detail ? undefined : surfaces}\n  contentAlignment="left" overlay="none" />'
		},
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { htmlTransition, SpatialBackdrop, SpatialSurface } from \'@spatial-elements/sveltekit\'\n  // Keep the layout, screen and sky from the previous example.\n\u003c/script>\n\n{#snippet surfaces()}\n  \u003cSpatialBackdrop id="lake" {layout} surface={screen} segments={12} children={sky} />\n  \u003cSpatialSurface id="trail" {...screen} region={[0.06,0.2,0.4,0.58]}\n    resolution={[300,180]} interactive>\n    \u003ca href="/trails/" style="display:block;width:300px;height:180px;background:white;color:black"\n      use:htmlTransition={{ backdrop: \'lake\', target: \'guide\' }}>Trail guide\u003c/a>\n  \u003c/SpatialSurface>\n{/snippet}\n\n\u003c!-- On /trails/ -->\n\u003csection data-spatial-html-target="guide" style="background:white;color:black">\n  \u003ch2>Trail guide\u003c/h2>\n  \u003cp>Follow the shore to the north pier.\u003c/p>\n\u003c/section>'
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  // Shared +layout.svelte\n  import { onNavigate } from '$app/navigation'\n  import { returnToSpatial } from '@spatial-elements/sveltekit'\n\n  onNavigate((navigation) => {\n    if (navigation.to?.url.pathname !== '/') return\n    const main = document.querySelector('main')\n    if (!main) return\n    returnToSpatial(navigation, {\n      layers: [main],\n      panel: main.querySelector\u003cHTMLElement>('[data-spatial-html-target]'),\n      images: Array.from(main.querySelectorAll\u003cHTMLImageElement>('figure img'))\n    })\n  })\n\u003c/script>"
		},
		{
			language: 'ts',
			code: "// A placement inside desk.placements\nconst print = {\n  id: 'lake',\n  object: frame,\n  href: '/trails/#lake',\n  transition: { type: 'shared-image', target: 'lake', mediaId: 'alpine-lake' }\n} as const"
		},
		{
			language: 'svelte',
			code: '\u003c!-- Destination page -->\n\u003cmain data-spatial-return-layer>\n  \u003csection id="lake">\n    \u003cimg data-spatial-media-id="alpine-lake"\n      src="/lake-wide.webp" alt="Lake below the pass" />\n  \u003c/section>\n\u003c/main>'
		},
		{
			language: 'svelte',
			code: "\u003c!-- Shared +layout.svelte -->\n\u003cscript lang=\"ts\">\n  import { onNavigate } from '$app/navigation'\n  import { BrandStageShell, createHeroResolver, returnToSpatial,\n    spatialNavigationKind } from '@spatial-elements/sveltekit'\n  import { theme } from '$lib/theme'\n  import { desk } from '$lib/desk'\n  import { bench } from '$lib/bench'\n  let { children } = $props()\n\n  // Page load returns sceneId for each connected hero.\n  const resolveHero = createHeroResolver({\n    accepts: url => url.pathname === '/desk/' || url.pathname === '/bench/',\n    scene: data => data.sceneId === desk.id ? desk : data.sceneId === bench.id ? bench : undefined\n  })\n\n  onNavigate(nav => {\n    if (spatialNavigationKind(nav)) return\n    if (nav.to?.url.pathname === '/desk/' && returnToSpatial(nav)) return\n    // Apply the site's ordinary fade here if desired.\n  })\n\u003c/script>\n\u003cBrandStageShell {theme} {resolveHero}>{@render children()}\u003c/BrandStageShell>"
		},
		{
			language: 'svelte',
			code: "\u003cSpatialHeroSection\n  {...hero}\n  contentAlignment=\"left\"\n  layout={{\n    mode: 'auto', stackPortrait: true,\n    sceneAspectRatio: 1.8, minSceneHeight: 200,\n    maxHeight: 'viewport', gap: 'md'\n  }}\n/>"
		},
		{
			language: 'svelte',
			code: '\u003c!-- In the SpatialSurface, inside the registered window -->\n\u003ca href="/trails/" use:htmlTransition={{ backdrop: \'lake\', target: \'guide\' }}>\n  \u003cspan data-spatial-transition-key="pier-title" style="display:block">North pier\u003c/span>\n  \u003cimg data-spatial-transition-key="pier-photo" src="/pier.webp" alt="North pier" />\n\u003c/a>\n\n\u003c!-- On the receiving page -->\n\u003csection data-spatial-html-target="guide" data-spatial-return-layer style="background:white">\n  \u003ch1 data-spatial-transition-key="pier-title">North pier\u003c/h1>\n  \u003cimg data-spatial-transition-key="pier-photo" src="/pier.webp" alt="North pier" />\n\u003c/section>'
		},
		{
			language: 'svelte',
			code: '\u003cSpatialCompositionHero\n  section={{ id: \'studio\', title: \'Studio\' }}\n  environment={{ hdr: \'/studio.hdr\' }}\n  camera={{ position: [0, 0, 1], target: [0, 0, 0] }}\n  elements={[]}\n  fallbackImage="/studio.webp"\n  layers={[{\n    id: \'card\',\n    renderer: \'guide\',\n    box: { x: 70, y: 50, width: 32 },\n    portrait: { x: 50, y: 70, width: 72 },\n    enter: { interval: [0.6, 0.9], scale: 0.9, rotate: -3 }\n  }]}\n  renderers={{ guide }}\n>\n  {#snippet background()}\u003cimg src="/studio.webp" alt="" style="width:100%;height:100%;object-fit:cover" />{/snippet}\n\u003c/SpatialCompositionHero>\n\n{#snippet guide()}\n  \u003ca href="/guide/">Open the guide\u003c/a>\n{/snippet}'
		}
	];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

{#snippet source(index: number)}
	<CodeBlock wrap {...examples[index]} highlighted={data.highlights[index]} />
{/snippet}
<DocPage path="/docs/sections/hero/" showContentMenu>
	<Section section={topic('composition', 'Page setup')}>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-hero-section">SpatialHeroSection</a> goes first
				in <code>ContentPage</code> and supplies the H1. Use the same cars in the grid below. Visitors
				can then open each car even if the browser only shows the poster.
			</p>
			<p>
				Give each item its own position in <code>placements</code>. Use the model units for
				distances and radians for rotations. See <a href="/showcase/playground/">Playground</a> for three
				cars at their relative sizes.
			</p>
			{@render source(0)}
			<h3>Compose a hero from layers</h3>
			<p>
				Import <a href="/docs/reference/components/#spatial-composition-hero">
					SpatialCompositionHero
				</a>
				from <code>@spatial-elements/sveltekit</code>. Use an image or a named snippet per layer.
				Only the renderer name belongs in stored content. With empty <code>elements</code>, the
				background snippet draws the scene. With model placements, the stage draws it.
			</p>
			{@render source(22)}
			<p>
				Positions describe the centre in percent. Portrait overrides apply below 720px or in
				portrait, and tablet overrides apply in portrait from 760px. Use <code>fromBottom</code> to
				measure from the bottom of a reserved scene. For camera movement, put a SpatialBackdrop in
				the background. On a portal journey, enter intervals follow travel from zero to one. Back
				reverses them unless an exit is supplied. Direct visits show the resting layout. Use
				<code>compositionProgress</code>
				and <code>compositionPath</code> from <code>@spatial-elements/core</code> for a custom renderer.
			</p>
		</div>
	</Section>
	<Section section={topic('spatial-surfaces', 'Spatial Surfaces')}>
		<div class="prose">
			<p>
				Put live HTML or a Svelte component on a display. Open the
				<a href="/showcase/consumer/">home office</a> on a wide screen and use the monitor arrow to change
				the product. A native link opens the selection. Keep the same destinations in the page below for
				visitors who only see the poster.
			</p>
			<p>
				In a <code>ContentPage</code>, pass a <code>surfaces</code> snippet to the hero. This
				counter uses the desk scene’s display material. Give each
				<a href="/docs/reference/components/#spatial-surface">SpatialSurface</a> a unique
				<code>id</code> and a logical width and height in CSS pixels.
			</p>
			{@render source(12)}
			<p>
				Use a mesh name for <code>target</code> or select a primitive by material. The first match
				wins. Set <code>placementId</code> to select a particular copy. The display must span its
				local X and Y axes and face positive Z.
				<code>region</code> gives left, top, width and height as fractions of its bounds. Parent transforms
				apply to the whole rectangle.
			</p>
			<p>
				For a free sign, omit the target and specify <code>size</code> in scene units. Position the centre
				in world space, relative to a placement, or as an offset from the selected region. Rotations use
				XYZ radians.
			</p>
			{@render source(13)}
			<p>
				Add <code>interactive</code> to enable native focus, touch and pointer events. Provide
				visible focus styles. Use <code>minWidth</code> to hide controls that project too small to
				use. Hidden, transparent and back-facing displays leave the tab order. See
				<a href="/docs/reference/types/#spatial-surface-options">all display options</a>. A
				component reference exposes <code>getWorldMatrix()</code> for the current transform from DOM pixels
				to world coordinates.
			</p>
			<p>
				To show a native link before WebGPU loads, add <code>poster</code> and
				<code>interactive</code> to the surface. Position it in CSS using
				<code>[data-ready='false'] [data-spatial-surface='map']</code>, replacing
				<code>map</code> with your surface ID. Match the crop of each poster and hide small targets
				with media queries. The same link receives the live projection and keeps its focus. Use a
				regular <code>href</code> for navigation without JavaScript.
			</p>
			<p>
				The stage reuses its camera matrices and updates a CSS transform on render. HTML stays live
				without a texture upload or a second animation loop. Each rectangle is flat. On a
				horizontally curved monitor, use a separate region for each window so its edges follow the
				mesh profile. Leave margins around frames and foreground objects. The DOM has no access to
				the GPU depth buffer. Give each interactive surface a single child so the hover and keyboard
				focus outline follows its rounded corners. Check both the visible and clickable area at the
				limits of the camera orbit.
			</p>
			<p>
				With <code>scrollHeader={'{{ sticky: false }}'}</code>, the navigation docks at the top as
				the whole hero scrolls away. The display stays visible on its mesh, and its controls leave
				the tab order when the supporting text fades out.
			</p>
			<h3>Moving through a display</h3>
			<p>
				Use the same <a href="/docs/reference/components/#spatial-backdrop">SpatialBackdrop</a>
				on both pages inside one stage shell. The first page projects SVG artwork onto a display. The
				second renders the same layers in the hero’s <code>backdrop</code> snippet. Set
				<code>detail</code> on the destination page. Keep the regular link elsewhere on the page too.
			</p>
			{@render source(14)}
			<p>
				For perspective on the destination, pass a <code>camera</code> function to the backdrop.
				Return a target in pixels, a camera distance in pixels and two orbit limits in degrees.
				Place each sibling by its centre. Begin its fallback transform with
				<code>translate(-50%, -50%)</code>. For example,
				<code>data-spatial-plane="0.25 -14 -4 2"</code>
				places a window a quarter of the way towards the viewer with fixed Y, X and Z rotations. Use a
				negative depth to place it behind the orbit target. With <code>compose</code>, put named SVG
				groups that cover windows in the destination's <code>foreground</code> snippet. Leave them
				out of the monitor. Control stacking with <code>--spatial-foreground-z</code> (default 10).
			</p>
			<p>
				The backdrop ID matches <code>data-portal-trigger</code> on a native link. Mark one shared
				child with <code>data-portal-item</code> and give it the same intrinsic size and key on both pages.
				The stage captures all four corners and moves one inert copy independently of the lens. Avoid
				interactive children inside the travelling item.
			</p>
			<p>
				Choose a <code>focus</code> point in logical pixels and its final <code>anchor</code>
				as a fraction of the frame. Extend the artwork beyond the viewBox for the final crop. The stage
				keeps the source still while the destination mounts. The camera and fades then share a 900 ms
				timeline in portrait and landscape. Slow frames can extend the flight. The sections below the
				hero crossfade near arrival. A menu link to the same path uses the projected window too. Set
				<code>data-portal-exit="right"</code>
				on a neighbouring window inside its surface to slide and fade it away as the zoom begins. The
				route can be used as soon as it loads. Mark siblings in the destination backdrop with
				<code>data-portal-reveal</code>
				to reveal them with the intro. Use <code>projection="backdrop"</code> for a surface inside a
				positioned parent. Its resolution sets the aspect ratio and its links work without WebGPU.
				For small labels and fine detail in a 3D hero, set <code>camera.renderScale</code> to a value
				between 1 and 2. Try 1.5 first. The same resolution applies during pointer and device motion.
				Portal flights, collapsed headers and card previews keep their usual resolution.
			</p>
			<p>
				For layered artwork, use <code>compose</code> to position named SVG groups and
				<code>displayResolution</code>
				for a different panel aspect ratio. Use the unitless CSS variables <code>--backdrop-x</code>
				and <code>--backdrop-y</code>
				to move layers and sibling windows with the pointer or with tilt when the shell enables
				<code>deviceOrientation</code>. The pointer controls the backdrop within the hero and
				leaving the hero returns the view to centre. Group artwork inside its surface link to share
				a stable outline on hover and keyboard focus. To stagger the windows, give each wrapper its
				own interval. <code>data-portal-reveal="0.7 0.9"</code> fades a window in from 70% to 90% of the
				journey and reverses the fade on Back.
			</p>
			<p>
				To support a return link after a direct visit, set <code>returnScene</code> on the detail
				backdrop. Its <code>href</code> must match the desk route. The stage prepares that scene in the
				background so a breadcrumb can reverse the flight. Reduced motion, a missing display and a collapsed
				hero retain normal navigation. Resizing stops the flight and reveals the routed page. The display
				must face forward and all its strips must be visible at launch.
			</p>
			<p>
				During a shared-object flight, the stage clips projected HTML to the moving edge of its
				room. Keep dynamic window content in a <code>SpatialSurface</code> and use the same wallpaper
				in the model and the display. The wallpaper covers a late tile without duplicating live content.
				Avoid adding a separate opacity transition to the surface.
			</p>
			<h3>Opening an HTML panel</h3>
			<p>
				To open an ordinary article instead, replace the surfaces snippet above and import <code>
					htmlTransition
				</code>. By default only the registered link starts the flight. The receiving route needs
				one visible, opaque panel with the matching
				<code>data-spatial-html-target</code> value. Keep the ID stable across languages. The panel can
				be longer than the viewport and needs no stage or canvas.
			</p>
			{@render source(15)}
			<p>
				If ordinary routes unmount your <code>BrandStageShell</code>, set <code>retainsStage</code>
				to a function that returns true for destinations using the same shell. It receives the URL and
				SvelteKit route ID. For example, use
				<code>retainsStage=&#123;(url) =&gt; url.pathname.startsWith('/gallery/')&#125;</code>
				for a gallery layout. SvelteKit restores scrolling on other pages, including Back and fragment
				links. Registered panel and photo transitions still take priority.
			</p>
			<p>
				If the link is a title bar, set <code>preview: link =&gt; link.parentElement!</code>
				in the action options to carry its whole window. The preview must contain the link and stay inside
				the surface. The action measures the four corners, then reveals the real panel after SvelteKit
				positions the page. The window background and unmatched content crossfade between 57% and 86%
				of the flight. Give both panels a solid background. Keep the text and images visible together
				and let the stage control opacity.
			</p>
			<p>
				Add <code>matchLinks: 'exact'</code> to reuse this panel for menu links, text links and
				history visits to the same URL. Use <code>matchLinks: 'pathname'</code> for a filtered
				overview such as <code>/trails/?region=alps</code>. The requested query stays intact.
				Matching requires one visible source in the active stage. Fragments, unregistered detail
				pages and external links keep their own navigation.
			</p>
			<h3>Keep images and text together</h3>
			<p>
				Match individual elements with a unique <code>data-spatial-transition-key</code> in each panel.
				Choose stable content IDs so filtering or reordering a list keeps the right pairs together. Images
				travel inside the moving window. Text blends between line breaks. When one thumbnail sits beside
				the text and moves above it on a narrow screen, the text moves around the image. Unmatched content
				keeps the panel fade.
			</p>
			{@render source(21)}
			<p>
				Give each article link its own target and use <code>preview</code> to select the containing window.
				A video can take over from a thumbnail that matches its poster.
			</p>
			<h3>Returning to the scene</h3>
			<p>
				In a shared layout, call <code>returnToSpatial</code> for navigation to your scene. Include the
				outgoing layers in paint order. The helper also handles browser Back. If it returns true, skip
				other view transitions for this navigation. SvelteKit still owns history, focus and scroll restoration.
			</p>
			{@render source(16)}
			<p>
				For a framed print, link a placement to a section such as <code>/trails/#lake</code>. Align
				a non-interactive surface with the print and set its <code>id</code> and
				<code>placementId</code> to the placement ID. Add a full-size child marked
				<code>data-spatial-photo="/lake.webp"</code>. Cover the original print while the child has
				<code>data-spatial-lifted</code>. Put an image with that URL in the linked section and
				include it in <code>images</code> above. The stage settles the anchor immediately, respects
				<code>scroll-margin-top</code> and follows late layout changes during the transfer. The
				return uses the most visible print. Framed prints take 620 ms and monitor transitions take
				900 ms. Both follow the same
				<code>cubic-bezier(0.5, 0, 0.5, 1)</code> curve in either direction. Reduced motion, an unready
				source or a missing match leave navigation intact.
			</p>
			<h3>Matching different image sizes</h3>
			<p>
				Keep the same scene placement and measured surface. When the destination uses a different
				image URL, add a stable reference to the placement. Match <code>target</code> to the section
				ID and <code>mediaId</code> to one visible image or its wrapper. Keep the same crop and aspect
				ratio across renditions.
			</p>
			{@render source(17)}
			{@render source(18)}
			<p>
				Mark outgoing sibling layers in paint order with <code>data-spatial-return-layer</code>.
				Call <code>returnToSpatial(nav)</code> only for the route that holds the original scene. Explicit
				layers, images and panel options still work. Missing or ambiguous matches fall back to the native
				link.
			</p>
			<h3>Preparing artwork and receiving frames</h3>
			<p>
				Pass <code>decodeBackdropImages</code> from the SvelteKit package as the
				<code>prepare</code> prop of <code>SpatialBackdrop</code> to decode raster images. A custom callback
				takes the host element and an abort signal. Read the theme before awaiting work and ignore results
				after cancellation. A rejection releases the wait. After 1.8 seconds the portal can proceed with
				fallback artwork.
			</p>
			<p>
				Use <code>onSpatialPortal(node, name, listener)</code> on the emitting node. Return its
				disposer from an effect. The listener receives the typed detail directly.
				<code>spatialportaltransfer</code> hands a snapshot canvas and lifetime signal to a
				renderer.
				<code>spatialportalframe</code> and <code>spatialportalreturn</code> report travel from zero
				to one. The backdrop emits <code>spatialbackdropmove</code> for pointer offsets. An
				eye-tracked plane emits <code>spatialplaneview</code> with current and neutral eye vectors.
			</p>
		</div>
	</Section>
	<Section section={topic('highlight', 'Product highlights')}>
		<div class="prose">
			<p>
				To show which products visitors can open, add one of these <code>highlight</code> settings to
				the hero. The first runs a scan on arrival. The second waits for a click. The third runs once
				without a replay button.
			</p>
			<GuidePreview
				media="scan"
				href="/showcase/exclusive/"
				label="Try the discovery scan on the watch display"
			/>
			{@render source(1)}
			<p>
				Set <code>highlight.buttonPosition</code> to <code>'bottom-right'</code> to leave a model at
				the lower left accessible. The default is <code>'bottom-left'</code>. With device
				orientation enabled, set <code>portraitCamera.sensorParallax</code>
				to tune tilt separately. For example, a camera with <code>parallax: 0.24</code>
				and <code>sensorParallax: 0.55</code> responds more strongly to tilt. Omit the latter to share
				the pointer setting or use zero to disable tilt for this camera.
			</p>
			<p>
				The same light band sweeps across model outlines and the edges of interactive surfaces. It
				also works in a backdrop without models. Omit the option to disable scanning. Hover and
				focus take priority. Reduced motion skips the automatic sweep and uses a static outline for
				manual replay.
			</p>
		</div>
	</Section>
	<Section section={topic('alignment', 'Text position')}>
		<p>
			Set <code>--spatial-hero-title-size</code>, <code>--spatial-hero-compact-size</code> and
			<code>--spatial-hero-title-leading</code> on the surrounding page. Use
			<code>--spatial-hero-text-size</code> and <code>--spatial-hero-text-leading</code> for supporting
			copy.
		</p>
		<div class="prose">
			<p>
				Open the <a href="/docs/sections/playground/">collection playground</a> to try all nine
				positions on the same desk. Choose <code>contentAlignment</code> (left, center or right) and
				<code>contentVerticalAlignment</code>
				(top, center or bottom) on the section. They also work with direct <code>elements</code> and
				<code>camera</code> props.
			</p>
			{@render source(9)}
			<p>
				Setting either axis centres the other by default. The eyebrow, heading, description and
				actions move together within the space between navigation and controls. Side columns use 44%
				of the page grid on wide screens. Below 840px they can use the full row. The hero grows
				beyond the requested height if the copy needs room.
			</p>
			<p>
				The supporting text moves up with the heading and fades as the heading centres in the
				compact header. To keep the menu pinned while the scene collapses and the title fades in its
				original column, use
				<code>scrollHeader=&#123;&#123; sticky: false &#125;&#125;</code>. Set
				<code>scrollHeader=&#123;false&#125;</code> to scroll the whole scene away. Omit both alignment
				props to keep the original high, centred heading and the compact landscape layout that hides supporting
				text below 460px of hero height.
			</p>
		</div>
	</Section>
	<Section section={topic('height', 'Hero height')}>
		<div class="prose">
			<GuidePreview
				media="compact-header"
				href="/features/content-pages/#compact-scroll-header"
				label="See the compact header in context"
			/>
			<p>
				The default <code>100svh</code> height includes navigation. To leave part of the grid
				visible, choose one of the first three height settings. Use <code>scrollHeader</code> to set the
				compact height.
			</p>
			{@render source(2)}
			<h3>Fit the scene below the text</h3>
			<p>
				Pass <code>layout</code> to measure the expanded text and reserve space for controls. Auto
				switches from split to stacked below 840 pixels. Set <code>stackPortrait</code>
				to stack on tall tablets too. You can also choose overlay, split or stacked directly.
			</p>
			{@render source(20)}
			<p>
				Use <code>--spatial-scene-height</code> to size a backdrop below the copy. For a portrait
				camera, set <code>subject</code> with fractional top and bottom bounds in the original shot. The
				poster and camera trim spare space above the subject together. Large text and the minimum scene
				height can extend the page beyond the viewport.
			</p>
			<p>
				At 900px, two thirds gives 600px. With an 80px header, the scene collapses over 520px of
				scrolling.
			</p>
		</div>
	</Section>
	<Section section={topic('environment', 'Lighting')}>
		<div class="prose">
			<p>
				Use <code>baked</code> on opaque scenery whose base colour already includes the lighting. For
				standard materials that also need live reflections, supply a linear light map. The default channel
				1 reads TEXCOORD_1. Each mesh needs matching UVs.
			</p>
			{@render source(11)}
			<p>
				For rooms centred on the world origin, <code>fit: 'camera-orbit'</code> expands the room
				layer around the camera while the model, support and accessories keep their scale. The stage
				measures the nearest horizontal wall from the combined bounds. Supply
				<code>roomRadius</code> for an irregular room or thick walls. Padding is in scene units.
			</p>
		</div>
		<div class="prose">
			<p>
				Use a local HDR for reflections. For a visible room, set <code>background</code> to
				<code>'hdr'</code> or a separate panorama. Rotate around Y in radians to align highlights and
				shadows.
			</p>
			<ul>
				<li>
					<code>objects</code> adds fixed scenery. Set <code>spatialElementId</code> on an accessory to
					load it only with its product.
				</li>
				<li>
					<code>surface</code> adds a tabletop or floor. Colour, normal and roughness maps share repeat
					and rotation. The green channel controls roughness.
				</li>
				<li>
					<code>themes</code> overrides light and dark settings independently. A light list replaces the
					base list. An explicit dark variant disables automatic dimming.
				</li>
			</ul>
			{@render source(6)}
			<a href="/docs/interaction/themes/">Coordinate the room and panel colours →</a>
		</div>
	</Section>
	<Section section={topic('ground', 'Floor and shadows')}>
		<div class="prose">
			<p>
				<strong>Photographed room.</strong> Use a 2:1 panorama. Measure the lens height above the floor
				in scene units. Keep the sphere radius larger than the height and camera travel. A wall radius
				keeps nearby columns upright.
			</p>
			{@render source(3)}
			<p>
				<strong>Modelled room.</strong> For free rotation,
				<a href="/showcase/industrial/">Industrial</a>
				uses walls in <code>objects</code> and a separate surface with <code>kind: 'floor'</code>.
				Ground projection replaces that surface.
			</p>
			<details>
				<summary>Refine blur, material and shadows</summary>
				<p>
					For a modelled floor, set <code>depthOfField.near</code> and <code>far</code> where blur
					begins and ends. A radius of 0.013 spans 1.3% of the shorter viewport side. Use a tiled
					<code>surface.detailMap</code> for close views.
				</p>
				<p>
					For fixed poses, pack contact shadows into one row in <code>surface.shadowAtlas</code>.
					Assign one <code>shadowTile</code> per placement and disable the matching light shadow.
					Keep product orientation and light direction consistent. For separate light and dark
					shadows, set <code>themeRows</code> to true and stack two equal rows in the texture, light above
					dark. Both rows use the same tile indices.
				</p>
			</details>
		</div>
	</Section>
	<Section section={topic('placement', 'Placement and camera')}>
		<div class="prose">
			<p>
				Use <code>restOnSurface</code> to seat the model and <code>contacts</code> to anchor individual
				feet. Reuse its placement on the detail page so the camera can move towards it.
			</p>
			{@render source(7)}
			<ul>
				<li>
					<code>surfaceVisibility</code> defaults to <code>auto</code>. Choose <code>always</code>
					for a solid base or <code>hidden</code> for a suspended object.
				</li>
				<li>
					<code>fadeBackgroundWithSurface</code> fades the room when viewed from below.
					<code>softBackgroundBelow</code> leaves a blurred room.
				</li>
				<li>
					For split sections, <code>background</code> keeps the room alone. <code>isolate</code>
					keeps only lighting and reflections, as on
					<a href="/showcase/workbench/zyklop-speed/">Zyklop Speed</a>.
				</li>
			</ul>
			<p>
				For phones, combine <code>portraitCamera</code> with each placement’s <code>portrait</code>
				pose. Restrict <code>camera.orbit</code> with yaw, pitch, maxZoom or pan, or set it to false.
				A vertical swipe scrolls. A horizontal drag starts an orbit.
			</p>
		</div>
	</Section>
	<Section section={topic('reusable-scenes', 'Scene cards')}>
		<div class="prose">
			<p>
				Reuse the room as a <code>SpatialScene</code> card. Give each placement its own ID, even
				when several ratchets share a model. If the scene itself appears twice in the list,
				distinguish its cards with <code>itemKey</code>.
			</p>
			{@render source(4)}
			<p>
				The left ratchet opens its own detail page. The middle one links to a tour. The right one is
				decoration and stays out of the scan. Use <code>href: null</code> or
				<code>href: ''</code> to disable a link. Omit <code>href</code> to inherit the object’s link.
				An object without a link stays decorative unless you give it a destination.
			</p>
			<p>
				The same options work on direct hero elements. In the
				<a href="/showcase/consumer/">desk scene</a>, a picture frame links to an external site. Its
				<code>label</code> supplies the tooltip and link text. A blank label uses the object title.
			</p>
			<p>
				To link two heroes, give a shared object a placement link to the second scene. The Big
				Police Pickup Truck on the desk uses <code>href: '/showcase/playground/'</code>. In the
				<a href="/showcase/playground/">Playground</a>, the same truck links to its detail page.
			</p>
			<p>
				Use one persistent shell in the shared layout. The desk and Playground each export a
				<code>SpatialScene</code> with a unique scene ID, a route and a placement of the same
				object. Render each page with <code>spatialHeroFrom</code>. Use the Playground URL on the
				truck’s placement. Hovering over the truck or focusing its link prepares the route, models
				and lighting. A prepared scene can start moving before the new page mounts. Clicking early
				continues the same load. The outline responds immediately and a small loading indicator
				appears if the wait exceeds 400 ms.
			</p>
			<p>
				Once both scenes are ready, the camera and shared objects move together for 900 ms. They
				accelerate through the middle and slow down as they arrive. Back uses the same timing. A
				slow frame catches up to the current position on the next render.
			</p>
			<p>
				For new objects with a <code>geometry.preview</code>, the stage shows the preview during the
				transition. Once the page is ready and the camera settles, the stage loads the detailed hero
				meshes and fades them in together. It can keep the previous scene for up to a minute for
				Back and Forward. Only one destination is retained. The stage skips speculative downloads
				when the browser requests data saving.
			</p>
			{@render source(10)}
			<p>
				The shell calls <code>resolveHero(url, signal)</code> on pointer intent, focus or
				navigation. Return a scene, a promise for one, or <code>undefined</code> for a regular page. For
				a CMS, pass the abort signal to fetch. Match the local path including its trailing slash. Cold
				navigation waits up to 120 ms at commit for unresolved data. A failed lookup leaves the ordinary
				link usable.
			</p>
			<p>
				Use <code>onHeroTransition</code> to coordinate page effects. Reserve the transition on
				<code>resolving</code>, watch <code>start</code> for the shared object ID and release on
				<code>finish</code>, <code>cancel</code> or <code>skip</code>. A skip includes a reason. The
				shell’s <code>diagnostics</code> option logs skipped transitions. A collapsed hero and reduced
				motion keep ordinary navigation.
			</p>
			<h3>Using SvelteKit page data</h3>
			<p>
				Use <code>createHeroResolver</code> when route data selects the scene. Keep the path check
				synchronous so unrelated pages can take their own transition. In <code>onNavigate</code>,
				<code>spatialNavigationKind</code> reports a reservation for this navigation only. A late failure
				can still fall back to ordinary navigation.
			</p>
			{@render source(19)}
			<p>
				Use <code>preloadSpatialRoute(href)</code> to share an in-flight Kit request with the stage.
				Query strings stay distinct. Redirects, unsuccessful responses and abandoned selections
				never supply a hero. For a page that receives parent-only props during exit, call
				<code>retainSpatialPage(() =&gt; data, 'scene')</code> during setup and read the returned getter.
				Start with complete data and choose a field that is present on every valid update.
			</p>
			<p>For a small static pair you can still supply the destinations directly.</p>
			{@render source(8)}
			<p>
				For this alternative, list the other scene in
				<code>preloadScenes</code> on each hero. A menu link, breadcrumb or regular link to the same route
				uses the shared object’s centre. The room opens from the object on the way out and closes around
				its destination on the way back. A direct click starts at the point you picked. Links to a section
				on the destination page keep their anchor behaviour.
			</p>
			<p>
				Keep object IDs consistent across both heroes. Give repeated copies matching placement IDs
				to pair them individually. With both scenes open at the top of the page, the camera and
				shared objects ease into position as the new room appears around the selected object. Each
				shared model moves steadily between its two heights on screen, even as the lens or hero
				height changes. Back reverses the trip. Reduced motion skips the transition. Keep the
				destination accessible through ordinary navigation for visitors who see the poster instead
				of the interactive scene.
				<a href="/features/content-pages/#move-between-two-scenes">
					Watch the truck move between scenes →
				</a>
			</p>
			{@render source(5)}
			<p>
				Keep the scene ID, model URLs, camera and environment identical across routes. A ready
				preview can then move into the hero and return to the same visible card.
			</p>
			<a href="/features/content-pages/#scene-cards">Watch a scene card open →</a>
		</div>
	</Section>
	<Section section={topic('fallback', 'Fallback image')}>
		<div class="prose">
			<p>
				Supply <code>fallbackImage</code> and optionally <code>portraitFallbackImage</code>. Match
				the opening angle and leave room for the HTML title. The poster has no model link menu.
				Keyboard links and the optional scan appear when the live scene is ready. Keep a second
				route to each destination below the hero or in the main navigation.
			</p>
			<p>
				<code>overlayTone="light"</code> puts dark text on a light shade. <code>"dark"</code>
				reverses it. <code>"auto"</code> follows the theme. Choose <code>overlay="none"</code> to
				omit the open gradient. <code>titleVisibility="compact"</code> keeps the heading available to
				assistive technology and shows it visually in the collapsed header. The open title allows text
				selection. When the title becomes a return control, a tap scrolls to the top without selecting
				its text.
			</p>
		</div>
	</Section>
	<Section section={topic('performance', 'Performance')}>
		<div class="prose">
			<p>
				Start with a 1K HDR, simple scenery and baked shadows. Reuse the shared stage. The header
				clips the scene as it collapses and stops requesting frames when compact.
			</p>
			<a href="/docs/advanced/performance/">Measure a scene on your target device →</a>
		</div>
	</Section>
</DocPage>
