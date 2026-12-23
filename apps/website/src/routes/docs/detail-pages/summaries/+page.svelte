<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'svelte',
			code: '\u003cBrandStageShell {theme}>\n  {#snippet summary(context)}\u003cCustomSummary {...context} />{/snippet}\n  {@render children()}\n\u003c/BrandStageShell>\n'
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { createCatalogEndpointAction, type SpatialSummaryContext } from '@spatial-elements/sveltekit';\n  let { spatialElement, heading, address }: SpatialSummaryContext = $props();\n  const catalogEndpoint = createCatalogEndpointAction();\n\u003c/script>\n\n\u003cdiv class=\"custom-summary\">\n  \u003csvelte:element this={heading} use:catalogEndpoint={address('title')}\n    id={heading === 'h1' ? 'spatial-element-title' : undefined}\n    tabindex={heading === 'h1' ? -1 : undefined}>\n    {spatialElement.title}\n  \u003c/svelte:element>\n  \u003cp>Custom content for {spatialElement.title}.\u003c/p>\n\u003c/div>\n"
		},
		{
			language: 'svelte',
			code: `\u003cscript lang="ts">
  import { SpatialElementSummaryContent, type SpatialSummaryContext } from '@spatial-elements/sveltekit';
  let context: SpatialSummaryContext = $props();
  const sequence = $derived(context.model?.sequence);
\u003c/script>

<SpatialElementSummaryContent {...context}>
  {#snippet beforeAction()}
    {#if context.mode === 'detail' && sequence}
      <label>
        Building step {sequence.step} of {sequence.steps}
        <input type="range" min="1" max={sequence.steps} step="1"
          value={sequence.step} disabled={!sequence.ready}
          oninput={(event) => sequence?.setStep(event.currentTarget.valueAsNumber)} />
      </label>
    {/if}
  {/snippet}
</SpatialElementSummaryContent>`
		}
	];
</script>

<script lang="ts">
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<DocPage path="/docs/detail-pages/summaries/" showContentMenu>
	<Section section={topic('start-with-data', 'Default panel')}>
		<GuidePreview
			media="properties"
			href="/features/detail-pages/#properties-panel"
			label="Follow the quantity from carousel to detail"
		/>
		<div class="prose">
			<p>
				For a tool set, put the name, drive size and “View set contents” beside the model. Link that
				action to the parts list below.
			</p>
			<p>
				Use the default panel for links and text. A quantity field or price calculator needs a
				custom <code>summary</code> snippet.
			</p>
		</div>
	</Section>
	<Section section={topic('introduction', 'Custom content')}>
		<div class="prose">
			<p>
				Keep the quantity in one place so a visitor can change it in the carousel and continue on
				the product page.
			</p>
			<p>
				Register the summary on <code>BrandStageShell</code>. Give each product a stable ID to keep
				the correct instance across routes.
			</p>

			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
			<p>
				Use <a href="/docs/reference/types/#spatial-summary-context-mode">mode</a> to distinguish
				the carousel from the detail page. Render the
				<a href="/docs/reference/types/#spatial-summary-context-heading">heading</a>
				and controls inside the panel. The shell positions the frame and supplies
				<a href="/docs/reference/types/#spatial-summary-context-content-inset">contentInset</a>.
			</p>

			<p>
				For a logo or icon, keep <code>SpatialElementSummaryContent</code> and supply
				<code>leading</code>, <code>beforeAction</code> or <code>actionIcon</code>. In the
				<a href="/showcase/industrial/">Industrial showcase</a>, change the quantity in the carousel
				and open the product. The detail panel keeps that value.
			</p>

			<CodeBlock
				wrap
				code={examples[1].code}
				language={examples[1].language}
				highlighted={data.highlights[1]}
			/>
			<p>
				Create the action in the child under <a
					href="/docs/reference/components/#brand-stage-shell"
				>
					BrandStageShell
				</a> so it can read the endpoint context. Register only the roles your component renders.
			</p>
		</div>
	</Section>
	<Section section={topic('model-controls', 'Model controls')}>
		<div class="prose">
			<p>
				Set <code>modelSequence</code> on the object when the GLB has a sequence. Use the number of authored
				steps.
			</p>
			<p>
				Read <code>step</code>, <code>steps</code> and <code>ready</code> from
				<code>context.model.sequence</code>. Disable controls until ready. Call
				<code>setStep(number)</code> to move to a step. It rounds and clamps finite values and returns
				false when unavailable.
			</p>
			<CodeBlock
				wrap
				code={examples[2].code}
				language={examples[2].language}
				highlighted={data.highlights[2]}
			/>

			<p><a href="/showcase/playground/brick-police-maxi/">Build the Big Police Pickup Truck</a></p>
		</div>
	</Section>
	<Section section={topic('natural-height-and-responsive-content', 'Panel height')}>
		<div class="prose">
			<p><img src="/documentation/images/summary-columns.png" alt="" loading="lazy" /></p>

			<p>
				Let text wrap and the panel grow. A fixed height can clip a translation or an expanded
				option.
			</p>

			<p>
				Below 840px, carousel summaries collapse to a 40px or 66px title strip. Make purchase and
				configuration actions available on the detail page too.
			</p>
			<p>
				From M through 2XL, carousel and detail share a natural-height panel. The top arrow opens
				the detail page. Set <code>summary.sectionLink</code> for a separate link below the panel.
			</p>
			<p>Check layout after fonts and images load, especially if a price or status changes.</p>
		</div>
	</Section>
	<Section section={topic('ownership-and-transition-boundaries', 'Shared fields')}>
		<div class="prose">
			<p>
				On <a href="/docs/reference/components/#spatial-element-page">SpatialElementPage</a>, use
				<code>headerDetails</code>
				for price or quantity and <code>actionIcon</code> for the compact action. Keep shared values in
				the visitor’s layout, keyed by object ID.
			</p>
			<p>
				Give both copies of a field the same <code>data-spatial-element-header-field</code>, such as
				<code>quantity</code>. The header takes over when it covers the original field. The primary
				action does this automatically.
			</p>

			<p>
				<a href="/features/content-pages/#spatial-carousel-section">
					Compare the panel with its carousel version
				</a>
			</p>
		</div>
	</Section>
</DocPage>
