<script lang="ts">
	import DocPage from '#lib/SpatialDocumentationPage.svelte';

	import { Section } from '@spatial-elements/sveltekit';
	let changed = $state(false);
</script>

<DocPage path="/docs/examples/sections/" headingId="catalog" background="#c8d8e8">
	<Section
		section={{
			id: 'surface-first',
			title: 'Joined surfaces',
			headline: 'Joined surfaces',
			background: { color: 'standard' }
		}}
	>
		<p>The first two sections share their outside corners on wide screens.</p>
	</Section>
	<div aria-hidden="true" data-surface-helper></div>
	<Section
		section={{
			id: 'surface-second',
			title: 'Second surface',
			background: { color: changed ? 'transparent' : 'muted' }
		}}
	>
		<p>Toggle the background to see how a transparent section breaks the group.</p>
		<button onclick={() => (changed = !changed)}>Toggle second surface</button>
	</Section>
	<Section
		section={{
			id: 'surface-full',
			title: 'Full gradient',
			background: { color: 'transparentToStandard', size: 'full' }
		}}
	>
		<p>A full-width gradient keeps its content aligned to the same grid.</p>
	</Section>
	<Section
		section={{ id: 'surface-single', title: 'Separate surface', background: { color: 'muted' } }}
	>
		<p>A single detached surface rounds both pairs of corners.</p>
	</Section>
	<Section section={{ id: 'surface-transparent', title: 'Transparent section' }}>
		<p>Transparency exposes the page surface.</p>
	</Section>
	<Section
		section={{
			id: 'surface-normalized',
			title: 'Normalized gradient',
			background: { color: 'transparentToMuted' }
		}}
	>
		<p>A constrained gradient becomes its final solid color.</p>
	</Section>
</DocPage>

<style>
	p {
		margin: 0;
		min-height: 72px;
	}
</style>
