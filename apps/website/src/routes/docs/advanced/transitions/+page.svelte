<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'ts',
			code: "const readingItem = {\n  ...item,\n  href: `${item.href}#reading`,\n  targetPresentation: 'dock' as const\n};\n\nconst carouselItem = {\n  ...item,\n  summary: {\n    ...item.summary,\n    sectionLink: {\n      href: `${item.href}#reading`,\n      label: 'Read the details',\n      targetPresentation: 'dock' as const\n    }\n  }\n};\n"
		}
	];
</script>

<script lang="ts">
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<DocPage path="/docs/advanced/transitions/" showContentMenu>
	<Section section={topic('introduction', 'Match the endpoints')}>
		<div class="prose">
			<p>
				Start with an ordinary link between a visible product and its detail page. The shared stage
				can move a ready model while SvelteKit loads the destination.
			</p>
			<p>
				For experiments, add <code>?stagedNavigation=1</code> to the source URL. This enables early movement
				on prepared sources. The endpoint option below does not enable it alone.
			</p>
		</div>
	</Section>
	<Section section={topic('movement-holding-and-content', 'Timing')}>
		<div class="prose">
			<p><img src="/documentation/images/transition-phases.png" alt="" loading="lazy" /></p>

			<p>
				Watch where the model pauses when you slow down the network in the browser’s developer
				tools.
			</p>
			<ol>
				<li>
					<strong>Move.</strong> The selected model and panel move together as the collection fades.
				</li>
				<li>
					<strong>Hold.</strong> The model waits while SvelteKit loads the page and restores its scroll
					position.
				</li>
				<li>
					<strong>Reveal.</strong> The detail content appears. Try changing a quantity in the carousel
					first. The same field keeps its value on the detail page.
				</li>
			</ol>
			<p>
				If the pause is long, inspect the destination’s data request. Preloading that route can
				help.
			</p>
		</div>
	</Section>
	<Section section={topic('hero-and-compact-destinations', 'Docked destinations')}>
		<div class="prose">
			<p>
				Link to the product URL or <code>#overview</code> for the full model. On 3XL, the overview keeps
				the model on the left and the panel on the right.
			</p>
			<p>
				A fragment near the top or end of a short page may leave the overview visible. Let the
				destination settle first. If you know the header will be fully docked, declare that on the
				list item or carousel link.
			</p>

			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
			<p>
				The viewer checks the actual layout and releases the hold if the header cannot dock. On 3XL,
				the model stays on the left while the text moves into the right pane header.
			</p>
			<p>
				Only the surface, title and eyebrow move into the compact header. The rest fades. For custom
				markup, <a href="/docs/detail-pages/summaries/">register the summary roles</a>.
			</p>
		</div>
	</Section>
	<Section section={topic('interaction-and-fallback', 'Fallbacks')}>
		<div class="prose">
			<p>
				If the source is ambiguous or a clipped panel cannot transfer safely, the link opens
				normally. SvelteKit keeps its focus, scroll and history policies. Reduced motion skips the
				animation. Without WebGPU or JavaScript, follow the same links from the posters.
			</p>
		</div>
	</Section>
	<Section section={topic('what-timing-measurements-mean', 'Measure a transition')}>
		<div class="prose">
			<p>
				Measure click to first movement and click to usable destination separately. A fast first
				frame can hide a slow route load.
			</p>
		</div>
	</Section>
</DocPage>
