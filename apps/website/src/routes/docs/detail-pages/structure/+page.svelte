<script module lang="ts">
	export const examples = [
		{
			language: 'ts',
			code: "import { error } from '@sveltejs/kit';\nimport { findSpatialElement } from '@spatial-elements/sveltekit';\nimport { elements } from '#lib/elements.ts';\nimport type { PageLoad } from './$types';\n\nexport const load: PageLoad = ({ params }) => {\n  const element = findSpatialElement(elements, params.id);\n  if (!element) error(404, 'Element not found');\n  return { element };\n};"
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { SpatialElementPage, Section } from '@spatial-elements/sveltekit';\n  let { data } = $props();\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSection section={{ id: 'story', title: 'The story', headline: 'A closer look', background: { color: 'standard' } }}>\n    \u003cp>Explain what makes this object useful or interesting.\u003c/p>\n  \u003c/Section>\n  \u003cSection section={{ id: 'materials', title: 'Materials', headline: 'Made to last', background: { color: 'muted' } }}>\n    \u003cp>Add materials, images or other ordinary content.\u003c/p>\n  \u003c/Section>\n\u003c/SpatialElementPage>"
		},
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { SpatialElementPage, SpatialFeatureSection, type SpatialSectionView } from \'@spatial-elements/sveltekit\';\n  let { data } = $props();\n  const view = { azimuth: 25, elevation: 45, focus: [0.2, 0.5, 0.5], zoom: 2 } satisfies SpatialSectionView;\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialFeatureSection id="head" title="The head" contentSide="right" {view}>\n    \u003ch2>Look closer\u003c/h2>\n    \u003cp>Combine any HTML, images, tables or existing content components here.\u003c/p>\n    \u003ca href="#materials">Continue to materials\u003c/a>\n  \u003c/SpatialFeatureSection>\n\u003c/SpatialElementPage>'
		},
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { SpatialElementPage, SpatialAssemblySection } from \'@spatial-elements/sveltekit\';\n  let { data } = $props();\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialAssemblySection id="assembly-instructions" title="Assembly instructions"\n    contentSide="right" view={{ azimuth: 35, elevation: 25 }}>\n    {#snippet children({ selectedStep, steps, active, ready })}\n      \u003ch2>Assembly instructions\u003c/h2>\n      \u003cp>Step {selectedStep} of {steps}\u003c/p>\n      \u003cp>Add your own explanation, images or step content here.\u003c/p>\n    {/snippet}\n  \u003c/SpatialAssemblySection>\n\u003c/SpatialElementPage>'
		}
	];
</script>

