<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'svelte',
			code: '\u003cContentGrid>\n  \u003cContentBlock span={{ xs: 4, s: 3, m: 4, l: 8 }}>Main\u003c/ContentBlock>\n  \u003cContentBlock span={{ xs: 4, s: 3, m: 4, l: 4 }}>Related\u003c/ContentBlock>\n\u003c/ContentGrid>\n'
		}
	];
</script>

<script lang="ts">
	import TableRegion from '#lib/docs/TableRegion.svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import DocFigure from '#lib/docs/DocFigure.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<DocPage path="/docs/foundations/layout/" showContentMenu>
	<Section section={topic('introduction', 'Viewport or container?')}>
		<div class="prose">
			<p>
				A 1440px laptop can show a 600px column. Use the viewport to position navigation and the
				column width to size the cards inside it.
			</p>
			<DocFigure
				name="detail-layout"
				alt="An ultrawide viewport contains a reading pane whose content grid follows its own width."
				caption="Viewport width chooses the page composition. Container width chooses the columns within it."
			/>
		</div>
	</Section>
	<Section section={topic('viewport-composition', 'Viewport breakpoints')}>
		<div class="prose">
			<p>These breakpoints use CSS pixels, independent of pixel density.</p>
			<TableRegion label="Viewport composition">
				<table>
					<thead>
						<tr>
							<th>Viewport width</th>
							<th>Layout</th>
							<th>Ordinary content width</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>Below 600</td>
							<td>XS</td>
							<td>Available width</td>
						</tr>
						<tr>
							<td>600–839</td>
							<td>S</td>
							<td>Available width</td>
						</tr>
						<tr>
							<td>840–1199</td>
							<td>M</td>
							<td>Available width</td>
						</tr>
						<tr>
							<td>1200–1599</td>
							<td>L</td>
							<td>Available width, capped at 1536</td>
						</tr>
						<tr>
							<td>1600–1808</td>
							<td>XL</td>
							<td>Available width minus two 136px insets, capped at 1536</td>
						</tr>
						<tr>
							<td>1809–2299</td>
							<td>2XL</td>
							<td>1536 maximum</td>
						</tr>
						<tr>
							<td>2300 and wider</td>
							<td>3XL</td>
							<td>Ordinary ContentPages remain capped at 1536; detail uses a separate pane</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>Account for scrollbars and safe areas when a layout changes earlier than you expect.</p>
		</div>
	</Section>
	<Section section={topic('four-container-grids', 'Container grids')}>
		<div class="prose">
			<TableRegion label="Four container grids">
				<table>
					<thead>
						<tr>
							<th>Container width</th>
							<th>Grid</th>
							<th>Columns</th>
							<th>Padding / gap</th>
							<th>Headline size / line height</th>
							<th>Body size / line height</th>
							<th>Headline gap</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>&lt; 600</td>
							<td>XS</td>
							<td>4</td>
							<td>12</td>
							<td>18 / 28</td>
							<td>14 / 20</td>
							<td>8</td>
						</tr>
						<tr>
							<td>600–839</td>
							<td>S</td>
							<td>6</td>
							<td>16</td>
							<td>18 / 28</td>
							<td>14 / 20</td>
							<td>8</td>
						</tr>
						<tr>
							<td>840–1199</td>
							<td>M</td>
							<td>8</td>
							<td>16</td>
							<td>20 / 32</td>
							<td>14 / 20</td>
							<td>12</td>
						</tr>
						<tr>
							<td>1200–1536</td>
							<td>L</td>
							<td>12</td>
							<td>24</td>
							<td>24 / 40</td>
							<td>16 / 24</td>
							<td>16</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>
				Measure before padding. An 840px container selects M, even when its padded content is only
				808px wide.
			</p>
			<p>
				For a custom overlay, subtract both outside gutters and the gaps between columns. Divide the
				remaining width by the column count. Keep fractional pixels until you position the overlay.
			</p>
		</div>
	</Section>
	<Section section={topic('explicit-blocks', 'Column spans')}>
		<div class="prose">
			<p>
				Nest <code>ContentBlock</code> in <code>ContentGrid</code> to choose explicit spans. The section
				already owns the padding.
			</p>

			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
			<p>
				At XS the main block fills all four columns. At S it takes three. When you skip a
				breakpoint, the last smaller setting carries forward. A span larger than the grid is capped
				at the column count.
			</p>
			<p>
				Keep blocks in reading order. An empty gap stays empty so Tab follows the same order you
				see.
			</p>
		</div>
	</Section>
	<Section section={topic('inspect-it', 'Grid preview')}>
		<div class="prose">
			<p>
				<a href="/docs/examples/grid/">Resize the grid without resizing the browser</a> ·
				<a href="/features/foundations/#made-for-every-screen">Compare phone and desktop layouts</a>
			</p>
		</div>
	</Section>
</DocPage>
