<script lang="ts">
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import DocFigure from '#lib/docs/DocFigure.svelte';
</script>

<DocPage path="/docs/detail-pages/responsive-layout/" showContentMenu>
	<Section section={topic('composition', 'Screen sizes')}>
		<div class="prose">
			<p>
				On a phone, the model comes first and the properties panel follows it. On a laptop, the two
				sit side by side.
			</p>
			<DocFigure
				name="detail-layout"
				alt="Regular layouts place sections below the model. Ultrawide layouts place a scrolling reading pane to its right."
				caption="The same element and sections support both compositions. You do not author a separate desktop page."
			/>
			<p>
				The <a href="/docs/foundations/layout/">responsive-layout foundation</a> defines the layout sizes.
				The ultrawide composition starts at 3XL, with at least 512 CSS pixels of usable height. Shorter
				windows keep the regular flow.
			</p>
		</div>
	</Section>
	<Section section={topic('docking', 'Docking')}>
		<GuidePreview
			media="docking"
			href="/showcase/exclusive/chronograph/"
			label="Try the compact header on the chronograph"
		/>
		<div class="prose">
			<p>
				As the overview leaves the viewport, the title and action move into a compact header. The
				section menu docks just below it.
			</p>
			<p>Use real fragment links to reach headings. Keep labels short enough for a phone.</p>
			<p><a href="/docs/examples/docking/">Try docking with short and long sections →</a></p>
		</div>
	</Section>
	<Section section={topic('ultrawide', 'Ultrawide screens')}>
		<div class="prose">
			<p>
				On 3XL the object stays on the left while the reading pane carries the summary and sections
				on the right.
			</p>
			<p>
				Let the document scroll. Adding <code>overflow: auto</code> to the reading pane gives it a separate
				scroll position, so the camera can lose track of the section in view.
			</p>
			<p><a href="/docs/examples/pane/">Resize the reading pane example</a></p>
		</div>
	</Section>
	<Section section={topic('footer', 'Footer')}>
		<div class="prose">
			<p>
				Keep the footer in <code>BrandStageShell</code> so the page can make room for it as you reach
				the end.
			</p>
			<p>
				<a href="/showcase/consumer/logitech-brio-500/">Open Brio 500</a>, scroll to the footer and
				back, then repeat in a narrow window.
			</p>
		</div>
	</Section>
</DocPage>
