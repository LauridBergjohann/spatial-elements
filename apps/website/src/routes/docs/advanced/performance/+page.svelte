<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'powershell',
			code: "$env:PROFILE_WIDTH='1098'\n$env:PROFILE_HEIGHT='831'\n$env:PROFILE_DPR='2'\nnpm.cmd run profile:demo -- my-surface\n"
		},
		{
			language: 'svelte',
			code: '\u003cBrandStageShell {theme}\n  renderSettings={{ maxPixelRatio: 1, maxPixels: 2_073_600 }}>\n  {@render children()}\n\u003c/BrandStageShell>\n'
		},
		{
			language: 'ts',
			code: "// scripts/models.mjs\nimport { defineSpatialAsset } from '@spatial-elements/core/assets'\nimport { writeFile } from 'node:fs/promises'\n\nconst low = await defineSpatialAsset('static/truck-low.glb', '/truck-low.glb')\nconst high = await defineSpatialAsset('static/truck.glb', '/truck.glb')\nconst geometry = { low, high, heroLod: 'auto', heroLodPixels: 320 }\nawait writeFile('src/lib/truck.json', JSON.stringify(geometry))"
		},
		{
			language: 'ts',
			code: "import { isSpatialResource, validateSpatialResource, validateSpatialScene }\n  from '@spatial-elements/core/spatial-element/validation'\n\nexport function readModel(json: string) {\n  const model: unknown = JSON.parse(json)\n  if (isSpatialResource(model)) return model\n  throw new Error(JSON.stringify(validateSpatialResource(model)))\n}\n\nexport function reviewScene(json: string) {\n  return validateSpatialScene(JSON.parse(json))\n}"
		}
	];
</script>

<script lang="ts">
	import TableRegion from '#lib/docs/TableRegion.svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<DocPage path="/docs/advanced/performance/" showContentMenu>
	<Section section={topic('optional-loading', 'Model loading')}>
		<div class="prose">
			<p>
				Run <code>node scripts/models.mjs</code> before building. The Node-only helper reads GLB 2.0 files
				and generates a revision from their contents, decoder requirements, byte size, material and triangle
				counts and rest-pose bounds when available. It leaves mesh simplification to your modelling tools.
				Use the same origin and axes for both exports.
			</p>
			<CodeBlock wrap {...examples[2]} highlighted={data.highlights[2]} />
			<p>
				Use the generated pair as the object’s geometry. With <code>heroLod: 'auto'</code>, the hero
				starts with the low mesh and requests high when the projected bounds reach 320 CSS pixels on
				their longest edge. It returns to low below 256 pixels. Set
				<code>heroLodPixels</code> to tune this threshold. Cards and detail pages keep their own policies.
			</p>
		</div>
		<div class="prose">
			<p>
				Load the page with an empty browser cache and watch the network panel. The title, link and
				poster should appear before the model is ready. If a single card downloads a large mesh,
				check <code>geometry.low</code> first.
			</p>
			<ol>
				<li>
					Compare the <a href="/docs/getting-started/diy/#assets">two sizes of the sample model</a>.
					A card needs fewer triangles than a close-up.
				</li>
				<li>Keep the pivot and scale identical so the model stays still when detail arrives.</li>
				<li>Reuse the same lighting URL across views. Start with a 1K environment.</li>
			</ol>
			<h3>Checking a saved manifest</h3>
			<p>
				Before passing JSON to the renderer, check each resource for URL, format, revision, required
				decoders and optional metadata bounds. Each issue includes a field path and a code. The
				optional module runs without Node, network requests or a GPU.
			</p>
			<CodeBlock wrap {...examples[3]} highlighted={data.highlights[3]} />
			<p>
				The scene check also covers camera vectors, placement IDs, image references and environment
				objects. Verify linked pages and media against your own content index. Use <code>
					defineSpatialAsset
				</code> at build time to inspect actual GLB bytes.
			</p>
		</div>
	</Section>
	<Section section={topic('introduction', 'Pixel budget')}>
		<p>
			Pass a budget to the shared shell. The first limit caps pixel density. The second caps total
			area on large screens. Neither changes HTML or model geometry.
		</p>
		<CodeBlock wrap {...examples[1]} highlighted={data.highlights[1]} />
		<p>
			If thin edges look jagged, try <code>maxPixelRatio: 1.5</code>. On a large monitor the area
			limit may already be lower, so raising the ratio alone can have no effect.
		</p>
	</Section>
	<Section section={topic('measurement-conditions', 'Profile a scene')}>
		<div class="prose">
			<p>
				Set <code>diagnostics</code> on <code>BrandStageShell</code> during development or open
				<a href="/showcase/consumer/?diagnostics=1" data-sveltekit-reload>
					the desk with diagnostics
				</a>. Move the pointer to compare active frame intervals, draw calls, rendered triangles,
				shadow lights, loaded levels and the estimated asset cache size. Idle scenes stop submitting
				frames. CPU time covers stage submission. GPU query time appears on supported devices. The
				first draw is measured from the start of observation. Profiling adds overhead.
			</p>
		</div>
		<div class="prose">
			<p>
				Use a production build on the target device. Record the browser, viewport, display scale and
				power mode. Compare a cold visit with a second visit.
			</p>
			<TableRegion label="Change one variable at a time">
				<table>
					<thead><tr><th>Symptom</th><th>Check first</th></tr></thead><tbody>
						<tr>
							<td>Poster lingers</td><td>
								Inspect GLB and HDR transfer sizes and decoder requests.
							</td>
						</tr>
						<tr>
							<td>Orbit stutters</td><td>
								Reduce the pixel budget once. If that helps, compare blur and shadows before
								simplifying geometry.
							</td>
						</tr>
						<tr>
							<td>Navigation pauses</td><td>
								Measure <a href="/docs/advanced/transitions/">
									first movement and destination readiness
								</a> separately.
							</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
		</div>
	</Section>
	<Section section={topic('reproduce-and-tune', 'Run the benchmark')}>
		<p>
			From the repository root in PowerShell, run the same scenario before and after a change. Keep
			other GPU workloads idle.
		</p>
		<CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
		<p>
			Compare median frame time with the slowest frames. Look for repeated stalls during drag,
			scroll or zoom.
		</p>
	</Section>
</DocPage>
