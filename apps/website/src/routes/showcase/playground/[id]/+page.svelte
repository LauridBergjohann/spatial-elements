<script lang="ts">
	import { SpatialElementPage, SpatialAssemblySection, Section } from '@spatial-elements/sveltekit';
	import type { PageData } from './$types';
	import AssemblyGuide from '#lib/showcase/AssemblyGuide.svelte';
	import ShowcaseInspection from '#lib/showcase/ShowcaseInspection.svelte';
	let { data }: { data: PageData } = $props();
	import photos from '#lib/showcase/brick-photo-assets.json';
	const patrols: Record<string, [string, string, string]> = {
		'brick-police-micro': [
			'The missing doughnut',
			'Hide the pink doughnut in the little white box and load it onto the truck. Can your patrol keep it safe on the bumpy road?',
			'Build a narrow pass between two cliffs. Take turns guiding the truck through the gap and checking the cargo at the other end.'
		],
		'brick-police-medi': [
			'A delivery on the lookout route',
			'Pack the doughnuts into two crates. Leave one at the station and put the other in the back of the patrol car.',
			'Set up a rendezvous in the canyon. One player can hide the lookout while the driver follows clues to deliver a snack.'
		],
		'brick-police-maxi': [
			'The key to the canyon',
			'Stow the golden key in the cargo box and bring the spare wheel. Decide who will drive and who will guard the key.',
			'Block the canyon road with a rock and stage a tyre change. Can the crew clear the route and get the key to the waiting officer?'
		]
	};
	const story = $derived(patrols[data.model.id]);
	const pictures = $derived(photos.find((entry) => entry.id === data.model.id)?.images ?? []);
</script>

<SpatialElementPage spatialElement={data.element}>
	<Section
		section={{
			id: 'the-build',
			title: 'The build',
			headline: 'Made for a little adventure',
			background: { color: 'standard', size: 'standard' }
		}}
	>
		<p>{data.model.description}</p>
		<p>
			Built from {data.model.bricks} bricks across {data.model.steps} steps. Explore the assembly instructions
			below to see the model after each building step.
		</p>
	</Section>
	{#if story}
		<Section
			section={{
				id: 'play-ideas',
				title: 'Play ideas',
				headline: story[0],
				background: { color: 'standard', size: 'standard' }
			}}
		>
			<div class="patrol">
				{#each ['accessories', 'diorama'] as view, i}
					{@const photo = pictures.find((p) => p.id.endsWith('-' + view))}
					{#if photo}
						<figure>
							<img
								src={photo.src}
								width={photo.width}
								height={photo.height}
								alt={photo.alt}
								loading="lazy"
								class:scenery={view === 'diorama'}
							/>
							<figcaption>{story[i + 1]}</figcaption>
						</figure>
					{/if}
				{/each}
			</div>
		</Section>
	{/if}
	<SpatialAssemblySection
		id="assembly-instructions"
		title="Assembly instructions"
		contentSide="left"
		parts={data.inspection?.definition}
		view={{ azimuth: 45, elevation: 30 }}
	>
		{#snippet children(state)}
			{#if data.inspection}
				<AssemblyGuide {state} inventory={data.inspection} />
			{/if}
		{/snippet}
	</SpatialAssemblySection>
	{#if data.inspection}<ShowcaseInspection data={data.inspection} />{/if}
	<Section
		section={{
			id: 'design-notes',
			title: 'Design notes',
			headline: 'An original brick build',
			background: { color: 'muted', size: 'standard' }
		}}
	>
		<p>
			Designed by Laurid Bergjohann in BrickLink Studio. The three patrol cars share a playful
			colour palette, with a different scale and character for each build.
		</p>
		<p>
			Geometry is derived from the <a href="https://ldraw.org/">LDraw Parts Library</a>. Selected
			printed tiles are shown without decoration, and the dome-lid cup is represented by a standard
			cup.
		</p>
		<p>
			<a href="/assets/playground/credits.txt">Model credits, sources and licenses</a> ·
			<a href="/showcase/playground/">Explore all brick builds</a>
		</p>
	</Section>
</SpatialElementPage>

<style>
	.patrol {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		gap: clamp(1rem, 3vw, 2.5rem);
	}
	figure {
		margin: 0;
	}
	img {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 4 / 3;
		object-fit: contain;
		border-radius: var(--ps-radius, 12px);
	}
	.scenery {
		object-fit: cover;
	}
	figcaption {
		margin-top: 1rem;
		line-height: 1.55;
		max-width: 48ch;
	}
</style>
