<script lang="ts">
	import { HeroSection, SectionNavigation, MediaTextSection } from '@page-sections/svelte';
	import FeatureRow from '#lib/features/FeatureRow.svelte';
	import { features } from '#lib/features/catalog.ts';
	import { actions, movie } from '#lib/features/media.ts';
	import guides from '#lib/showcase/documents.json';
	const guide = guides['item-workstation'];
	const chapters = [
		{ id: 'part-history', title: 'History' },
		{ id: 'linked-inventory', title: 'Inspection' },
		{ id: 'guided-features', title: 'Viewing' },
		{ id: 'guided-build', title: 'Assembly' }
	];
</script>

<svelte:head>
	<meta
		name="description"
		content="Explore parts, guided close-ups, interactive building steps and offline instructions on Spatial Elements detail pages."
	/>
</svelte:head>
<HeroSection
	section={{
		id: 'part-history',
		title: 'Explore every detail.',
		headingLevel: 1,
		eyebrow: 'Detail pages',
		introduction: 'Follow a piece from the finished car back to the step where it first appears.',
		composition: 'artwork',
		textBackground: false,
		video: movie('part-history'),
		actions: actions('part-history', 'Assembly docs', true)
	}}
>
	<div class="history">
		<h2>{features['part-history'].title}</h2>
		<p>{features['part-history'].benefit}</p>
	</div>
</HeroSection>
<div class="chapters"><SectionNavigation items={chapters} /></div>
<FeatureRow id="linked-inventory" eyebrow="Inspection" docs="Inspection docs">
	<details>
		<summary>See a controller connection</summary>
		<p>Choose CAN field bus in Connections to locate the terminals along the lower edge.</p>
		<a href="/showcase/industrial/wurm-fkl003/#connections">
			<img
				src="/assets/features/connections.webp"
				alt="CAN terminals selected on the Wurm FKL003"
				width="1440"
				height="642"
				loading="lazy"
			/>
			Inspect the FKL003
		</a>
	</details>
</FeatureRow>
<FeatureRow id="part-outlines" eyebrow="Selection" docs="Outline docs" right muted />
<FeatureRow id="guided-features" eyebrow="Guided views" docs="Feature docs" />
<MediaTextSection
	section={{
		id: 'media-switch',
		title: 'Always in sight.',
		headline: 'Always in sight.',
		eyebrow: 'Orientation',
		introduction:
			'Choose a photo in the rail, keep the product in sight as you scroll and use the minimap to return from a close-up.',
		mediaSide: 'right',
		mediaWidth: 60,
		background: { color: 'muted', size: 'full' },
		actions: actions('media-switch', 'Media docs')
	}}
>
	{#snippet media()}
		<div class="states">
			{#each [['rail', 'Media rail'], ['header', 'Scroll header'], ['zoom', 'Minimap']] as [name, label]}
				<figure>
					<img
						src={'/assets/features/' + name + '.webp'}
						loading="lazy"
						alt={label + ' showing the Zyklop Speed ratchet'}
					/>
					<figcaption>{label}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
	<a href={features['adaptive-minimap'].docs}>Minimap docs</a>
</MediaTextSection>
<FeatureRow id="focus-zoom" eyebrow="Zoom" docs="Zoom docs" />
<FeatureRow id="guided-build" eyebrow="Assembly" docs="Assembly docs" muted right />
<MediaTextSection
	section={{
		id: 'offline',
		title: 'Take the build offline.',
		headline: 'Take the build offline.',
		eyebrow: 'Instructions',
		introduction:
			'Keep the original German guide for the Ergonomic Workstation at hand. All 20 pages travel with you, including the dimensions and mounting diagrams.',
		mediaWidth: 60,
		media: {
			kind: 'document',
			document: {
				pages: guide.pages,
				label: 'Ergonomic Workstation assembly manual',
				variant: 'wide',
				mode: 'scroll'
			}
		},
		actions: [
			{
				label: 'Open workstation',
				href: features['accessible-baseline'].demo,
				variant: 'secondary'
			},
			{ label: 'Assembly docs', href: features['guided-build'].docs, variant: 'text' }
		]
	}}
>
	<a href={guide.href} download>Download the workstation PDF</a>
</MediaTextSection>
<FeatureRow id="adaptive-layout" eyebrow="Responsive layout" docs="Layout docs" right muted />

<style>
	.history {
		margin-top: 2rem;
	}
	.history h2 {
		font-size: 1.1rem;
		letter-spacing: normal;
	}
	.history p {
		margin: 0.5rem 0 0;
		line-height: 1.5;
	}
	.chapters {
		background: var(--ps-section-standard);
		position: sticky;
		top: var(--ps-nav-height);
		z-index: 5;
		box-shadow: 0 1px var(--ps-border);
	}
	.chapters :global(nav) {
		padding: 0.55rem 0.5rem;
	}
	.chapters :global(ul) {
		justify-content: center;
		gap: clamp(0.65rem, 3vw, 3rem);
	}
	.chapters :global(a),
	a {
		color: var(--ps-accent);
		font-weight: 600;
	}
	.chapters :global(a) {
		font-size: clamp(0.8rem, 3.55vw, 1.05rem);
	}
	.states {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: clamp(0.5rem, 1.5vw, 1.5rem);
		padding-block: 2rem;
	}
	figure {
		margin: 0;
		text-align: center;
		min-width: 0;
	}
	summary {
		cursor: pointer;
		color: var(--ps-accent);
		font-weight: 600;
	}
	details img {
		width: 100%;
		height: auto;
		display: block;
		margin-bottom: 0.6rem;
	}
	figure img {
		display: block;
		width: 100%;
		aspect-ratio: 1;
		object-fit: contain;
		max-height: 202px;
	}
	figcaption {
		margin-top: 0.7rem;
		font-size: clamp(0.8rem, 2.4vw, 1rem);
		font-weight: 600;
	}
</style>
