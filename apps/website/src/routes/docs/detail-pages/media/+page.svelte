<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'ts',
			code: "media: [\n  { id: 'model', kind: 'minimap', label: '3D view' },\n  { id: 'front', kind: 'image', label: 'Front view', src: '/front.webp',\n    srcset: '/front-medium.webp 800w, /front.webp 1600w', sizes: '100vw',\n    thumbnail: '/front-small.webp', fit: 'contain', alt: 'Front of the enclosure' },\n  { id: 'assembly', kind: 'video', label: 'Assembly', src: '/assembly.webm', poster: '/assembly.webp',\n    captions: [{ src: '/assembly-en.vtt', language: 'en', label: 'English', default: true }] },\n  { id: 'demo', kind: 'youtube', label: 'Demonstration', videoId: 'M7lc1UVf-VE' }\n]\n"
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

<DocPage path="/docs/detail-pages/media/" showContentMenu>
	<Section section={topic('choose-media', 'Media entries')}>
		<GuidePreview
			media="rail-switch"
			href="/showcase/workbench/zyklop-speed/"
			label="Try the Zyklop Speed media rail"
		/>
		<div class="prose">
			<p>
				In <code>SpatialElementData.media</code>, give each view an ID and a label. “Side view”
				tells someone where the ports are. “Image 2” makes them guess.
			</p>
			<p>
				In Overview, press Right or Down for the next view and Left or Up for the previous one. The
				same keys work when the thumbnails move below the model on a phone.
			</p>
			<p>
				<a href="/showcase/consumer/logitech-brio-500/">Switch media on the Brio 500</a> or
				<a href="/docs/examples/media/">try the controls on a simple model</a>.
			</p>
		</div>
	</Section>
	<Section section={topic('introduction', 'Contain or cover?')}>
		<div class="prose">
			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
			<p>
				The viewer inserts a minimap when you omit it. Include a <code>minimap</code> entry to name the
				3D view yourself.
			</p>
			<p>
				Use a small <code>thumbnail</code> for the rail. In the full view, <code>srcset</code> and
				<code>sizes</code> let the browser choose a photo for the available space and screen density.
			</p>
			<p>
				Choose <code>contain</code> for cut-outs and technical drawings. Choose <code>cover</code> for
				photos that can lose their edges.
			</p>
			<p>
				<a href="/features/detail-pages/#interactive-minimap">See how zoom changes the minimap</a>
			</p>
		</div>
	</Section>
	<Section section={topic('a-shared-fit-separate-media-lifetimes', 'Switching views')}>
		<div class="prose">
			<p>
				Selecting a video replaces the model in the same frame. Native video loads metadata and
				waits for Play. Switching away pauses it and releases the source. A YouTube entry creates a
				privacy-enhanced player only while selected.
			</p>
			<p>
				Returning from another route starts in 3D. Check that the poster still makes sense if video
				cannot play.
			</p>
		</div>
	</Section>
	<Section section={topic('gesture-ownership', 'Gestures')}>
		<div class="prose">
			<p><img src="/documentation/images/input-zones.png" alt="" loading="lazy" /></p>

			<TableRegion label="Gesture ownership">
				<table>
					<thead>
						<tr>
							<th>State</th>
							<th>Free-area gesture</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>Flow detail, 3D</td>
							<td>Model contact rotates; outside scrolls</td>
						</tr>
						<tr>
							<td>Split detail, 3D</td>
							<td>Left of pane controls 3D; pane scrolls</td>
						</tr>
						<tr>
							<td>Split zoom, hidden pane</td>
							<td>Entire free viewport controls 3D</td>
						</tr>
						<tr>
							<td>Image/video</td>
							<td>Free areas scroll the document</td>
						</tr>
						<tr>
							<td>Native or embedded player UI</td>
							<td>Player owns its controls</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>
				Drag a video’s seek bar to scrub. Drag on the 3D model to rotate it. Each gesture stays with
				the control where it started, even if the pointer moves outside.
			</p>
		</div>
	</Section>
	<Section section={topic('device-orientation', 'Device tilt')}>
		<div class="prose">
			<p>
				<a href="/docs/interaction/orientation/">
					Configure device orientation for cards and detail pages
				</a>
			</p>

			<p><a href="/docs/examples/media/">Try switching between media types</a></p>
		</div>
	</Section>
</DocPage>
