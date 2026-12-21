<script lang="ts">
	import { documentTitle } from '#lib/catalog.ts';
	import { Section, SpatialElementPage } from '@spatial-elements/sveltekit';
	import { spatialElements } from '#lib/forms.ts';
	let lateContent = $state(false);
	let note = $state('');
	const element = {
		...spatialElements[0],
		title: documentTitle('/docs/examples/pane/'),
		action: { label: 'Read the final chapter', href: '#pane-chapter-6' }
	};
</script>

<SpatialElementPage spatialElement={element}>
	{#each [1, 2, 3, 4, 5, 6] as chapter}
		<Section
			section={{
				id: `pane-chapter-${chapter}`,
				title: `Chapter ${chapter}`,
				headline: `Chapter ${chapter}`,
				background: { color: chapter % 2 ? 'standard' : 'muted' }
			}}
		>
			<div class="pane-fixture-chapter">
				<p>
					{#if chapter === 1}At 2300px or wider, type a note and follow the link to the last
						chapter. Return here and check your note.{:else}Use the section menu to jump back to
						chapter 1. Resize the window and see where your note appears.{/if}
				</p>
				<label>Chapter {chapter} note <input name={`chapter-${chapter}`} /></label>
				{#if chapter === 1}
					<label>Retained pane value <input bind:value={note} /></label>
					<p data-pane-reactive>{note}</p>
					<button
						type="button"
						onclick={() => {
							lateContent = !lateContent;
						}}
					>
						Toggle late pane content
					</button>
					{#if lateContent}<div class="late-pane-content">
							Late content keeps the same native scroll owner.
						</div>{/if}
				{/if}
				<p>Use Tab to reach the next field, even when it starts outside the pane.</p>
			</div>
			{#if chapter === 6}<p data-pane-last-line>The final line must remain reachable.</p>{/if}
		</Section>
	{/each}
</SpatialElementPage>

<style>
	.pane-fixture-chapter {
		min-height: 500px;
	}
	label {
		display: block;
		margin-block: 12px;
	}
	input {
		font: inherit;
		padding: 8px;
	}
	.late-pane-content {
		height: 320px;
	}
</style>
