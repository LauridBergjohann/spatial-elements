<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [];
</script>

<script lang="ts">
	import WebsitePage from '#lib/WebsitePage.svelte';
	import { HeadingSection, Section } from '@page-sections/svelte';

	import DocFigure from '#lib/docs/DocFigure.svelte';
	import CollectionExample from '#lib/docs/CollectionExample.svelte';
</script>

<WebsitePage page={{ title: 'Spatial CardGrid' }} showContentMenu>
	<HeadingSection
		section={{
			id: 'page-heading',
			title: 'Spatial CardGrid',
			introduction: 'Help visitors compare objects in a responsive grid of linked cards.',
			headingLevel: 1,
			headingSize: 'l',
			background: { color: 'standard' }
		}}
	/>
	<Section
		section={{
			id: 'how-it-works',
			title: 'Cards on the shared content grid',
			headline: 'Cards on the shared content grid',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-card-grid-section">
					<code>SpatialCardGridSection</code>
				</a>
				takes a
				<a href="/docs/reference/components/#spatial-card-grid-section-section">
					<code>section</code>
				</a>
				object and a
				<a href="/docs/reference/components/#spatial-card-grid-section-list"><code>list</code></a>
				of
				<a href="/docs/reference/types/#spatial-collection-entry">
					<code>SpatialCollectionEntry</code>
				</a>
				values. Existing <code>SpatialListItem</code> arrays from <code>getSpatialListItems</code> still
				work. It uses Page Sections' ContentGrid and cards, with spatial models fitted into their media
				frames.
			</p>
			<p>
				<a href="/showcase/mixed/">Try the mixed grid and carousel</a> with reusable scenes, standalone
				objects and both overlay text colors.
			</p>
			<p>
				A <code>SpatialElement</code> is either a <code>SpatialObject</code> with geometry and an
				orbit or a <code>SpatialScene</code> with a positioned camera, an environment and zero or
				more placements. One object can contain an entire assembly. You can list the same source
				twice by giving each occurrence a distinct <code>itemKey</code>. A listing can also override
				the default link or use <code>href: null</code> for a display-only card.
			</p>
			<p>
				The title and media link to the same destination. Actions remain independent. An eyebrow
				keeps the accent color below the image. The title uses normal text color. A description
				appears when supplied. Cards have equal heights, and description text never exceeds the
				title's size.
			</p>
			<p>
				Use each element's <a href="/docs/reference/types/#spatial-element-data-grid-view">
					<code>gridView</code>
				</a>
				to set a separate
				<a href="/docs/reference/types/#spatial-collection-pose">
					<code>SpatialCollectionPose</code>
				</a>
				for the live card model. Its angles are in degrees and its scale multiplies the automatic fit.
				This leaves the carousel pose and detail camera independent. See
				<a href="/docs/sections/carousel/#model-poses">independent model poses</a> for the shared fields.
			</p>
			<DocFigure
				name="collections"
				alt="A CardGrid makes all items visible for comparison, while a Carousel emphasizes one at a time."
				caption="Use a grid for browsing and comparing a collection."
			/>
		</div>
	</Section><Section
		section={{
			id: 'settings',
			title: 'Choose size and media framing',
			headline: 'Choose size and media framing',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#spatial-card-grid-section-card-size">
					<code>cardSize</code>
				</a>
				accepts <code>s</code>, <code>m</code> or <code>l</code>. Medium cards occupy three columns
				on the twelve-column L container grid, giving four cards per row. The grid chooses suitable
				spans as its container changes. Leave
				<a href="/docs/reference/components/#spatial-card-grid-section-item-span">
					<code>itemSpan</code>
				</a> unset unless you need explicit column allocation.
			</p>
			<p>
				<a href="/docs/reference/components/#spatial-card-grid-section-media-aspect">
					<code>mediaAspect</code>
				</a>
				chooses the media frame: square, 3:2 or 4:3. Spatial cards default to square and
				<a href="/docs/reference/components/#spatial-card-grid-section-media-fit">
					<code>mediaFit</code>
				</a>
				defaults to contain, so the full object fits. With <code>contentPlacement="below"</code> the
				text has its own height. With <code>contentPlacement="overlay"</code>, the aspect ratio
				applies to the whole card. Images cover the card. The object fit reserves space above the
				copy and scene previews shift their framing upward. Long overlay copy scrolls within a
				keyboard-focusable region.
				<code>textTone="light"</code> uses white text over a dark gradient by default. Use
				<code>textTone="dark"</code> for dark text over a light gradient.
			</p>
			<p>
				The frame and labels stay still. As the pointer approaches the card, the model turns or the
				scene camera moves. Motion continues over the caption. The shell's device orientation option
				also applies to visible previews. Reduced motion suppresses parallax. See <a
					href="/docs/sections/hero/#reusable-scenes"
				>
					how to share a scene
				</a>.
			</p>
			<p>
				Drag an object to inspect it from all sides. Dragging a scene orbits a fixed target with
				continuous rotation on both axes. The surface fades when viewed from below. To limit the
				angles, set <code> camera.orbit.previewYaw </code>
				and
				<code>camera.orbit.previewPitch</code> in degrees. On touchscreens, start horizontally over the
				media to turn, or vertically to scroll, including over the caption. A tap opens the link. Turning
				persists while browsing the grid and resets on navigation.
			</p>
			<p>
				<a href="/docs/reference/components/#spatial-card-grid-section-card-tone">
					<code>cardTone</code>
				</a>
				selects a standard or muted surface.
				<a href="/docs/reference/components/#spatial-card-grid-section-card-shadow">
					<code>cardShadow</code>
				</a>
				adds a resting shadow; hover and keyboard focus provide a highlight even without one. These are
				component properties, not fields inside
				<a href="/docs/reference/components/#spatial-card-grid-section-section">
					<code>section</code>
				</a>.
			</p>
			<p>
				<a href="/docs/reference/types/#spatial-card-grid-options">
					Inspect every CardGrid option →
				</a>
			</p>
		</div>
	</Section><CollectionExample kind="grid" /><Section
		section={{
			id: 'real-collection',
			title: 'A complete collection',
			headline: 'A complete collection',
			background: { color: 'standard' }
		}}
	>
		<div class="prose">
			<p>
				See the <a href="/showcase/workbench/">Workbench collection</a> for model cards with real
				product content. For filtering, repeated elements and explicit spans, open
				<a href="/docs/examples/cards/">Card layouts</a>.
			</p>
			<p>
				Keep stable IDs when reordering. Use a distinct <a
					href="/docs/reference/types/#spatial-list-item-item-key"
				>
					<code>itemKey</code>
				</a> if the same element occurs more than once within the section. Supply posters so the collection
				remains useful before rendering starts.
			</p>
		</div>
	</Section>
</WebsitePage>
