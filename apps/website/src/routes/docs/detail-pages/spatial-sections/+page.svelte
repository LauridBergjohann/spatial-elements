<script module lang="ts">
	export const examples = [
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { SpatialElementPage, SpatialFeatureSection, type SpatialSectionView } from \'@spatial-elements/sveltekit\';\n  let { data } = $props();\n  const view = { azimuth: 25, elevation: 45, focus: [0.2, 0.5, 0.5], zoom: 2 } satisfies SpatialSectionView;\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialFeatureSection id="head" title="The head" contentSide="right" {view}>\n    \u003ch2>Look closer\u003c/h2>\n    \u003cp>Combine any HTML, images, tables or existing content components here.\u003c/p>\n    \u003ca href="#materials">Continue to materials\u003c/a>\n  \u003c/SpatialFeatureSection>\n\u003c/SpatialElementPage>'
		},
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { SpatialElementPage, SpatialAssemblySection } from \'@spatial-elements/sveltekit\';\n  let { data } = $props();\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialAssemblySection id="assembly-instructions" title="Assembly instructions"\n    contentSide="right" view={{ azimuth: 35, elevation: 25 }}>\n    {#snippet children({ selectedStep, steps, active, ready })}\n      \u003ch2>Assembly instructions\u003c/h2>\n      \u003cp>Step {selectedStep} of {steps}\u003c/p>\n      \u003cp>Add your own explanation, images or step content here.\u003c/p>\n    {/snippet}\n  \u003c/SpatialAssemblySection>\n\u003c/SpatialElementPage>'
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { SpatialElementPage, SpatialInspectionSection,\n    type SpatialInspectionDefinition } from '@spatial-elements/sveltekit';\n  let { data } = $props();\n  // Export these coordinates and revision with your own verified model pair.\n  const inspection: SpatialInspectionDefinition = {\n    frameRevision: 'connector-model-v1',\n    items: [{ id: 'power', targetIds: ['power-socket'] }],\n    targets: [{ id: 'power-socket', region: {\n      center: [0.12, 0.04, 0.02], size: [0.02, 0.01, 0.01]\n    } }]\n  };\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialInspectionSection id=\"connections\" title=\"Connections\"\n    view={{ azimuth: 20, elevation: 25 }} {inspection}>\n    {#snippet children(state)}\n      \u003ch2>Connections\u003c/h2>\n      \u003cp>Power supply: terminals 18-19.\u003c/p>\n      \u003cbutton disabled={!state.active || !state.ready}\n        aria-pressed={state.selectedItemId === 'power'}\n        onpointerenter={() => state.setHoveredItem('power')}\n        onpointerleave={() => state.setHoveredItem(undefined)}\n        onfocus={() => state.setHoveredItem('power')}\n        onblur={() => state.setHoveredItem(undefined)}\n        onclick={() => state.selectItem(state.selectedItemId === 'power' ? undefined : 'power')}>\n        Power supply\n      \u003c/button>\n    {/snippet}\n  \u003c/SpatialInspectionSection>\n\u003c/SpatialElementPage>"
		}
	];
</script>

