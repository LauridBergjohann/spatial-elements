<script lang="ts">
	import { SpatialElementPage, Section, SpatialFeatureSection } from '@spatial-elements/sveltekit';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Play from '@lucide/svelte/icons/play';
	import SquareArrowRightExit from '@lucide/svelte/icons/square-arrow-right-exit';
	import ShowcaseOrder from '#lib/showcase/ShowcaseOrder.svelte';
	import { useShowcaseOrders } from '#lib/showcase/showcaseOrders.svelte.ts';
	import ShowcaseInspection from '#lib/showcase/ShowcaseInspection.svelte';
	import WorkstationSections from '#lib/showcase/WorkstationSections.svelte';
	import { zyklopSplitSections } from '#lib/showcase/zyklopSplitSections.ts';
	const orders = useShowcaseOrders();
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	const details: Record<string, string[]> = {
		chronograph: [
			'A line of gold runs through the centre of the bracelet, framed by silver links that lead the eye to the case.',
			'The engraved scale on the bezel frames three smaller dials. Their bright rings stand out against the black face.',
			'From the side, the two pushers sit on either side of the crown. Notice how the fine grooves catch the light.'
		],
		nocturne: [
			'Broad shoulders taper into a short neck. At the base, amber light gathers in the deep flutes of the glass.',
			'A forest-green label interrupts the vertical rhythm of the glass. A fine gold border follows the curve of the bottle.',
			'Eighty narrow ribs circle the gold collar. Above them, a single gold line runs around the polished onyx stopper.'
		]
	};
	const design = $derived(details[data.product.id]);
</script>

