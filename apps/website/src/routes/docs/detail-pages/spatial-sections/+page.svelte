<script module lang="ts">
	export const examples = [
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { SpatialElementPage, SpatialFeatureSection, type SpatialSectionView } from \'@spatial-elements/sveltekit\';\n  let { data } = $props();\n  const view = { azimuth: 25, elevation: 45, focus: [0.2, 0.5, 0.5], zoom: 2 } satisfies SpatialSectionView;\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialFeatureSection id="head" title="Socket release" contentSide="right" {view}>\n    \u003ch2>Socket release\u003c/h2>\n    \u003cp>Press the button on the head to release the socket.\u003c/p>\n  \u003c/SpatialFeatureSection>\n\u003c/SpatialElementPage>'
		},
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import { SpatialElementPage, SpatialAssemblySection } from \'@spatial-elements/sveltekit\';\n  let { data } = $props();\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialAssemblySection id="assembly-instructions" title="Assembly instructions"\n    contentSide="right" view={{ azimuth: 35, elevation: 25 }}>\n    {#snippet children({ selectedStep, steps, active, ready })}\n      \u003ch2>Assembly instructions\u003c/h2>\n      \u003cp>Step {selectedStep} of {steps}\u003c/p>\n      \u003cp>{#if ready && active}Turn the model to check the fit.{/if}\u003c/p>\n    {/snippet}\n  \u003c/SpatialAssemblySection>\n\u003c/SpatialElementPage>'
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { SpatialElementPage, SpatialInspectionSection,\n    type SpatialInspectionDefinition } from '@spatial-elements/sveltekit';\n  let { data } = $props();\n  // Export these coordinates and revision with your own verified model pair.\n  const inspection: SpatialInspectionDefinition = {\n    frameRevision: 'connector-model-v1',\n    items: [{ id: 'power', targetIds: ['power-socket'] }],\n    targets: [{ id: 'power-socket', region: {\n      center: [0.12, 0.04, 0.02], size: [0.02, 0.01, 0.01]\n    } }]\n  };\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSpatialInspectionSection id=\"connections\" title=\"Connections\"\n    view={{ azimuth: 20, elevation: 25 }} {inspection}>\n    {#snippet children(state)}\n      \u003ch2>Connections\u003c/h2>\n      \u003cp>Power supply: terminals 18-19.\u003c/p>\n      \u003cbutton disabled={!state.active || !state.ready}\n        aria-pressed={state.selectedItemId === 'power'}\n        onpointerenter={() => state.setHoveredItem('power')}\n        onpointerleave={() => state.setHoveredItem(undefined)}\n        onfocus={() => state.setHoveredItem('power')}\n        onblur={() => state.setHoveredItem(undefined)}\n        onclick={() => state.selectItem(state.selectedItemId === 'power' ? undefined : 'power')}>\n        Power supply\n      \u003c/button>\n    {/snippet}\n  \u003c/SpatialInspectionSection>\n\u003c/SpatialElementPage>"
		}
	];
</script>

