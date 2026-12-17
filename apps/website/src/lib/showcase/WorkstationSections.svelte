<script lang="ts">
	import type { Snippet } from 'svelte';
	import { SpatialFeatureSection, SpatialAssemblySection } from '@spatial-elements/sveltekit';
	import AssemblyGuide from './AssemblyGuide.svelte';
	import ShowcaseInspection from './ShowcaseInspection.svelte';
	import { workstationFeatures } from './workstation';
	import type { ShowcaseInspection as Inventory } from './inspectionData';

	let { inventory, drawings }: { inventory: Inventory; drawings: Snippet } = $props();

	// The manufacturer starts with a preassembled workstation on page 11.
	const instructions = [
		'Locate the first panel mounting kit on the right upright of the assembled frame.',
		'Position the lower grooved panel between the centre and right uprights.',
		'Add the next two mounting kits at the panel joint.',
		'Stack the second grooved panel above the first.',
		'Fit the inclined tray and its angle locks to the left bay.',
		'Add the storage system below the inclined tray.',
		'Fit the horizontal carrier for the parts bins.',
		'Hook the two yellow bins onto the lower rail.',
		'Add the green bin beside the yellow pair.',
		'Place the red bin on the right side of the rail.',
		'Fill the two remaining positions with grey bins.',
		'Hang the blue bin above the lower row.',
		'Locate the three remaining panel fixings on the rear.',
		'Fit the automatic fasteners and the information board in the left bay.',
		'Position the first curved hook on the upper panel.',
		'Add the two single hooks along the top row.',
		'Fit the ten-slot tool rack near the centre joint.',
		'Place the grey pliers holder on the lower panel.',
		'Add the pair of black pliers holders.',
		'Fit the pen holder and the adjacent double hook.',
		'Add the two bit holders above the pen holder.',
		'Position the grey magnetic holder on the upper panel.',
		'Add the two black magnetic holders.',
		'Place the three screwdriver holders in a row.',
		'Attach the pivoting tool panel to the right upright.',
		'Fit the drawer unit under the left side of the worktop.',
		'Mount the monitor arm on the left upright. The display is an optional addition.',
		'Place the six spanner holders in a row.',
		'Add the second curved hook to the pivoting panel.',
		'Position the cup holder on the pivoting panel.',
		'Fit the ring for the tool beaker.',
		'Hang the spring balancer from the overhead carriage.',
		'Insert the tool beaker into its ring.',
		'Fit one handle to each end of the swing panel.',
		'Close the lower end of the centre upright with the end cap.'
	];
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
			introduction="Start with the preassembled bench and follow 35 steps in 3D. Fittings are grouped with their assemblies. Download the original German guide for installation details."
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