{#snippet gallery()}
	{#if data.product.photos.length}
		<Section
			section={{
				id: 'photographs',
				title: design
					? 'Design details'
					: data.product.drawings
						? 'Drawings'
						: 'Product photographs',
				headline: design
					? 'A closer look'
					: data.product.drawings
						? 'Technical Drawings'
						: 'From every angle',
				background: { color: 'standard', size: 'standard' }
			}}
		>
			<div class="product-gallery" class:design={!!design} class:drawings={data.product.drawings}>
				{#each data.product.photos as photo, index (photo.id)}
					<figure>
						<a href={photo.src} aria-label={`Open image: ${photo.label}`}>
							<img
								src={photo.src}
								style:object-fit={photo.fit}
								srcset={photo.small.src !== photo.src
									? `${photo.small.src} ${photo.small.width}w, ${photo.src} ${photo.width}w`
									: undefined}
								sizes="(max-width: 600px) 90vw, (max-width: 1100px) 44vw, 560px"
								width={photo.width}
								height={photo.height}
								alt={photo.alt}
								loading="lazy"
								decoding="async"
							/>
						</a>
						<figcaption>
							{#if design}<strong>{photo.label}</strong>{design[index]}{:else}{photo.label}{/if}
						</figcaption>
					</figure>
				{/each}
			</div>
		</Section>
	{/if}
{/snippet}

<SpatialElementPage spatialElement={data.element}>
	{#snippet headerDetails()}<ShowcaseOrder product={data.product} {orders} compact />{/snippet}
	{#snippet actionIcon()}<SquareArrowRightExit
			size={27}
			strokeWidth={1.8}
			aria-hidden="true"
		/>{/snippet}
	<Section
		section={{
			id: 'product',
			title: data.element.id === 'zyklop-speed' ? 'Features' : 'About the product',
			headline: data.element.id === 'zyklop-speed' ? 'Features' : data.product.title,
			background: { color: 'standard', size: 'standard' }
		}}
	>
		<div class="prose">
			<p>{data.product.description}</p>
			{#if data.element.id === 'item-workstation'}
				<p><a href="#assembly-instructions">Open the assembly guide</a></p>
			{/if}
			{#if data.inspection}
				<p>
					<a href={'#' + data.inspection.anchor}>
						Explore {data.inspection.title.toLowerCase()} in 3D
					</a>
				</p>
			{/if}
			{#if data.product.manufacturerId !== 'atelier'}
				<p>
					<a class="manufacturer-link" href={data.product.sourceUrl}>
						Product information from {data.product.manufacturer.name}<ArrowUpRight size={16} />
					</a>
				</p>
			{/if}
		</div>
	</Section>

	{#if data.element.id === 'zyklop-speed'}
		{#each zyklopSplitSections as feature, index (feature.id)}
			<SpatialFeatureSection
				id={feature.id}
				title={feature.title}
				headingLevel={3}
				view={feature.view}
				callout={feature.callout}
				contentSide={index % 2 === 0 ? 'right' : 'left'}
			>
				<div class="zyklop-feature">
					<div>
						<h3>{feature.title}</h3>
						<p>{feature.description}</p>
					</div>
					<picture>
						{#if feature.image.endsWith('.avif')}<source
								media="(prefers-reduced-motion: reduce)"
								srcset={feature.image.replace('.avif', '-still.webp')}
							/>{/if}
						<img
							src={feature.image}
							width={feature.width}
							height={feature.height}
							alt={feature.title + ' - Zyklop Speed in action'}
							loading="lazy"
							decoding="async"
						/>
					</picture>
				</div>
			</SpatialFeatureSection>
		{/each}
	{:else if data.element.id === 'item-workstation' && data.inspection}
		<WorkstationSections inventory={data.inspection} drawings={gallery} />
	{:else if data.product.drawings || data.product.segment.id === 'exclusive'}
		{@render gallery()}
	{:else if data.inspection}
		<ShowcaseInspection data={data.inspection} />
	{:else}
		<Section
			section={{
				id: 'explore',
				title: 'Explore the details',
				headline: 'Take a closer look',
				background: { color: 'standard', size: 'standard' }
			}}
		>
			<div class="prose">
				<p>
					This sample product story connects the interactive view with ordinary page content. Try
					rotating the model, selecting a photograph and returning to the 3D view.
				</p>
				<ul>
					{#each data.product.features as feature}<li>{feature}</li>{/each}
				</ul>
				<p>
					Use the section menu to move between this introduction, the available media and the
					demonstration notes. The model and its controls remain part of the same page.
				</p>
			</div>
		</Section>
	{/if}

	{#if !data.product.drawings && data.product.segment.id !== 'exclusive'}{@render gallery()}{/if}

	{#if data.product.video}
		<Section
			section={{
				id: 'video',
				title: 'Product video',
				headline: 'See it in use',
				background: { color: 'standard', size: 'standard' }
			}}
		>
			<a class="video-link" href={data.product.video.href}>
				{#if data.product.video.poster}
					<img
						src={data.product.video.poster.src}
						width={data.product.video.poster.width}
						height={data.product.video.poster.height}
						alt={data.product.video.poster.alt}
						loading="lazy"
						decoding="async"
					/>
				{/if}
				<span><Play size={20} />Watch {data.product.video.label} on YouTube</span>
			</a>
			<p class="video-note">
				You can also select the video beside the 3D view. The embedded player loads only when
				selected.
			</p>
		</Section>
	{/if}

	<Section
		section={{
			id: 'demo-notice',
			title: 'About',
			headline: 'A demonstration, not a shop',
			background: { color: 'standard', size: 'standard' }
		}}
	>
		<div class="prose">
			{#if data.element.id === 'item-workstation'}
				<p>
					CAD model, drawings and German assembly guide courtesy of item Industrietechnik. This
					visualisation adds a beech finish and an optional monitor. The interactive guide groups
					fasteners with their assemblies. Refer to the original PDF for installation details.
				</p>
			{/if}
			{#if data.product.manufacturerId === 'atelier'}
				<p>Nocturne Reserve is a design study created for Spatial Elements. It is not for sale.</p>
			{:else}
				<p>
					{#if data.element.id !== 'item-workstation'}
						This independent showcase demonstrates Spatial Elements using a model from the
						{data.product.manufacturer.name} collection.
					{/if}
					You cannot purchase products here. For official product and purchasing information, please visit
					<a href={data.product.manufacturer.href}>{data.product.manufacturer.domain}</a>.
				</p>
			{/if}
			{#if data.element.id === 'chronograph'}
				<p>
					The <a href="https://github.com/mrdoob/three.js/blob/master/examples/webgl_watch.html">
						Three.js watch example
					</a> was a major inspiration for Spatial Elements. This showcase explores how that kind of visual
					experience can become part of a complete content-driven website.
				</p>
			{/if}
			<p>
				Rotate and zoom the model to explore its form and materials. Its image remains visible while
				the interactive view loads, or when interactive rendering is unavailable.
			</p>
			<p><a href={'/showcase/' + data.product.segment.id + '/'}>Return to the collection</a></p>
		</div>
	</Section>
</SpatialElementPage>

<style>
	.zyklop-feature {
		display: grid;
		gap: 20px;
		min-width: 0;
	}
	.zyklop-feature h3 {
		margin: 0 0 16px;
	}
	.zyklop-feature p {
		line-height: 1.65;
		margin: 0;
	}
	.zyklop-feature img {
		width: 100%;
		max-height: 350px;
		object-fit: contain;
		border-radius: var(--ps-radius, 12px);
	}
	@container ps-content (min-width: 880px) {
		:global([data-composition='split']) .zyklop-feature {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: center;
		}
	}

	.manufacturer-link,
	.video-link span {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}
	.product-gallery {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: 1.5rem;
	}
	figure {
		margin: 0;
		min-width: 0;
	}
	figure a {
		display: grid;
		place-items: center;
		aspect-ratio: 3 / 2;
		border-radius: var(--ps-radius, 12px);
		background: var(--ps-section-muted);
		overflow: hidden;
	}
	.design figure a {
		aspect-ratio: 25 / 16;
		background: #00160e;
	}
	.design figcaption {
		font-size: 1rem;
		line-height: 1.55;
	}
	.design strong {
		display: block;
		font-size: 1.2rem;
		margin-bottom: 0.35rem;
	}
	.drawings figure a {
		background: transparent;
		aspect-ratio: 1;
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
	}
	figure img {
		min-width: 0;
		min-height: 0;
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	figcaption {
		margin-block-start: 0.75rem;
		color: var(--ps-body);
		font-size: 0.875rem;
	}
	.video-link {
		display: block;
		max-width: 48rem;
	}
	.video-link img {
		display: block;
		width: 100%;
		height: auto;
		max-height: 28rem;
		object-fit: contain;
		background: var(--ps-section-muted);
		border-radius: var(--ps-radius, 12px);
		margin-block-end: 1rem;
	}
	.video-note {
		color: var(--ps-body);
		font-size: 0.875rem;
		margin-block-start: 1rem;
	}
</style>