<script lang="ts">
	import WebsitePage from '#lib/WebsitePage.svelte';
	import { HeadingSection, Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<WebsitePage page={{ title: 'Spatial detail sections' }} showContentMenu>
	<HeadingSection
		section={{
			id: 'page-heading',
			title: 'Spatial detail sections',
			introduction:
				'Connect explanations, assembly steps and selectable parts to one shared 3D model.',
			headingLevel: 1,
			headingSize: 'l',
			background: { color: 'standard' }
		}}
	/>
	<Section
		section={{
			id: 'shared-contract',
			title: 'One stage, three section types',
			headline: 'One stage, three section types',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				Place these components inside <a href="/docs/detail-pages/structure/">
					<code>SpatialElementPage</code>
				</a>. Each registers a document anchor and an authored camera view on the existing stage.
				They share the product, renderer, navigation and responsive layout; adding a section does
				not create another canvas.
			</p>
			<ul>
				<li>
					<code>SpatialFeatureSection</code>: explain a feature, optionally connecting its heading
					to a model point.
				</li>
				<li>
					<code>SpatialAssemblySection</code>: explore the cumulative steps in an authored model
					sequence.
				</li>
				<li>
					<code>SpatialInspectionSection</code>: connect your HTML entries to selectable model
					regions or exact part surfaces.
				</li>
			</ul>
			<p>
				All three require a unique lowercase <code>id</code>, an accessible <code>title</code> and a
				<a href="/docs/reference/types/#spatial-section-view"><code>SpatialSectionView</code></a>.
				Set <code>contentSide="left"</code> or <code>"right"</code> (the default) for side-by-side
				flow layouts. Compact layouts stack content; 3XL integrates it in the right reading pane.
				Use <code>headingLevel</code> to match your visible heading. Only level 2 (the default) appears
				in the submenu; nested feature headings belong to their nearest h2.
			</p>
			<p>
				<code>view.azimuth</code> and <code>view.elevation</code> use degrees.
				<code>view.focus</code>
				uses fractions of the post-rotation product bounding box, with the centre at [0.5, 0.5, 0.5].
				<code>view.zoom</code> is magnification relative to the fitted overview. These are independent
				of screen pixels and keep the global fit and minimap reference intact.
			</p>
		</div>
	</Section>
	<Section
		section={{
			id: 'features',
			title: 'Feature sections',
			headline: 'Explain a feature',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-feature-section">
					<code>SpatialFeatureSection</code>
				</a> accepts unrestricted HTML/Svelte children: headings, paragraphs, photographs or your own
				components.
			</p>
			<CodeBlock {...examples[0]} highlighted={data.highlights[0]} />
			<p>
				Optionally pass <code>callout=&#123;&#123; anchor: [0.2, 0.8, 0.5] &#125;&#125;</code>. Its
				anchor uses fractions of the initial post-rotation bounding box and follows the model
				independently of <code>view.focus</code>. The line connects to the first h2-h6, or to a
				heading marked <code>data-spatial-callout-heading</code>. It renders behind panels. Omitting
				<code>callout</code> removes the line; the active panel still receives an accent outline. Only
				Feature sections provide this connector.
			</p>
			<p>
				Feature content keeps its natural height, including on phones. It is not subject to the
				capped Assembly and Inspection panel height.
			</p>
			<p>
				<a href="/showcase/workbench/zyklop-speed/">Explore the six Zyklop Speed features</a>. Their
				authored views are in <code>apps/website/src/lib/showcase/zyklopSplitSections.ts</code>.
			</p>
		</div>
	</Section>
	<Section
		section={{
			id: 'assembly',
			title: 'Assembly sections',
			headline: 'Explore a cumulative build',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-assembly-section">
					<code>SpatialAssemblySection</code>
				</a>
				uses the element's existing <code>modelSequence</code>. Each model representation must
				contain the authored <code>spatialSequenceStep</code> nodes for every step. Step k shows all parts
				present after completing step k; the runtime does not infer a building order from an arbitrary
				model.
			</p>
			<CodeBlock {...examples[1]} highlighted={data.highlights[1]} />
			<p>
				The children snippet receives <code>selectedStep</code>, <code>steps</code>,
				<code>active</code>, <code>ready</code> and <code>setStep(step)</code>. Built-in
				Previous/Next buttons and the integer slider share this state. Selection starts at the last
				step and is remembered for this section during the current page visit. Use
				<code>started</code> to distinguish the initial overview from the last guided step. The fullscreen
				toggle keeps the instructions and controls alongside the live model.
			</p>
			<p>
				For per-step highlights, pass an inspection definition as <code>parts</code>. Each entry of
				<code>assemblySteps</code>
				lists the individual target IDs introduced at that step. The first entry corresponds to step 1.
				Link a parts tray with <code>hoveredItemId</code>, <code>setHoveredItem(id)</code>,
				<code>selectedItemId</code> and <code>selectItem?.(id)</code>. Selecting a repeated part
				marks just its new placements. Changing the step clears the selection.
			</p>
			<p>
				Fokus on new parts softens previous steps while keeping new parts in their original
				materials. Choose Full Material to see the assembled colours without changing the camera.
				The overview follows the last step. Localize the switch with
				<code>controls.stepFocus</code> and <code>controls.fullMaterial</code>.
			</p>
			<p>
				Entering blends the complete product into the selected build; leaving for another spatial
				section restores the complete product. Wipe and controls use one progress value. Precise
				scrolling controls the fade directly; large wheel deltas have a bounded content transition
				so they cannot skip its visible motion. After scrolling stops, an already-started fade
				finishes in the travel direction. The camera and document do not continue moving. If this is
				the last spatial section, its selected build remains active through following ordinary
				content.
			</p>
			<p>
				Controls are bounded by their section and stay sticky where space allows. Manual rotation,
				pan and zoom survive step changes. Extra zoom moves the controls and panel towards the
				viewer, blurs them and fades them out. The normal header preview shows the full product;
				when it becomes a minimap it blends into the main model's effective build.
			</p>
			<p>
				<a href="/showcase/playground/brick-police-micro/#assembly-instructions">
					Try the Micro assembly instructions
				</a>. Without a usable sequence or enhanced 3D, keep your explanation readable; step
				controls are unavailable.
			</p>
		</div>
	</Section>
	<Section
		section={{
			id: 'inspection',
			title: 'Inspection sections',
			headline: 'Connect entries to model parts',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-inspection-section">
					<code>SpatialInspectionSection</code>
				</a>
				takes an <code>inspection</code> definition and an unrestricted children snippet. The following
				region coordinates are illustrative: replace them with measurements exported for your actual assets.
			</p>
			<CodeBlock {...examples[2]} highlighted={data.highlights[2]} />
			<p>
				<code>frameRevision</code> identifies the verified asset-pair coordinate frame. Each item
				has a stable <code>id</code> and one or more <code>targetIds</code>; every target belongs to
				exactly one item. A region target uses <code>center</code> and positive <code>size</code> in
				canonical model units, before stage rotation and fit. These are not the normalized
				coordinates used by <code>view.focus</code> or a feature callout.
			</p>
			<p>
				For exact contours use targets with <code>surface: true</code> and a <code>geometry</code> resource
				containing a URL and SHA-256 digest. The versioned compressed surface resource must contain the
				corresponding target IDs and agree with the verified model pair. It loads when the inspection
				becomes active. Do not reuse stale coordinates or surface metadata after changing an asset.
			</p>
			<p>
				The snippet receives <code>active</code>, <code>ready</code>, <code>hoveredItemId</code>,
				<code>hoveredTargetId</code>, <code>selectedItemId</code>,
				<code>modelSelectionRevision</code>, <code>setHoveredItem(id?)</code> and
				<code>selectItem(id?)</code>. Hover/focus previews an item; selection persists while leaving
				and returning to the section. Only an active, ready inspection accepts picks.
				<code>selectItem(undefined)</code>
				clears selection; implement toggling as shown above. Use native buttons and
				<code>aria-pressed</code>, and keep descriptive content readable when interaction is
				unavailable.
			</p>
			<p>
				Hover or keyboard focus previews a part with a thin outline. Select a part for a stronger
				outline and a tint on its visible surfaces. Dashes locate hidden sections of the selection
				and fully hidden panel previews. The outline adapts to local contrast using the existing
				accent. Select again, tap empty space or press Escape to clear.
			</p>
			<p>
				The table in the showcase is application content, not a required built-in table. It
				initially shows a viewport-sized subset, offers Show all/Show less and scrolls inside the
				panel. To reproduce it, react to <code>modelSelectionRevision</code>, expand when the picked
				item is outside the subset, then scroll the table container to that row. Avoid scrolling the
				entire page or moving keyboard focus. See
				<code>apps/website/src/lib/showcase/InspectionTable.svelte</code> for the complete implementation.
			</p>
			<p>
				<a href="/showcase/industrial/wurm-asv101/#connections">Try connection regions on ASV101</a>
				or
				<a href="/showcase/playground/brick-police-maxi/#parts-list">
					inspect exact brick surfaces in the Maxi parts list
				</a>.
			</p>
		</div>
	</Section>
	<Section
		section={{
			id: 'motion-and-layout',
			title: 'Motion and layout',
			headline: 'Keep one connected product story',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				Pose and framing follow the same document scroll position with easeInOutQuad. Fast
				navigation targets the visible destination without replaying intermediate sections. Only
				Assembly content can finish after a scroll pause. The active panel uses an accent outline,
				or a left accent edge in 3XL. Its Assembly highlight also follows the visible
				build/controls, so it disappears after they fade out even if the submenu still names that
				reading section.
			</p>
			<p>
				Assembly and Inspection panels fit the reading viewport below the docked header in flow
				layouts. XS/S reserve a model area above their bounded panel, letting model and
				controls/list remain available together. In 3XL, content remains in the reading pane and
				section height may grow naturally; the model stays on the left. Feature panels retain
				natural height.
			</p>
			<p>
				Ordinary wheel and touch gestures scroll the document, or a scrollable panel under the
				pointer. Touching the model rotates it; Ctrl + wheel (also Command + wheel on macOS), pinch
				and double-click zoom it. Reduced-motion preferences bypass the additional content
				animation. With no WebGPU, HTML, headings and anchor navigation remain available alongside
				the poster.
			</p>
			<p>
				<code>SpatialFeatureSection</code> replaces the pre-release <code>SpatialSplitSection</code>
				export. See
				<a href="/docs/detail-pages/responsive-layout/">scrolling and ultrawide layouts</a>
				and <a href="/docs/detail-pages/accessibility/">fallback and accessibility</a> for page-wide behaviour.
			</p>
		</div>
	</Section>
</WebsitePage>
