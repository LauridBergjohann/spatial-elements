<script lang="ts">
	import { Section, DocumentPreview } from '@page-sections/svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Book from '@lucide/svelte/icons/book-open';
	import { features, featurePath, type FeatureId } from './catalog';
	import Screens from './Screens.svelte';
	import FeatureMedia from './FeatureMedia.svelte';
	import guides from '../showcase/documents.json';
	const guide = guides['item-workstation'];
	let {
		id,
		highlight,
		nested = false
	}: { nested?: boolean; id: FeatureId; highlight?: string[] } = $props();
	const feature = $derived(features[id]);
	const title = $derived(highlight?.[0] ?? feature.title);
</script>

{#if nested}
	<section class="subtopic" {id} tabindex="-1" aria-labelledby={id + '-title'}>
		{@render body()}
	</section>
{:else}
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
		{@render body()}
	</Section>
{/if}
{#snippet body()}
	<div class="row" class:wide={id === 'adaptive-layout'}>
		<div class="copy">
			<svelte:element this={nested ? 'h3' : 'h2'} id={id + '-title'}>
				{#if highlight && id === 'focus-zoom'}<span id="adaptive-minimap"></span>{/if}{title}
			</svelte:element>
			{#if id === 'adaptive-layout'}<Screens />{/if}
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
				<p class="more">
					<a href={featurePath('part-outlines')}>See how hidden edges appear</a>
				</p>
			{/if}
		</div>
		{#if id !== 'adaptive-layout'}
			<div class="visual" class:phone={id === 'device-motion'}>
				{#if id === 'space-mouse'}
					<a href="https://3dconnexion.com/us/spacemouse/" class="family">
						<img
							src="/assets/features/family.svg"
							width="800"
							height="268"
							loading="lazy"
							alt="3Dconnexion SpaceMouse models illustrated — Compact, Pro and Enterprise"
						/>
					</a>
				{/if}
				<FeatureMedia id={feature.media} />
			</div>
		{/if}
		<div class="actions">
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
				<a href="/showcase/industrial/item-workstation/#assembly-instructions">
					Open workstation instructions
				</a>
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
{/snippet}

<style>
	.subtopic {
		margin-top: 1.75rem;
		padding-top: 1.75rem;
		border-top: 1px solid var(--ps-border, #909ba855);
	}
	.subtopic:focus-visible {
		outline: 2px solid var(--ps-accent);
	}
	.family {
		display: block;
		max-width: 33.25rem;
		margin-bottom: 1rem;
	}
	.phone {
		justify-self: center;
		max-width: 100%;
		border: 6px solid #20252c;
		border-radius: 1.1rem;
		background: #20252c;
		overflow: hidden;
	}
	.row.wide {
		display: block;
	}
	.wide p {
		max-width: 76ch;
	}
	.wide .actions {
		margin-top: 1.2rem;
	}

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
		font-size: 1.28rem;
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
