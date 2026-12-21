<script lang="ts">
	import type { Snippet } from 'svelte';
	import { SpatialFeatureSection, SpatialAssemblySection } from '@spatial-elements/sveltekit';
	import AssemblyGuide from './AssemblyGuide.svelte';
	import ShowcaseInspection from './ShowcaseInspection.svelte';
	import { workstationFeatures } from './workstation';
	import type { ShowcaseInspection as Inventory } from './inspectionData';

	let { inventory, drawings }: { inventory: Inventory; drawings: Snippet } = $props();

	import instructions from './workstation-instructions.json';
</script>

{#each workstationFeatures as feature, index (feature.id)}
	<SpatialFeatureSection
		id={feature.id}
		headingLevel={3}
		title={feature.title}
		view={feature.view}
		callout={feature.callout}
		contentSide={index === 1 ? 'left' : 'right'}
	>
		<div class="feature">
			<span>0{index + 1} &nbsp; / &nbsp; {feature.title}</span>
			<h3>{feature.headline}</h3>
			<p>{feature.description}</p>
			<small>{feature.caption}</small>
		</div>
	</SpatialFeatureSection>
{/each}
{@render drawings()}
<SpatialAssemblySection
	contentSide="left"
	id="assembly-instructions"
	title="Assembly instructions"
	parts={inventory.definition}
	view={{ azimuth: 20, elevation: 14 }}
>
	{#snippet children(state)}
		<AssemblyGuide
			{state}
			{inventory}
			{instructions}
			introduction="Start with the assembled bench. Follow all 35 steps in 3D or download the illustrated guide with dimensions and a parts list."
		/>
	{/snippet}
</SpatialAssemblySection>
<ShowcaseInspection data={inventory} />

<style>
	.feature {
		max-width: 46ch;
		margin-inline: auto;
		line-height: 1.6;
	}
	span {
		color: var(--spatial-element-accent);
		font-size: 0.79rem;
		text-transform: uppercase;
		font-weight: 650;
		letter-spacing: 0.06em;
	}
	h3 {
		color: var(--ps-heading);
		font-size: clamp(1.35rem, 2vw, 2.1rem);
		line-height: 1.14;
		margin: 0.55em 0;
		text-wrap: balance;
	}
	p {
		margin: 0 0 1.2em;
	}
	small {
		display: block;
		border-top: 1px solid var(--ps-border);
		padding-top: 1em;
		color: var(--ps-body);
	}
</style>
