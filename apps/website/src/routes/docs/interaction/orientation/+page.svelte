<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [];
</script>

<script lang="ts">
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
</script>

<DocPage path="/docs/interaction/orientation/" showContentMenu>
	<Section section={topic('introduction', 'Enable tilt')}>
		<GuidePreview
			media="tilt"
			href="/features/foundations/#device-orientation"
			label="Compare tilt with mouse hover"
		/>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-card-grid-section">Cards</a> and
				<a href="/docs/reference/components/#spatial-carousel-section">carousels</a>
				respond to tilt automatically. For detail views and minimaps, enable
				<a href="/docs/reference/components/#brand-stage-shell-device-orientation">
					deviceOrientation
				</a>
				on <a href="/docs/reference/components/#brand-stage-shell">BrandStageShell</a>. The model
				moves while text and controls stay still.
			</p>
			<p>
				Test on HTTPS with a sensor-equipped device. Permission denial, missing sensor readings and
				reduced motion all leave the page usable.
			</p>
			<p>
				<a href="/showcase/consumer/">Try the desk scene on a phone</a>. Hold the phone still while
				the sensor calibrates, then tilt it gently.
			</p>
			<p>
				The initial pose becomes the neutral position. Rotation is smoothed and bounded so small
				hand movements stay subtle.
			</p>
			<details>
				<summary>How tilt is calibrated</summary>
				<ul>
					<li>The first reading sets the centre. Rotating the screen resets it after 300 ms.</li>
					<li>
						Yaw, pitch and roll oppose the device movement and stop at 16°, 10° and 6° respectively.
					</li>
					<li>
						Small movements are filtered. A sudden turn or a gap in readings resets the centre.
					</li>
					<li>Visible sections share one listener. Hidden pages and reduced motion suspend it.</li>
				</ul>
			</details>
		</div>
	</Section>
	<Section section={topic('hardware-acceptance-pass', 'Test on a phone')}>
		<div class="prose">
			<p>
				Test on a phone over HTTPS. Check portrait, landscape, permission denied and a return from
				another browser tab.
			</p>
			<ol>
				<li>
					Open a product, hold the phone still, then tilt it. The model and minimap should turn
					together.
				</li>
				<li>Rotate to landscape. The current angle becomes the new centre.</li>
				<li>
					Turn on reduced motion and reload. You should still be able to rotate the model by
					dragging.
				</li>
			</ol>
			<p>
				A simulated sensor can check event handling. Use a physical phone to judge motion and
				sensitivity.
			</p>
			<p><a href="https://www.w3.org/TR/orientation-event/">Device orientation events</a></p>
		</div>
	</Section>
	<Section section={topic('automatic-access', 'Sensor access')}>
		<div class="prose">
			<p>
				The shell reuses sensor permission. If the browser needs a gesture, the next ordinary
				internal link click can trigger the prompt. Downloads, external links and new tabs are
				excluded. A denied request is remembered for the rest of the document’s lifetime.
			</p>
		</div>
	</Section>
	<Section section={topic('scroll-and-viewport-changes', 'Scrolling')}>
		<div class="prose">
			<p>
				Scrolling and touch pause the tilt effect. Open a product from a tilted card and hold your
				phone still as the model settles. Your current grip becomes the new centre. Tilt the phone
				again to move the model.
			</p>
		</div>
	</Section>
	<Section section={topic('carousel-camera', 'Carousel tilt')}>
		<div class="prose">
			<p>The carousel moves its shared camera. Watch the neighbouring objects as you tilt.</p>
		</div>
	</Section>
	<Section section={topic('mouse-proximity', 'Mouse hover')}>
		<div class="prose">
			<p>
				Move the pointer across the carousel to preview an item. Dragging still changes the
				selection.
			</p>
		</div>
	</Section>
</DocPage>
