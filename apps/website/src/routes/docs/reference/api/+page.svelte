<script module lang="ts">
	export const examples = [
		{
			language: 'ts',
			code: "import { getSpatialListItems, findSpatialElement } from '@spatial-elements/sveltekit';\nimport { elements } from '#lib/elements.ts';\n\nconst items = getSpatialListItems(elements, '/studio/elements');\nconst cube = findSpatialElement(elements, 'cube');"
		},
		{
			language: 'ts',
			code: "import { createSpatialTheme } from '@spatial-elements/sveltekit';\n\nconst theme = createSpatialTheme({\n  id: 'studio', name: 'My collection',\n  colors: { accent: '#007b5e' },\n  sectionBackgrounds: { standard: '#ffffff', muted: '#f2f2f2' }\n});"
		}
	];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<DocPage path="/docs/reference/api/" showContentMenu>
	<Section section={topic('introduction', 'Component props')}>
		<div class="prose">
			<p>
				Start at <a href="/docs/reference/components/">component props</a> for markup and
				<a href="/docs/reference/types/">data types</a> for object fields.
			</p>
			<p>
				Import the SvelteKit components and helpers from <code>@spatial-elements/sveltekit</code>.
			</p>
		</div>
	</Section><Section
		section={topic('ownership-which-setting-belongs-where', 'Where settings belong')}
	>
		<div class="prose">
			<ul>
				<li>
					<a href="/docs/reference/types/#spatial-theme-options">
						<code>SpatialThemeOptions</code>
					</a> belongs to the layout: namespace, colors and surface appearance.
				</li>
				<li>
					<a href="/docs/reference/types/#content-page-data"><code>ContentPageData</code></a>
					describes a content route.
					<a href="/docs/reference/components/#content-page-hdr"><code>ContentPage.hdr</code></a> supplies
					its collection lighting.
				</li>
				<li>
					<a href="/docs/reference/types/#spatial-element-data"><code>SpatialElementData</code></a> describes
					one object and its detail environment.
				</li>
				<li>
					<a href="/docs/reference/types/#spatial-element-section-definition">
						<code>SpatialElementSectionDefinition</code>
					</a> describes one page-local section.
				</li>
				<li>
					<a href="/docs/reference/types/#spatial-card-grid-options">
						<code>SpatialCardGridOptions</code>
					</a> controls card presentation; it does not belong inside the section object.
				</li>
			</ul>
		</div>
	</Section><Section section={topic('element-data', 'Element data')}>
		<div class="prose">
			<p>
				Use <code>getSpatialListItems</code> in the collection loader and
				<code>findSpatialElement</code>
				in the detail loader. Repeated cards share the same element ID. Give each occurrence its own
				<code>itemKey</code>.
			</p>
			<CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
			<p>
				Check every item’s <code>href</code> directly. The helper builds paths but SvelteKit still needs
				a matching route.
			</p>
		</div>
	</Section><Section section={topic('geometry-details', 'Geometry')}>
		<div class="prose">
			<p>Use GLB URLs for the low and high meshes. Reuse a URL while prototyping.</p>
			<p>
				If your pipeline exports <code>SpatialElementAssetResource</code> objects, keep the bounds and
				manifest with the model pair. Verify scale against a known measurement before sharing the coordinate
				frame.
			</p>
		</div>
	</Section><Section section={topic('shared-theme', 'Theme defaults')}>
		<div class="prose">
			<p>
				<code>createSpatialTheme</code> fills in missing values from the defaults. Keep the same ID when
				switching palettes.
			</p>
			<CodeBlock wrap {...examples[1]} highlighted={data.highlights[1]} />
			<p>
				<code>resolveSpatialThemeRadii</code> resolves control and panel roles.
				<code>resolveSpatialSectionBackgrounds</code> resolves standard and muted colors. Use these when
				composing your own controls around the high-level components.
			</p>
		</div>
	</Section><Section section={topic('svelte-components', 'Custom summaries')}>
		<div class="prose">
			<p>
				The shell’s summary snippet receives <a
					href="/docs/reference/types/#spatial-summary-context"
				>
					<code>SpatialSummaryContext</code>
				</a>. Define it synchronously in the shared layout so inputs and other stateful content can
				stay mounted across presentations. The
				<a href="/docs/detail-pages/summaries/">summary guide</a> includes a complete custom component.
			</p>
			<p>
				Call <code>createCatalogEndpointAction</code> in a child of the shell. Attach it to the title
				and any other text you want to move between views.
			</p>
			<p>
				Use <code>targetPresentation: 'dock'</code> only for links to sections that open with the
				header fully docked. See
				<a href="/docs/advanced/transitions/#hero-and-compact-destinations">docked destinations</a> for
				the experimental transition.
			</p>
		</div>
	</Section><Section section={topic('renderer-infrastructure', 'Rendering')}>
		<div class="prose">
			<p>
				<a href="/docs/reference/components/#brand-stage-shell-render-settings">
					<code>BrandStageShell.renderSettings</code>
				</a>
				accepts
				<a href="/docs/reference/types/#stage-render-settings"><code>StageRenderSettings</code></a>.
				The defaults limit pixel ratio to 1 and rendered area to 2,073,600 pixels; the tighter
				budget wins. DOM text keeps its native resolution. See
				<a href="/docs/advanced/performance/">Performance</a>.
			</p>
			<p>
				<a href="/docs/reference/components/#brand-stage-shell-draco-decoder-path">
					<code>dracoDecoderPath</code>
				</a> points to a host-served decoder directory with a trailing slash. The default is /assets/draco/gltf/.
				The package does not install models or decoders into your application’s static directory. Meshopt
				uses the Three.js decoder dependency.
			</p>
		</div>
	</Section>
</DocPage>
