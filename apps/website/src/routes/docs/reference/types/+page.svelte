<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import ReferenceTables from '#lib/docs/ReferenceTables.svelte';
</script>

<DocPage path="/docs/reference/types/" showContentMenu>
	<Section section={topic('reading-types', 'Required and optional fields')}>
		<div class="prose">
			<p>
				Look up <code>SpatialElementGeometry</code> and open its declaration. Find <code>low</code>
				and <code>high</code> in the table to see why even a one-file prototype supplies both URLs.
			</p>

			<p>
				Start with <a href="#spatial-element-data">SpatialElementData</a> for an object,
				<a href="#spatial-list-item">SpatialListItem</a>
				for its collection view and <a href="#spatial-theme-options">SpatialThemeOptions</a> for
				theme creation. <a href="/docs/reference/components/">Component properties</a> shows where these
				objects are used.
			</p>
			<p>
				Keep Svelte snippets in components. Route data should contain serialisable values such as
				URLs.
			</p>
		</div>
	</Section>
	<ReferenceTables kind="type" />
</DocPage>
