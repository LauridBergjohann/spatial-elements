<script lang="ts">
	import { CodeBlock } from '@page-sections/svelte';
	let existing = $state(true);
	let task = $state<keyof typeof tasks>('detail');
	let route = $state('');
	let model = $state('');
	let goal = $state('');
	const tasks = {
		detail: [
			'Product detail page',
			'/products/lamp/',
			'Let visitors turn the lamp to find its switch and add it to the cart.',
			'Use SpatialElementPage. Reuse the product loader, price formatting and cart logic if present.'
		],
		grid: [
			'Product grid',
			'/products/',
			'Let a visitor rotate each lamp and open the correct product page.',
			'Use SpatialCardGridSection inside ContentPage. Derive cards from the same data as the detail pages. Preserve existing links and filters.'
		],
		hero: [
			'Interactive hero',
			'/collection/',
			'Open a collection with a room scene. Only the lamps should link to product pages.',
			'Place SpatialHeroSection first inside ContentPage. Keep ordinary links to the products below the scene.'
		],
		inspection: [
			'Parts list',
			'/products/lamp/#parts',
			'Select the shade in the parts list and highlight it in the model. Select the base in 3D and highlight its row.',
			'Use SpatialInspectionSection on the detail page. Map item IDs to regions or surface targets from the model. Ask for the model revision and measured coordinates before wiring up selection.'
		]
	} as const;
	const target = $derived(tasks[task]);
	const example = $derived(
		task === 'detail' && !existing
			? 'Show the lamp in 3D with a link back to the collection.'
			: target[2]
	);
	const brief = $derived(
		[
			existing
				? 'Work in this SvelteKit project. First inspect its routes, layout, package versions and one similar page. Keep existing navigation, styles and data sources.'
				: 'Create a minimal SvelteKit app with TypeScript in an empty folder. Follow the setup at https://spatial-elements.bergjohann.com/docs/getting-started/diy/ and verify the installed package versions.',
			'Page: ' + (route.trim() || target[1]),
			'Goal: ' + (goal.trim() || example),
			model.trim()
				? 'Available files and data: ' + model.trim()
				: 'Ask me for missing models, lighting, poster images or data. Do not invent file paths.',
			target[3],
			'Keep one BrandStageShell in the shared layout. Check props against the installed @spatial-elements/sveltekit types. See https://spatial-elements.bergjohann.com/docs/reference/components/',
			'Keep unrelated routes unchanged.',
			'Run checks and build. Test the direct URL at phone and desktop widths, keyboard navigation and the poster without WebGPU. Report results and gaps.'
		].join('\n\n')
	);
</script>

<div class="brief">
	<div class="fields">
		<label>
			Starting point
			<select bind:value={existing}>
				<option value={true}>Existing SvelteKit project</option><option value={false}>
					Empty folder
				</option>
			</select>
		</label>
		<label>
			What are you building?
			<select bind:value={task}>
				{#each Object.entries(tasks) as [id, item]}<option value={id}>{item[0]}</option>{/each}
			</select>
		</label>
		<label>Page URL<input bind:value={route} placeholder={target[1]} /></label>
		<label>
			Files and data<textarea
				rows="3"
				bind:value={model}
				placeholder="static/lamp.glb, static/studio.hdr, static/lamp.webp, src/lib/products.ts"
			></textarea>
		</label>
		<label>
			What should a visitor be able to do?<textarea rows="4" bind:value={goal} placeholder={example}
			></textarea>
		</label>
		<small>Only include paths or URLs your agent can read. The text stays on this page.</small>
	</div>
	<div class="prompt"><CodeBlock code={brief} language="text" label="Project brief" wrap /></div>
</div>

<style>
	.brief {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		gap: var(--ps-grid-gap);
		align-items: start;
	}
	.fields {
		display: grid;
		gap: 1rem;
	}
	label {
		display: grid;
		gap: 0.45rem;
		min-width: 0;
		font-weight: 600;
		color: var(--ps-ink);
	}
	input,
	select,
	textarea {
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		font: inherit;
		font-weight: 400;
		padding: 0.65rem;
		border: 1px solid var(--ps-border);
		border-radius: var(--ps-radius);
		color: var(--ps-ink);
		background: var(--ps-section-standard);
	}
	textarea {
		resize: vertical;
		line-height: 1.45;
	}
	.prompt :global(.ps-code-block) {
		margin: 0;
	}
	small {
		line-height: 1.45;
	}
	@container (max-width:50rem) {
		.brief {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
