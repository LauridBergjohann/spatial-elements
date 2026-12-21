<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'svelte',
			code: "\u003cBrandStageShell {theme} items={[{ id: 'collection', label: 'Collection', href: '/collection' }]}>\n  {#snippet brand()}\u003ca href=\"/\">My collection\u003c/a>{/snippet}\n  {#snippet right()}\u003cSettingsTrigger />{/snippet}\n  {@render children()}\n\u003c/BrandStageShell>\n"
		}
	];
</script>

<script lang="ts">
	import TableRegion from '#lib/docs/TableRegion.svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<DocPage path="/docs/advanced/navigation/" showContentMenu>
	<Section section={topic('introduction', 'Shared layout')}>
		<div class="prose">
			<p>
				Keep links in the shared shell so they survive route changes. Pass <code>items</code> for
				built-in navigation or supply a <code>menu</code> snippet when you own the mobile layout.
			</p>

			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
			<p>
				Use <code>left</code> and <code>right</code> for 80 × 40px satellite controls from XL. Smaller
				layouts expose these actions in Settings. Below L, navigation collapses into a disclosure.
			</p>
		</div>
	</Section>
	<Section section={topic('shared-elements', 'Matching objects')}>
		<GuidePreview
			media="journey"
			href="/features/foundations/#one-journey-across-multiple-pages"
			label="Follow a card through a collection and back"
		/>
		<div class="prose">
			<p>
				Open a product from the carousel, then go back. The model should return to the selected
				item. If the same product also appears in a grid, check which occurrence the link belongs
				to.
			</p>
			<p>
				The renderer can keep up to five prepared models in view while the new route loads. If the
				object is missing at the destination, the link still opens. <a
					href="/docs/advanced/transitions/"
				>
					Check the transition setup
				</a>.
			</p>
		</div>
	</Section>
	<Section section={topic('the-32px-rule', 'The 32px threshold')}>
		<div class="prose">
			<p><img src="/documentation/images/menu-scroll.png" alt="" loading="lazy" /></p>

			<p>
				Scroll slowly through the first 32px. The menu holds its position briefly before it moves
				with the page.
			</p>
			<p>On 3XL detail pages the menu stays fixed above the reading pane.</p>
			<p>
				Let the shell position sidebars during navigation. A second sticky wrapper can move links
				out of reach.
			</p>
		</div>
	</Section>
	<Section section={topic('breadcrumbs', 'Breadcrumbs')}>
		<div class="prose">
			<p>
				Keep breadcrumb links in reading order. When they overflow, the trail scrolls horizontally
				to show the current end. In the split header the title already names the current page, so
				the trail stops at its parent.
			</p>
		</div>
	</Section>
	<Section section={topic('choosing-the-surface', 'Navigation surfaces')}>
		<div class="prose">
			<TableRegion label="Choosing the surface">
				<table>
					<thead>
						<tr>
							<th>Content behind the surface</th>
							<th>Presentation</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>Mixed native DOM and canvas, including ordinary menu/content</td>
							<td>Native Page Sections surface</td>
						</tr>
						<tr>
							<td>Integrated 3XL summary and content pane</td>
							<td>Native DOM surface</td>
						</tr>
						<tr>
							<td>Eligible fixed controls over the spatial scene</td>
							<td>Authored GPU material where supported</td>
						</tr>
						<tr>
							<td>No JavaScript or unavailable WebGPU</td>
							<td>Native accessible fallback</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>
				Glass can refract a rendered model. A menu over HTML uses a native surface so text stays
				readable as the document scrolls.
			</p>
		</div>
	</Section>
</DocPage>
