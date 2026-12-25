<script lang="ts">
	import {
		SpatialCardGridSection,
		SpatialCarouselSection,
		SpatialHeroSection,
		type SpatialHeroContentAlignment,
		type SpatialHeroContentVerticalAlignment,
		type SpatialCardSize,
		type CardMediaAspect,
		type SurfaceTone
	} from '@spatial-elements/sveltekit';
	import { Section } from '@page-sections/svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import LiveCode from '#lib/LiveCode.svelte';
	import { overview } from '#lib/forms.ts';
	import { segmentHero } from '#lib/showcase/segmentHeroes.ts';

	const desk = segmentHero('consumer');
	let horizontal = $state<SpatialHeroContentAlignment | ''>('left');
	let vertical = $state<SpatialHeroContentVerticalAlignment | ''>('center');
	let showBreadcrumbs = $state(true);
	let scrollHeader = $state(true);
	let view = $state('grid');
	let cardSize = $state<SpatialCardSize>('m');
	let cardTone = $state<SurfaceTone>('muted');
	let mediaAspect = $state<CardMediaAspect>('3/2');
	let surface = $state<'standard' | 'muted' | 'transparent'>('standard');
	let backgroundSize = $state<'standard' | 'full'>('standard');
	const source = $derived(
		view === 'grid'
			? '<SpatialCardGridSection\n  section={{ id: "collection-grid", title: "Collection", background: { color: "' +
					surface +
					'", size: "' +
					backgroundSize +
					'" } }}\n  list={items}\n  cardSize="' +
					cardSize +
					'"\n  cardTone="' +
					cardTone +
					'"\n  mediaAspect="' +
					mediaAspect +
					'"\n/>'
			: '<SpatialCarouselSection\n  section={{ id: "collection-carousel", title: "Collection", background: { color: "' +
					surface +
					'", size: "' +
					backgroundSize +
					'" } }}\n  list={items}\n/>'
	);
	function reset() {
		horizontal = 'left';
		vertical = 'center';
		showBreadcrumbs = true;
		scrollHeader = true;
		view = 'grid';
		cardSize = 'm';
		cardTone = 'muted';
		mediaAspect = '3/2';
		surface = 'standard';
		backgroundSize = 'standard';
	}
</script>

<DocPage path="/docs/sections/playground/" showContentMenu hdr={desk.environment.hdr!}>
	{#snippet heading(id, title)}
		<SpatialHeroSection
			{...desk}
			section={{ id, title, headingLevel: 1 }}
			eyebrow="INTERACTIVE EXAMPLE"
			description="Choose where the text sits on the desk. Scroll to follow the title into the header and try a different layout for the collection below."
			contentAlignment={horizontal || undefined}
			contentVerticalAlignment={vertical || undefined}
			{showBreadcrumbs}
			{scrollHeader}
			scrollIndicatorLabel="Explore the settings"
			highlight
		>
			{#snippet actions()}
				<a class="settings-link" href="#settings">Try the controls ↓</a>
			{/snippet}
		</SpatialHeroSection>
	{/snippet}
	<Section section={topic('settings', 'Settings')}>
		<div class="controls">
			<label>
				Horizontal
				<select bind:value={horizontal}>
					<option value="">Unset</option>
					<option value="left">Left</option>
					<option value="center">Center</option>
					<option value="right">Right</option>
				</select>
			</label>
			<label>
				Vertical
				<select bind:value={vertical}>
					<option value="">Unset</option>
					<option value="top">Top</option>
					<option value="center">Center</option>
					<option value="bottom">Bottom</option>
				</select>
			</label>
			<label class="toggle">
				<input type="checkbox" bind:checked={showBreadcrumbs} /> Breadcrumbs
			</label>
			<label class="toggle">
				<input type="checkbox" bind:checked={scrollHeader} /> Scroll header
			</label>
			<a href="#page-heading">View hero ↑</a>
		</div>
		<p>
			Leave both axes unset to see the original title placement.
			<a href="/docs/sections/hero/#alignment">Read about hero alignment</a>.
		</p>
		<p>
			Set the cards to Large, then switch to Carousel. The four objects stay the same. Copy the code
			below the preview to use that layout in your page.
		</p>
		<div class="controls">
			<label>
				View <select bind:value={view}>
					<option value="grid">Card grid</option><option value="carousel">Carousel</option>
				</select>
			</label>
			<label>
				Card size <select bind:value={cardSize} disabled={view !== 'grid'}>
					<option>s</option><option>m</option><option>l</option>
				</select>
			</label>
			<label>
				Card tone <select bind:value={cardTone} disabled={view !== 'grid'}>
					<option>standard</option><option>muted</option>
				</select>
			</label>
			<label>
				Media aspect <select bind:value={mediaAspect} disabled={view !== 'grid'}>
					<option>3/2</option><option>1/1</option><option>4/3</option>
				</select>
			</label>
			<label>
				Background <select bind:value={surface}>
					<option>standard</option><option>muted</option><option>transparent</option>
				</select>
			</label>
			<label>
				Background size <select bind:value={backgroundSize}>
					<option>standard</option><option>full</option>
				</select>
			</label>
			<button type="button" onclick={reset}>Reset example</button>
		</div>
	</Section>
	{#if view === 'grid'}<SpatialCardGridSection
			section={{
				...topic('collection-grid', 'Live preview'),
				background: { color: surface, size: backgroundSize }
			}}
			list={overview}
			{cardSize}
			{cardTone}
			{mediaAspect}
		/>{:else}<SpatialCarouselSection
			section={{
				...topic('collection-carousel', 'Live preview'),
				background: { color: surface, size: backgroundSize }
			}}
			list={overview}
		/>{/if}
	<Section section={topic('source', 'Example code')}>
		<LiveCode code={source} />
	</Section>
</DocPage>

<style>
	/* Reserve the desk height for the navigation rails on the static poster.
	   After mounting the hero supplies its measured height, including wrapped copy. */
	:global(.ps-page-frame:has(#page-heading[data-spatial-hero-placeholder])) {
		--hero-sidebar-start: calc(min(100svh * 2 / 3, 720px) - var(--ps-nav-height));
	}
	.settings-link {
		display: inline-block;
		padding: 0.6em 1em;
		border: 1px solid currentColor;
		border-radius: var(--ps-radius, 8px);
		color: inherit;
		font-weight: 600;
		text-decoration: none;
		background: #14141466;
	}
	.settings-link:hover {
		background: #141414aa;
	}
	.toggle {
		display: flex;
		align-items: center;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		align-items: end;
	}
	label {
		display: grid;
		gap: 0.4rem;
	}
	select,
	button {
		font: inherit;
		padding: 0.5rem;
		border: 1px solid var(--ps-border);
		border-radius: 0.5rem;
		background: var(--ps-section-standard);
		color: var(--ps-ink);
	}
</style>
