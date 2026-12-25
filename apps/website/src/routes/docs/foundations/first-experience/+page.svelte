<script module lang="ts">
	export const examples = [
		{
			language: 'sh',
			code: 'npm install @spatial-elements/sveltekit@1.1.0 @page-sections/svelte@0.13.0 three@0.187.0'
		},
		{
			language: 'svelte',
			code: '\u003cscript lang="ts">\n  import \'@page-sections/svelte/styles.css\';\n  let { children } = $props();\n\u003c/script>\n\n{@render children()}'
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

<DocPage path="/docs/foundations/first-experience/" showContentMenu>
	<Section section={topic('install', 'Dependencies')}>
		<div class="prose">
			<p>
				Already have a SvelteKit 3 project? Run this in the folder with your <code>
					package.json
				</code>. If you have an empty folder,
				<a href="/docs/getting-started/diy/#install">create the app first</a>.
			</p>
			<CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
			<p>
				This example uses Node.js 24 and npm. Check the installed peers with <code>
					npm ls svelte @sveltejs/kit three
				</code> if npm reports a version conflict.
			</p>
		</div>
	</Section><Section section={topic('styles', 'Styles')}>
		<div class="prose">
			<p>Import the stylesheet once in <code>src/routes/+layout.svelte</code>.</p>
			<CodeBlock wrap {...examples[1]} highlighted={data.highlights[1]} />
		</div>
	</Section><Section section={topic('files', 'Model files')}>
		<div class="prose">
			<p>
				Place the GLB model, HDR lighting and fallback image in <code>static/</code>. Reference
				<code>static/studio.hdr</code>
				as <code>/studio.hdr</code>.
			</p>
			<p><a href="/docs/getting-started/diy/#assets">Download the four sample assets</a></p>
			<p>
				If your GLB uses Draco compression, serve the decoder files too and configure <a
					href="/docs/reference/components/#brand-stage-shell-draco-decoder-path"
				>
					<code>dracoDecoderPath</code>
				</a>
				on the shell. Uncompressed GLBs do not need that decoder.
				<a href="/docs/foundations/assets/">Models and element data</a> explains the required fields.
			</p>
		</div>
	</Section><Section section={topic('next', 'Next step')}>
		<div class="prose">
			<p>
				Next, <a href="/docs/foundations/page-shell/#persistent-layout">
					put the stage in the shared layout
				</a>. Open two routes under that layout to check that the header stays in place.
			</p>
		</div>
	</Section>
</DocPage>
