<script lang="ts">
	import { Section, DocumentPreview } from '@page-sections/svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Book from '@lucide/svelte/icons/book-open';
	import { features, featurePath, type FeatureId } from './catalog';
	import FeatureMedia from './FeatureMedia.svelte';
	import guides from '../showcase/documents.json';
	const guide = guides['item-workstation'];
	let { id, highlight }: { id: FeatureId; highlight?: string[] } = $props();
	const feature = $derived(features[id]);
	const title = $derived(highlight?.[0] ?? feature.title);
</script>

<Section
	section={{
		id,
		title,
		headline: title,
		headingLevel: 2,
		divider: 'top',
		background: { color: 'standard' }
	}}
	class="feature-section"
	renderHeader={false}
	tabindex={-1}
>
	<div class="row">
		<div class="copy">
			<h2 id={id + '-title'}>
				{#if highlight && id === 'focus-zoom'}<span id="adaptive-minimap"></span>{/if}{title}
			</h2>
			{#each highlight ? [highlight[1]] : feature.paragraphs as text}<p>{text}</p>{/each}
			{#if highlight}
				<p class="more">
					<a href={featurePath(id)}>{feature.title} →</a>
					{#if id === 'focus-zoom'}
						· <a href={featurePath('adaptive-minimap')}>Interactive minimap →</a>{/if}
				</p>
			{:else if id === 'shared-stage'}
				<p class="more">
					<a href={featurePath('room-flight')}>Follow the camera from collection to detail</a>
				</p>
			{:else if id === 'media-switch'}
				<p class="more" id="adaptive-layout">
					<a href={featurePath('adaptive-layout')}>See the ultrawide reading pane</a>
				</p>
			{:else if id === 'linked-inventory'}
				<p class="more" id="part-outlines">
					<a href={featurePath('part-outlines')}>See how hidden edges appear</a>
				</p>
			{/if}
		</div>
		<div class="visual"><FeatureMedia id={feature.media} /></div>
		<div class="actions">
			<p>In the showcase, {feature.hint[0].toLowerCase() + feature.hint.slice(1)}</p>
			<div class="links">
				<a class="try" href={feature.demo} aria-label={'Try in showcase — ' + title}>
					Try in showcase <ArrowRight size={17} aria-hidden="true" />
				</a>
				<a href={feature.docs} aria-label={'Documentation — ' + title}>
					<Book size={17} aria-hidden="true" /> Documentation
				</a>
			</div>
		</div>
	</div>
	{#if id === 'guided-build'}
		<div class="row supplement" id="offline">
			<div class="copy">
				<h3>Assembly manual for the workstation</h3>
				<p>
					Keep the original German instructions for the Ergonomic Workstation with you offline. The
					20-page manual includes dimensions and mounting diagrams.
				</p>
			</div>
			<div class="visual manual">
				<DocumentPreview
					pages={guide.pages}
					label="Ergonomic Workstation assembly manual"
					variant="wide"
					mode="scroll"
				/>
			</div>
			<div class="actions links">
				<a class="try" href={guide.href} download>Download the workstation PDF</a>
				<a href={features['accessible-baseline'].demo}>Open workstation instructions</a>
			</div>
		</div>
	{:else if id === 'linked-inventory'}
		<div class="row supplement">
			<div class="copy">
				<h3>From bricks to terminals</h3>
				<p>
					Find matching bricks in the police car’s parts list. On the FKL003 controller, choose CAN
					field bus in Connections to locate the terminals along the lower edge.
				</p>
			</div>
			<div class="visual">
				<img
					src="/assets/features/connections.webp"
					alt="The CAN terminals highlighted on the Wurm FKL003"
					width="1440"
					height="642"
					loading="lazy"
				/>
			</div>
			<div class="actions links">
				<a href="/showcase/playground/brick-police-maxi/#parts-list">Explore the brick list</a>
				<a href="/showcase/industrial/wurm-fkl003/#connections">Inspect the FKL003</a>
			</div>
		</div>
	{/if}
</Section>

<style>
	:global(.ps-section.feature-section:focus-visible) {
		outline: none;
	}
	:global(.feature-section:focus-visible) h2 {
		text-decoration: underline solid var(--ps-accent) 2px;
		text-underline-offset: 0.2em;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		grid-template-areas: 'copy visual' 'actions visual';
		grid-template-rows: auto 1fr;
		align-items: start;
		gap: 1.15rem clamp(1.75rem, 4cqw, 4rem);
		padding-block: 0.65rem;
		overflow-wrap: anywhere;
	}
	.copy {
		grid-area: copy;
	}
	.visual {
		grid-area: visual;
		min-width: 0;
	}
	.manual {
		max-width: 31rem;
	}
	.actions {
		grid-area: actions;
		font-size: 0.925rem;
	}
	.links {
		display: flex;
		align-items: center;
		gap: 0.45rem 1.15rem;
		flex-wrap: wrap;
	}
	.links a {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		min-height: 44px;
		font-weight: 600;
		line-height: 1.3;
	}
	.try {
		padding: 0.55rem 0.9rem;
		border: 1px solid currentColor;
		border-radius: 0.5rem;
		text-decoration: none;
	}
	.try:hover {
		background: var(--ps-section-muted);
	}
	h2,
	h3 {
		font-size: clamp(1.45rem, 2.1cqw, 1.8rem);
		line-height: 1.18;
		color: var(--ps-ink);
		margin: 0 0 0.85rem;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	h3 {
		font-size: 1.2rem;
	}
	p {
		margin: 0;
		line-height: 1.55;
	}
	p + p {
		margin-top: 0.7rem;
	}
	.more {
		font-size: 0.93rem;
		font-weight: 550;
	}
	.actions p {
		margin-bottom: 0.55rem;
	}
	.supplement {
		margin-top: 1.6rem;
	}
	[id] {
		scroll-margin-top: var(--ps-scroll-offset, 7rem);
	}
	img {
		display: block;
		width: 100%;
		height: auto;
		max-width: 46rem;
		border-radius: var(--ps-radius);
	}
	@container ps-content (max-width: 930px) {
		.row {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas: 'copy' 'visual' 'actions';
			grid-template-rows: auto;
			gap: 1rem;
		}
	}
</style>
