<script module lang="ts">
	export const examples = [];
</script>

<script lang="ts">
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
</script>

<DocPage path="/docs/detail-pages/accessibility/" showContentMenu>
	<Section section={topic('posters', 'Fallback images')}>
		<GuidePreview
			media="baseline"
			href="/features/foundations/#progressive-enhancement"
			label="Compare the page with and without JavaScript"
		/>
		<div class="prose">
			<p>
				Give each model a useful poster and describe its function in HTML. Include links for every
				action that would otherwise require a click inside the scene.
			</p>
			<p>
				<a href="/showcase/workbench/winkelschluessel/">Open the tool set</a>, disable JavaScript
				and reload. Can you still identify the product and reach its primary action?
			</p>
		</div>
	</Section><Section section={topic('input', 'Keyboard and touch')}>
		<div class="prose">
			<p>
				Tab through the page, open the primary link with Enter and change the media view without a
				mouse. Give photos useful alternative text and provide captions for videos.
			</p>
			<p>
				Try reduced motion. You should still be able to reach every part of the page, even when <a
					href="/docs/interaction/orientation/"
				>
					device tilt
				</a> and animated transitions are off.
			</p>
		</div>
	</Section><Section section={topic('verify', 'Accessibility checks')}>
		<div class="prose">
			<ul>
				<li>Can someone understand the item using its title, features and poster?</li>
				<li>Do links have useful labels and real destinations?</li>
				<li>Does the reading order still make sense on a narrow screen?</li>
				<li>Can someone reach the action and media controls using a keyboard?</li>
				<li>Are captions and alternatives available for media that carries meaning?</li>
			</ul>
		</div>
	</Section>
</DocPage>
