<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import ReferenceTables from '#lib/docs/ReferenceTables.svelte';
</script>

<DocPage path="/docs/reference/components/" showContentMenu>
	<Section section={topic('using-properties', 'Component imports')}>
		<div class="prose">
			<p>
				Import components from <code>@spatial-elements/sveltekit</code>. Search for
				<code>initialItemKey</code> below to find the carousel. Follow a linked type to inspect the fields
				it accepts.
			</p>
			<p>
				For working examples, see <a href="/docs/sections/composition/">ContentPage</a> or
				<a href="/docs/detail-pages/structure/">SpatialElementPage</a>.
			</p>
		</div>
	</Section>
	<ReferenceTables kind="component" />
</DocPage>
