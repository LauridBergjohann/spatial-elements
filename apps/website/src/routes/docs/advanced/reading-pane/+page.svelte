<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [];
</script>

<script lang="ts">
	import TableRegion from '#lib/docs/TableRegion.svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
</script>

<DocPage path="/docs/advanced/reading-pane/" showContentMenu>
	<Section section={topic('introduction', 'The 3XL breakpoint')}>
		<div class="prose">
			<p>
				At 2300px wide and 512px of usable height, detail pages put the model on the left and the
				article on the right. A shorter window uses the regular layout. Grids and carousels stay
				centred.
			</p>
			<p>
				The media rail fades out as the first feature, assembly or inspection section takes focus.
				It stays hidden through the rest of the article and returns when you scroll above that
				section. Without split sections the rail stays visible throughout.
			</p>

			<p><img src="/documentation/images/detail-pane-scrolled.png" alt="" loading="lazy" /></p>
			<p><em>A section link moves the content while keeping the model in view.</em></p>
		</div>
	</Section>
	<Section section={topic('geometry', 'Pane dimensions')}>
		<div class="prose">
			<p>
				The pane starts 8px past the viewport midpoint, excluding the scrollbar. It leaves 20px plus
				the safe inset on the right. Once it reaches 1536px wide, extra space stays on the right.
			</p>
			<p><img src="/documentation/images/pane-cap.png" alt="" loading="lazy" /></p>

			<TableRegion label="Geometry">
				<table>
					<thead>
						<tr>
							<th>Region</th>
							<th>Vertical rule, before safe-area offsets</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>Pane top</td>
							<td>96px</td>
						</tr>
						<tr>
							<td>Pane header</td>
							<td>86px</td>
						</tr>
						<tr>
							<td>Reading body begins</td>
							<td>182px</td>
						</tr>
						<tr>
							<td>Section submenu</td>
							<td>44px, 16px above the bottom edge</td>
						</tr>
						<tr>
							<td>Reading body ends</td>
							<td>Viewport height − 60px</td>
						</tr>
						<tr>
							<td>Media area</td>
							<td>Top 96px, bottom 16px</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>The pane chooses its own grid. Test a narrow pane even on a wide monitor.</p>
		</div>
	</Section>
	<Section section={topic('one-scroll-owner', 'Page scrolling')}>
		<div class="prose">
			<p>
				The body starts 182px below the viewport top and reserves 60px at the end. For a heading at
				offset <code>d</code> in the body, its viewport position is <code>182 + d − scrollY</code>.
				The fixed header and model add no extra scroll distance.
			</p>
			<p>
				Check fragment links, keyboard focus and browser history with the same document scroll
				position.
			</p>
			<p>
				The summary stays in the DOM. As the footer enters, the pane and its submenu move up
				together. The model stays in place. Without JavaScript, the same pane uses a sticky heading
				and submenu, with a single poster on the left.
			</p>
		</div>
	</Section>
	<Section section={topic('resize-and-zoom-retain-state', 'Zoom and resize')}>
		<div class="prose">
			<p>
				Resize across 2300px while reading a section. Its heading should stay in view when the
				layout changes.
			</p>
			<p>
				Zoom moves the whole pane out of the way. Hidden controls become inert. Zoom back out to
				recover your scroll position and form values.
			</p>
			<p>
				Drag on the left to rotate the model. Scroll on the right to read. With a photo or video
				selected, free space scrolls the page.
			</p>
			<p>
				<a href="/docs/examples/pane/">Try the pane</a> at wide and narrow widths, then return to the
				same section with Back.
			</p>
		</div>
	</Section>
</DocPage>
