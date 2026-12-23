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

<DocPage path="/docs/reference/detail-layout/" showContentMenu>
	<Section section={topic('introduction', 'Layout diagrams')}>
		<div class="prose">
			<p>
				The fit rectangle shows the space available for the model, photo or video. It changes when
				the controls move. The media keeps its proportions.
			</p>
		</div>
	</Section>
	<Section section={topic('flow-layouts-xs-through-2xl', 'XS to 2XL')}>
		<div class="prose">
			<p>
				XS and S place the media strip below the model. The rounded summary leaves 8px of space on
				each side and below it. A full-width section menu with square corners sits directly above
				the first section.
			</p>
			<p>From M, the strip moves to the left and the summary sits beside the model.</p>
			<p>
				Measure the summary’s content width. At 500px, highlights use two columns. At 900px,
				highlights take two thirds of the panel and order details take the remaining third.
			</p>
			<TableRegion label="Flow layouts: XS through 2XL">
				<table>
					<thead>
						<tr>
							<th>Layout</th>
							<th>Media-fit height rule</th>
							<th>Rail item</th>
							<th>Summary</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>XS</td>
							<td>clamp(viewport height − 214, 150, 400)</td>
							<td>80</td>
							<td>Full available width minus 8px per side, below media</td>
						</tr>
						<tr>
							<td>S</td>
							<td>clamp(viewport height − 214, 150, 500)</td>
							<td>80</td>
							<td>Full available width minus 8px per side, below media</td>
						</tr>
						<tr>
							<td>M</td>
							<td>clamp(viewport height − 180, 300, 500)</td>
							<td>80</td>
							<td>Three grid columns</td>
						</tr>
						<tr>
							<td>L</td>
							<td>clamp(viewport height − 194, 340, 600)</td>
							<td>80</td>
							<td>Four grid columns</td>
						</tr>
						<tr>
							<td>XL</td>
							<td>clamp(viewport height − 236, 400, 700)</td>
							<td>112</td>
							<td>Four grid columns</td>
						</tr>
						<tr>
							<td>2XL</td>
							<td>clamp(viewport height − 216, 400, 800)</td>
							<td>Up to 138, constrained to the available left space</td>
							<td>Four grid columns</td>
						</tr>
						<tr>
							<td>3XL</td>
							<td>Usable height − 112</td>
							<td>138</td>
							<td>Inside the right pane</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>
				Measurements exclude safe areas. On 2XL, the media strip also stays within 7% of the
				viewport width.
			</p>
			<p>
				Swipe vertically over the media strip to scroll the page. A long summary scrolls inside its
				panel first. Once you reach its edge, the next swipe moves the page.
			</p>
		</div>
	</Section>
	<Section section={topic('seven-sizes-in-the-public-demo', 'Demo sizes')}>
		<div class="prose">
			<p>Compare the same detail page at the seven viewport widths. Measurements use CSS pixels.</p>
			<h3>XS: 375px wide</h3>
			<p>
				<img
					src="/documentation/images/detail-xs.png"
					alt="Detail-page layout showing the model, summary, media selector and content at the illustrated width"
					loading="lazy"
				/>
			</p>
			<p><em>XS · Compact navigation and a horizontal rail.</em></p>
			<h3>S: 720px wide</h3>
			<p>
				<img
					src="/documentation/images/detail-s.png"
					alt="Detail-page layout showing the model, summary, media selector and content at the illustrated width"
					loading="lazy"
				/>
			</p>
			<p><em>S · The summary can continue below the fold.</em></p>
			<h3>M: 1024px wide</h3>
			<p>
				<img
					src="/documentation/images/detail-m.png"
					alt="Detail-page layout showing the model, summary, media selector and content at the illustrated width"
					loading="lazy"
				/>
			</p>
			<p><em>M · The media rail moves to the side.</em></p>
			<h3>L: 1440px wide</h3>
			<p>
				<img
					src="/documentation/images/detail-l.png"
					alt="Detail-page layout showing the model, summary, media selector and content at the illustrated width"
					loading="lazy"
				/>
			</p>
			<p><em>L · The summary occupies four columns.</em></p>
			<h3>XL: 1700px wide</h3>
			<p>
				<img
					src="/documentation/images/detail-xl.png"
					alt="Detail-page layout showing the model, summary, media selector and content at the illustrated width"
					loading="lazy"
				/>
			</p>
			<p><em>XL · Navigation gains its top inset and satellite controls.</em></p>
			<h3>2XL: 2000px wide</h3>
			<p>
				<img
					src="/documentation/images/detail-2xl.png"
					alt="Detail-page layout showing the model, summary, media selector and content at the illustrated width"
					loading="lazy"
				/>
			</p>
			<p><em>2XL · Content still follows the overview in document flow.</em></p>
			<h3>3XL: 2456px wide</h3>
			<p>
				<img
					src="/documentation/images/detail-3xl.png"
					alt="Detail-page layout showing the model, summary, media selector and content at the illustrated width"
					loading="lazy"
				/>
			</p>
			<p><em>3XL · The reading pane keeps the section links close to the text.</em></p>
		</div>
	</Section>
	<Section section={topic('docking-while-reading', 'Docking')}>
		<div class="prose">
			<p>
				As the overview scrolls away, the compact header takes over. <a
					href="/features/detail-pages/#submenu-and-scroll-header"
				>
					Watch the handover
				</a>.
			</p>
			<p>
				The header fades in as the minimap docks and reaches full opacity when the original strip
				disappears. As space narrows, quantity disappears first, then price. The title and action
				remain.
			</p>
			<p>
				The compact action appears when more than half of the original action is covered. Other
				fields wait until their originals are fully covered.
			</p>
			<p>
				The docked model centres vertically in the header, excluding the submenu. Tall models align
				to the safe top edge to avoid clipping.
			</p>
			<p>
				The same section menu docks just below the header, preserving keyboard focus. On XS and S it
				is 44px tall. Swipe sideways to reach additional links. As you scroll through the page, the
				highlight and underline glide to the current section and settle there even if you stop
				between two camera positions. With reduced motion enabled, the selection changes
				immediately.
			</p>
		</div>
	</Section>
	<Section section={topic('zoom-and-fullscreen', 'Zoom and fullscreen')}>
		<div class="prose">
			<p>Zoom gives the model more space by moving nearby panels towards the edge.</p>
			<p>
				Use the wheel to scroll the page. Hold Ctrl and turn the wheel to zoom the model. A trackpad
				pinch also zooms the model. Browser keyboard zoom stays available.
			</p>
			<p>
				Drag with the left button to rotate or the right button to pan. On touchscreens, drag the
				model with one finger. Drag outside it to scroll. Use two fingers to zoom and pan.
			</p>

			<p>Hidden controls leave the tab order until they become visible again.</p>
			<p>
				The minimap sits at the bottom left on XS and S, then moves to the top left from M. The
				tools stay at the top right.
			</p>

			<p>
				The <a href="/docs/advanced/reading-pane/">3XL reading pane</a> keeps the model in a fixed
				region. <a href="/docs/detail-pages/media/">Media and controls</a> explains how photos and video
				use that space.
			</p>
		</div>
	</Section>
	<Section section={topic('why-heights-are-bounded-not-universally-fixed', 'Height limits')}>
		<div class="prose">
			<p>
				A long translated button label can increase panel height. Test your longest label in a short
				window. At less than 512px of usable height, even a 3XL page switches to the scrolling
				layout.
			</p>
		</div>
	</Section>
</DocPage>
