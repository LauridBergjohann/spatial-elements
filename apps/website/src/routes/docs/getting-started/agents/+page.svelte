<script lang="ts">
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import AgentBrief from '#lib/docs/AgentBrief.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<DocPage path="/docs/getting-started/agents/" showContentMenu>
	<Section section={topic('start', 'Start with one page')}>
		<div class="prose">
			<p>
				Suppose your shop already sells a desk lamp. You want buyers to turn it around and find the
				switch. Your agent needs the product route, the model and one constraint that’s easy to
				miss. The existing cart must still work.
			</p>
			<p>
				Open the project root in your coding tool. Before asking for code, find these three things
				together.
			</p>
			<ol>
				<li>
					<strong>The route.</strong> Paste the product URL. Ask which SvelteKit page loads it and which
					layout it shares with the collection.
				</li>
				<li>
					<strong>The source of truth.</strong> Point to the product ID, title and price in your loader
					or CMS. Ask the agent to read them from there so a price change reaches both views.
				</li>
				<li>
					<strong>The files.</strong> Supply a GLB, HDR environment and poster. If you have one
					model, use it for both <code>geometry.low</code> and <code>geometry.high</code> for the first
					pass.
				</li>
			</ol>
			<p>
				Starting from scratch? Choose “Empty folder” below. You can use the <a
					href="/docs/getting-started/diy/#assets"
				>
					sample files
				</a> until your own model is ready.
			</p>
		</div>
	</Section>
	<Section section={topic('prompt', 'Write a project brief')}>
		<p>
			Choose a task and replace the lamp example with your own details. Copy the brief into your
			agent’s chat.
		</p>
		<AgentBrief />
		<details>
			<summary>What if my agent can’t read the documentation?</summary>
			<p>
				Paste a working example from the <a href="/docs/sections/playground/">
					collection playground
				</a>
				and the props for the <a href="/docs/reference/components/">component</a> you want. Ask the agent
				to compare the example with the types installed in your project. If they differ, ask which change
				would be needed before upgrading anything.
			</p>
		</details>
	</Section>
	<Section section={topic('iterate', 'Check the first change')}>
		<div class="prose">
			<p>
				Ask for a preview before adding more pages. On the lamp page, turn the model until you see
				the switch. Add the lamp to your cart. Reload the product URL and check the cart again.
			</p>
			<p>
				If something breaks, give the agent the shortest path to the failure. For example, if the
				product disappears when you go back, try this follow-up.
			</p>
			<CodeBlock
				wrap
				language="text"
				code={'Open /products/ and click the lamp card. Then use browser Back.\nThe grid returns but the lamp is missing until I reload.\nCompare the item ID and model URLs on both routes. Check whether BrandStageShell remounts.\nReproduce the problem before making a change, then run the same steps again.'}
			/>
			<p>
				<a href="/docs/advanced/transitions/">Check transition requirements</a> if a direct link works
				but navigation between pages looks wrong.
			</p>
		</div>
	</Section>
	<Section section={topic('context', 'Keep project rules in AGENTS.md')}>
		<div class="prose">
			<p>
				Save decisions you want the next session to keep. Add the relevant lines to your project’s <code>
					AGENTS.md
				</code>, or paste them into the task if your tool doesn’t read that file.
			</p>
			<CodeBlock
				wrap
				filename="AGENTS.md"
				language="text"
				code={'# Product pages\n- Read product data from the existing route loader. Keep IDs stable across cards and detail pages.\n- Share BrandStageShell in the nearest common layout. Import public components from @spatial-elements/sveltekit.\n- Use static/models/ for GLBs. Serve static/models/lamp.glb at /models/lamp.glb.\n- Keep the poster, product name and purchase link usable without WebGPU.\n- Run npm run check and npm run build. Verify the product URL, the card link and Back.'}
			/>
			<p>
				Contributing to Spatial Elements itself? Use the <a href="/documentation/AGENTS.md">
					repository instructions
				</a> for package boundaries and test commands.
			</p>
		</div>
	</Section>
</DocPage>

<style>
	summary {
		cursor: pointer;
		color: var(--ps-accent);
		font-weight: 600;
	}
	details {
		margin-top: 1.2rem;
	}
	p {
		line-height: 1.6;
		max-width: 70ch;
	}
</style>