<script lang="ts">
	import WebsitePage from '#lib/WebsitePage.svelte';
	import { HeadingSection, Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<WebsitePage page={{ title: 'Detail structure and sections' }} showContentMenu>
	<HeadingSection
		section={{
			id: 'page-heading',
			title: 'Detail structure and sections',
			introduction:
				'Resolve one element in the route and compose its story with Section components.',
			headingLevel: 1,
			headingSize: 'l',
			background: { color: 'standard' }
		}}
	/>
	<Section
		section={{
			id: 'route-data',
			title: 'Load one element',
			headline: 'Load one element',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				Create a route such as <code>src/routes/studio/elements/[id]/</code>. It must match the
				prefix you passed to
				<a href="/docs/reference/types/#spatial-list-item"><code>getSpatialListItems</code></a>.
				Resolve the element in the route's load function and return a 404 when the ID is unknown.
			</p>
			<CodeBlock {...examples[0]} highlighted={data.highlights[0]} />
			<p>
				Only the selected element belongs in this route's data. The shared layout still owns the
				stage and theme.
			</p>
		</div>
	</Section><Section
		section={{
			id: 'detail-component',
			title: 'Compose the detail page',
			headline: 'Compose the detail page',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-element-page">
					<code>SpatialElementPage</code>
				</a>
				supplies the main area, model view, summary, media selector and section navigation. Add your content
				as children. The spatial
				<a href="/docs/reference/components/#section"><code>Section</code></a> automatically registers
				its anchor and title with the page navigation.
			</p>
			<CodeBlock {...examples[1]} highlighted={data.highlights[1]} />
			<p>
				Choose meaningful, unique <a
					href="/docs/reference/types/#spatial-element-section-definition-id"
				>
					<code>section.id</code>
				</a>
				values. Keep
				<a href="/docs/reference/types/#spatial-element-section-definition-title">
					<code>section.title</code>
				</a>
				short for the navigation, and use
				<a href="/docs/reference/types/#spatial-element-section-definition-headline">
					<code>section.headline</code>
				</a>
				for the visible heading. A normal link to <code>#materials</code> can open that part of the story.
			</p>
		</div>
	</Section><Section
		section={{
			id: 'summary-and-content',
			title: 'Give each area a purpose',
			headline: 'Give each area a purpose',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				The summary gives visitors the essential information and main action. The sections explain
				the object in depth: materials, photographs, specifications or a story. Avoid putting the
				entire article into the summary panel.
			</p>
			<p>
				Use <a href="/docs/reference/components/#spatial-element-page-header-details">
					<code>headerDetails</code>
				</a>
				for compact controls needed in a docked header, and
				<a href="/docs/reference/components/#spatial-element-page-action-icon">
					<code>actionIcon</code>
				</a> to supply its action icon. The next chapter explains how those controls relate to a shared
				custom summary.
			</p>
			<p>
				<a href="/showcase/consumer/logitech-brio-500/">Follow the section links on Brio 500 →</a>
			</p>
		</div>
	</Section>
	<Section
		section={{
			id: 'split-sections',
			title: 'Spatial feature sections',
			headline: 'Connect a detail to its explanation',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-feature-section">
					<code>SpatialFeatureSection</code>
				</a>
				belongs inside <code>SpatialElementPage</code>. It registers an anchor and a camera view on
				the existing stage; it creates no additional renderer or model.
			</p>
			<CodeBlock {...examples[2]} highlighted={data.highlights[2]} />
			<p>
				<code>id</code> is a unique lowercase anchor, <code>title</code> labels the section and menu
				at <code>headingLevel={2}</code> (the default). Use level 3 for subfeatures; only h2
				sections appear in the submenu. <code>contentSide</code> is left or right (default right),
				<code>view</code>
				is a
				<a href="/docs/reference/types/#spatial-section-view"><code>SpatialSectionView</code></a>,
				and the children snippet accepts arbitrary content.
			</p>
			<p>
				Angles use the existing camera convention in degrees. <code>focus</code> is a fraction of
				the post-rotation product bounding box (the centre is [0.5, 0.5, 0.5]). <code>zoom</code> is a
				positive magnification relative to the fitted overview. These are independent of screen pixels.
				The global product centre and minimap reference stay unchanged.
			</p>
			<p>
				Optionally set <code>callout=&#123;&#123; anchor: [0.2, 0.8, 0.5] &#125;&#125;</code> to
				connect a fixed model point to the panel heading. The anchor uses fractions of the initial
				post-rotation bounding box, independently of <code>view.focus</code>. The point follows
				model and camera movement. The line and accent outline fade with scrolling; 3XL highlights
				only the left edge. Omit
				<code>callout</code> to disable both. The first h2?h6 is used, or mark another heading with
				<code>data-spatial-callout-heading</code>. Without WebGPU the content remains readable
				without a line.
			</p>
			<p>
				XS/S stack the model above natural-height content. Wider flow layouts place content on the
				chosen side. The actual 3XL split composition keeps the model on the left and integrates
				content into the existing right pane. A short viewport uses the existing flow fallback.
				Media can change the section height; content is never put into an additional text scroller.
			</p>
			<p>
				The model reaches each pose when its split section is centred in the reading region. Cubic
				easing slows the movement near each pose without a stationary scroll interval. Scrolling
				onward immediately moves towards the next pose; after the last split section, the pose stays
				in place. Ordinary sections do not reset it. Anchor links animate directly from the visible
				pose to their destination, skipping intermediate poses. No DOM focus is moved.
			</p>
			<p>
				Manual movement takes over immediately and persists when input ends. Only a changed document
				scroll position resumes the story, starting at that visible manual view. In the
				introduction, the current view stays in place until the first split section enters the
				reading region, then approaches its pose directly. Ctrl + wheel zooms anywhere on the detail
				page; ordinary wheel always scrolls, including fullscreen. A section close-up keeps its
				explanation visible. Additional manual zoom uses a persistent relative distance reference to
				clear UI; scrolling restores the content within 160 pixels.
			</p>
			<p>
				<a href="/showcase/workbench/zyklop-speed/">Explore all six Zyklop Speed views</a>. Their
				source values live in <code>apps/website/src/lib/showcase/zyklopSplitSections.ts</code>.
			</p>
		</div>
	</Section>
	<Section
		section={{
			id: 'assembly-sections',
			title: 'Assembly instructions',
			headline: 'Explore a build step by step',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-assembly-section">
					<code>SpatialAssemblySection</code>
				</a>
				shares the feature section's responsive layout and uses the detail product's existing
				<code>modelSequence</code>. Each model representation must contain the authored
				<code>spatialSequenceStep</code> nodes for every step. Step k shows the cumulative state after
				completing step k.
			</p>
			<CodeBlock {...examples[3]} highlighted={data.highlights[3]} />
			<p>
				Supply a unique <code>id</code>, an accessible <code>title</code>, a
				<code>SpatialSectionView</code>, optional <code>contentSide</code> and
				<code>headingLevel</code>. The free children snippet receives <code>selectedStep</code>,
				<code>steps</code>, <code>active</code>, <code>ready</code> and <code>setStep(step)</code>.
				Built-in native buttons and an integer slider share this selection; no fixed text or image
				structure is required.
			</p>
			<p>
				The remembered selection starts at the final step for this section and page visit. It
				changes only through intentional step controls. Mounting the section does not alter the
				product. The central reading focus activates its bounded controls. If this is the last
				spatial section, its selected build and pose remain visible through the following ordinary
				sections. If another spatial section follows, the outgoing build fades back to the full
				product. Returning restores the remembered step. Resizing and fragment navigation preserve
				selection. Reloading starts a new visit.
			</p>
			<p>
				Step changes only affect part visibility, so manual rotation, pan and zoom are retained. The
				base <code>view</code> participates in the existing scroll camera timeline. There is no automatic
				per-step camera reset or per-brick movement.
			</p>
			<p>
				The ordinary 3D header preview always shows the complete product. During manual zoom the
				same preview morphs into a minimap that matches the main model's effective step, including
				its blur source. Zooming out restores the complete preview while the main model stays at the
				selected step. Complete-model bounds and fit references stay fixed.
			</p>
			<p>
				Link to <code>#assembly-instructions</code> on the detail page. In cards or carousels, use the
				product detail URL followed by that fragment. The link never resets the step. Controls move towards
				the viewer, blur and fade with the other content during zoom. Zooming out restores them. When
				3D is unavailable, the poster and free content remain readable with disabled step controls.
			</p>
			<p>
				<code>SpatialFeatureSection</code> replaces the pre-release <code>SpatialSplitSection</code>
				export. All three public spatial sections share one internal layout.
			</p>
			<h3>Connect HTML entries to model regions</h3>
			<p>
				<code>SpatialInspectionSection</code> accepts an <code>inspection</code> definition with
				<code>frameRevision</code>, <code>items</code> and <code>targets</code>. Each item has a
				stable
				<code>id</code> and one or more <code>targetIds</code>. Each target has its own stable ID
				and a <code>region</code> with <code>center</code> and <code>size</code> in canonical asset-pair
				units, before the stage's model rotation and fit. Every target belongs to exactly one item.
			</p>
			<p>
				The unrestricted content snippet receives <code>active</code>, <code>ready</code>,
				<code>hoveredItemId</code>, <code>hoveredTargetId</code>, <code>selectedItemId</code>,
				<code>setHoveredItem(id?)</code> and <code>selectItem(id?)</code>. Use buttons with
				<code>aria-pressed</code> for selection. Hover and focus preview an item; selecting it retains
				the choice until explicitly cleared. Neither action moves the camera.
			</p>
			<p>
				Only the active inspection accepts input. Leaving clears hover and markers while retaining
				the selected item for return during this page visit. Keep descriptions readable while 3D is
				loading or unavailable. The pilot highlights defined connection regions; exact part contours
				and individual brick instances require semantic asset preparation.
			</p>
			<p><a href="/showcase/industrial/wurm-asv101/#connections">Try the ASV101 connections</a></p>
			<p>
				<a href="/showcase/playground/brick-police-micro/#assembly-instructions">
					Try the Micro assembly instructions
				</a>
			</p>
		</div>
	</Section>
</WebsitePage>
