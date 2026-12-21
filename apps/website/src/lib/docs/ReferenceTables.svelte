<script lang="ts">
	import { topic } from './topic';
	import TableRegion from './TableRegion.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import { reference } from './reference';
	import TypeText from './TypeText.svelte';
	let { kind }: { kind: 'type' | 'component' } = $props();
	const entries = $derived(reference.filter((entry) => entry.kind === kind));
	let query = $state('');
	const matches = $derived.by(() => {
		const term = query.trim().toLowerCase();
		if (!term) return entries;
		return entries.filter(
			(entry) =>
				entry.name.toLowerCase().includes(term) ||
				entry.variants.some((v) =>
					v.fields.some((field) => field.name.toLowerCase().includes(term))
				)
		);
	});
</script>

<Section section={topic('index', 'Find a definition')}>
	<nav aria-label="Reference index">
		<label>
			Find a name or field <input type="search" bind:value={query} placeholder="e.g. geometry" />
		</label><span aria-live="polite">{matches.length} matches</span>
		<ul>
			{#each matches as entry}<li><a href={`#${entry.id}`}>{entry.name}</a></li>{/each}
		</ul>
	</nav>
</Section>
{#each entries as entry}
	<Section
		section={{
			...topic(entry.id, entry.name),
			headingSize: 'm',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			{#if entry.description}<p>{entry.description}</p>{/if}
			{#if kind === 'type'}<details>
					<summary>Type declaration</summary>
					<CodeBlock wrap code={entry.declaration} language="ts" />
				</details>{/if}
			{#each entry.variants as variant}
				{#if variant.fields.length}
					{#if entry.variants.length > 1}<h3>{variant.label}</h3>{/if}
					<TableRegion label={`${entry.name} ${variant.label}`}>
						<table>
							<thead><tr><th>Field</th><th>Type</th><th>Presence</th><th>Meaning</th></tr></thead>
							<tbody>
								{#each variant.fields as field}<tr id={field.id || undefined}>
										<td>
											{#if field.id}<a href={`#${field.id}`}>
													<code>{field.name}</code>
												</a>{:else}<code>{field.name}</code>{/if}
										</td>
										<td><code><TypeText value={field.type} /></code></td>
										<td>{field.optional ? 'Optional' : 'Required'}</td>
										<td>
											{field.description ||
												'Use the declared value shape; follow named types for their fields.'}
										</td>
									</tr>{/each}
							</tbody>
						</table>
					</TableRegion>
				{/if}
			{/each}
		</div>
	</Section>
{/each}

<style>
	ul {
		columns: 3 15rem;
		padding-left: 1.25rem;
	}
	li {
		break-inside: avoid;
		padding-block: 0.3rem;
		overflow-wrap: anywhere;
	}
	label {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.7rem;
		align-items: center;
		margin-right: 1rem;
	}
	input {
		min-width: 0;
		max-width: 100%;
		padding: 0.55rem 0.7rem;
		border-radius: 0.5rem;
		border: 1px solid var(--ps-border);
		font: inherit;
		color: var(--ps-ink);
		background: var(--ps-section-muted);
	}
	span {
		font-size: 0.875rem;
	}
	tr {
		scroll-margin-top: 7rem;
	}
	tr:target {
		background: var(--ps-section-muted);
	}
	td:nth-child(2) {
		min-width: 14rem;
		max-width: 28rem;
	}
	td:last-child {
		min-width: 18rem;
	}
</style>
