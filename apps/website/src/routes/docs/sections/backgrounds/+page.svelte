<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'svelte',
			code: "\u003cSection section={{ id: 'details', title: 'Details', headline: 'Made for everyday use',\n  background: { color: 'standard', size: 'standard' } }}>\n  \u003cp>Section content.\u003c/p>\n\u003c/Section>\n"
		},
		{
			language: 'ts',
			code: "createSpatialTheme({\n  id: 'collection', name: 'Collection',\n  background: '#e7ebef',\n  sectionBackgrounds: { standard: '#ffffff', muted: '#f3f5f7' },\n  radii: { control: 12, panel: 16 }\n});\n"
		}
	];
</script>

<script lang="ts">
	import TableRegion from '#lib/docs/TableRegion.svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<DocPage path="/docs/sections/backgrounds/" showContentMenu>
	<Section section={topic('introduction', 'Surface groups')}>
		<div class="prose">
			<p>
				For a title and a grid that should read as one panel, give both sections a <code>
					standard
				</code>
				background. Switch the second to <code>muted</code> to separate the content while keeping the
				shared corners.
			</p>

			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
		</div>
	</Section>
	<Section section={topic('background-roles', 'Background colours')}>
		<div class="prose">
			<p>
				<img
					src="/documentation/images/background-matrix.png"
					alt="Nine background choices: transparent, standard, muted and six vertical gradients between these colors"
					loading="lazy"
				/>
			</p>
			<p>
				<em>
					An illustrative light palette. Only effective full-width backgrounds support the six
					gradients; the theme supplies the actual standard and muted colors.
				</em>
			</p>
			<TableRegion label="Background roles">
				<table>
					<thead>
						<tr>
							<th><code>color</code></th>
							<th>Result</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td><code>transparent</code></td>
							<td>Actual transparency</td>
						</tr>
						<tr>
							<td><code>standard</code></td>
							<td>Theme's standard section color</td>
						</tr>
						<tr>
							<td><code>muted</code></td>
							<td>Theme's muted section color</td>
						</tr>
						<tr>
							<td><code>transparentToStandard</code>, <code>transparentToMuted</code></td>
							<td>Top transparent, bottom named color</td>
						</tr>
						<tr>
							<td><code>standardToTransparent</code>, <code>mutedToTransparent</code></td>
							<td>Top named color, bottom transparent</td>
						</tr>
						<tr>
							<td><code>standardToMuted</code>, <code>mutedToStandard</code></td>
							<td>Vertical color-to-color gradient</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>
				The default is transparent. Set <code>size</code> to <code>full</code> to extend the surface to
				both viewport edges while keeping text aligned.
			</p>
			<p>
				On detail pages, full backgrounds reach both edges through 2XL. At 3XL they stay inside the
				reading pane, even in a short window. See
				<a href="/showcase/playground/brick-volcano-atv/#related">Related builds</a> for an example.
			</p>
			<p><img src="/documentation/images/section-groups.png" alt="" loading="lazy" /></p>
		</div>
	</Section>
	<Section section={topic('corners-and-spacing', 'Corners and spacing')}>
		<div class="prose">
			<p>
				From XL, adjacent opaque sections at standard width share their outside corners. A
				transparent section or a full-width background starts a new group.
			</p>
			<p>In a 3XL detail page, the reading pane supplies the outside corners.</p>
		</div>
	</Section>
	<Section section={topic('theme-roles-and-compatibility', 'Theme defaults')}>
		<div class="prose">
			<CodeBlock
				wrap
				code={examples[1].code}
				language={examples[1].language}
				highlighted={data.highlights[1]}
			/>
			<p>Pair text and background colours in each theme. Test both against the actual scene.</p>
			<p>
				Migrating from <code>section.style</code>? An explicit
				<a href="/docs/reference/types/#spatial-element-section-definition-background">
					background
				</a> replaces tint, opacity and blur. Legacy width and text colour still apply.
			</p>
		</div>
	</Section>
	<Section section={topic('try-surfaces', 'Live example')}>
		<div class="prose">
			<p><a href="/docs/examples/sections/">Compare adjoining surfaces and corners</a></p>
		</div>
	</Section>
</DocPage>