<script lang="ts">
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<DocPage path="/docs/detail-pages/spatial-sections/" showContentMenu>
	<Section section={topic('shared-contract', 'Choose a section')}>
		<div class="prose">
			<p>
				In a ratchet manual you might point out the release button, show how to attach the socket,
				then list the parts. Put the relevant sections inside <code>SpatialElementPage</code>. Each
				moves the same model into view.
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
				Give each section a unique lowercase <code>id</code>, a <code>title</code> and a
				<code>view</code>. Use level 2 for submenu entries or
				<code>headingLevel=&#123;3&#125;</code> for a feature under an existing heading.
			</p>
			<p>
				<code>contentSide="left"</code> moves the panel from the right to the left when there’s room.
				Smaller layouts stack the panel and model. In 3XL the panel joins the reading pane.
			</p>
			<p>
				Set <code>azimuth</code> and <code>elevation</code> in degrees. The centre of the rotated
				model is <code>focus: [0.5, 0.5, 0.5]</code>. Decrease the first number to look further
				left. A <code>zoom</code> of 2 doubles the fitted size.
			</p>
		</div>
	</Section>
	<Section section={topic('features', 'Features')}>
		<GuidePreview
			media="guided-features"
			href="/features/detail-pages/#spatial-feature-sections"
			label="Follow a feature as you scroll"
		/>
		<div class="prose">
			<p>
				The release button sits near the head of the tool. Frame it with <code>view</code>, then
				explain what pressing it does.
			</p>
			<CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
			<p>
				To draw a line to the button, add <code>
					callout=&#123;&#123; anchor: [0.2, 0.8, 0.5] &#125;&#125;
				</code>. The anchor stays on the part as the camera moves. The other end attaches to the
				first heading or the one marked <code>data-spatial-callout-heading</code>.
			</p>

			<p><a href="/showcase/workbench/zyklop-speed/">Try the ratchet features</a></p>
		</div>
	</Section>
	<Section section={topic('assembly', 'Assembly')}>
		<GuidePreview
			media="part-focus"
			href="/features/detail-pages/#focus-on-new-parts"
			label="Compare step focus on and off"
		/>
		<div class="prose">
			<p>
				Author the installation order in both GLBs. For each step, the <code>
					spatialSequenceStep
				</code>
				node contains the entire build up to that point. Set <code>modelSequence</code> on the element
				to match the number of steps.
			</p>
			<CodeBlock wrap {...examples[1]} highlighted={data.highlights[1]} />
			<p>
				While assembly is active, use Left and Right to move through the build. From the assembled
				overview, Right starts at step 1 and Left shows the final step. The arrow keys, slider and
				buttons update <code>selectedStep</code>. Use <code>setStep(step)</code> for a custom
				control and disable it until <code>ready</code>. Check <code>started</code> to tell the initial
				overview from the last guided step.
			</p>
			<p>
				To highlight parts, pass an inspection definition as <code>parts</code>. The first entry in
				<code>assemblySteps</code> names the targets added in step 1. List only the new placements at
				each step.
			</p>
			<p>
				Wire the tray to <code>hoveredItemId</code>, <code>setHoveredItem(id)</code>,
				<code>selectedItemId</code>
				and <code>selectItem?.(id)</code>. Changing steps clears the selection.
			</p>
			<p>
				“Focus on new parts” softens earlier steps. Turn it off to check how the new pieces fit into
				the build.
			</p>
			<p>Switching sections keeps the current step. The final overview shows the complete build.</p>
			<p>
				<a href="/features/detail-pages/#leave-and-resume-a-build">
					Leave a build and return to it
				</a>
			</p>
			<p>
				<a href="/showcase/playground/brick-police-micro/">Build the Small Police Pickup Truck</a>.
				Include a printable manual or text instructions for readers who can’t run the 3D sequence.
			</p>
		</div>
	</Section>
	<Section section={topic('inspection', 'Inspection')}>
		<GuidePreview
			media="part-outlines"
			href="/features/detail-pages/#outlines-and-hidden-parts"
			label="Find a hidden tow hitch"
		/>
		<div class="prose">
			<p>
				Here a single button selects a power socket. Replace the sample coordinates with the
				socket’s measured centre and size in your model.
			</p>
			<CodeBlock wrap {...examples[2]} highlighted={data.highlights[2]} />
			<p>
				Use model units for <code>region.center</code> and <code>region.size</code> before rotation
				or fitting. Record that coordinate system in <code>frameRevision</code>. A row can point to
				several targets, but each target belongs to just one row.
			</p>
			<p>
				For contours that follow the mesh, use <code>surface: true</code> and supply the versioned geometry
				resource with its URL and digest. Regenerate that resource when the models change. Check that
				its target IDs still match the list.
			</p>
			<p>
				When <code>active</code> and <code>ready</code> are true, clicking the model updates
				<code>selectedItemId</code>. Set <code>aria-pressed</code> from that ID so the list reflects
				the pick. Call <code>selectItem(undefined)</code> to clear it. The row text should stay readable
				even if picking is unavailable.
			</p>
			<p>
				Hover previews the whole outline, including hidden edges. Select to keep the part
				highlighted after the pointer leaves.
			</p>
			<p>
				On XS and S layouts, the model and inspection panel each get half of the available height.
				The same split applies in fullscreen. From M upwards, a side-by-side inspection gets an
				extra grid column for the parts list. In the fixed 3XL pane it uses the full pane width.
				Give long lists their own scroll area so the model stays in view.
			</p>

			<p>
				<a href="/showcase/industrial/wurm-asv101/#connections">Try connection regions on ASV101</a>
				or
				<a href="/showcase/playground/brick-police-maxi/#parts-list">
					inspect the parts of the Big Police Pickup Truck
				</a>.
			</p>
		</div>
	</Section>
	<Section section={topic('motion-and-layout', 'Scrolling between sections')}>
		<div class="prose">
			<p>
				Keep a short heading above each panel. Use a section link such as <code>#connections</code> to
				test how the camera settles when someone opens a deep link.
			</p>
			<p>
				Use fullscreen for long builds and parts lists. Check that the part controls stay within
				reach after turning the device.
			</p>
			<p>Test that a vertical swipe over a collapsed panel can still scroll past the section.</p>
		</div>
	</Section>
</DocPage>
