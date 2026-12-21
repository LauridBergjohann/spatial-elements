<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'ts',
			code: "import { createSpatialTheme } from '@spatial-elements/sveltekit';\n\nexport const light = createSpatialTheme({\n  id: 'collection', name: 'Collection',\n  sectionBackgrounds: { standard: '#ffffff', muted: '#f5f7f9' }\n});\nexport const dark = createSpatialTheme({\n  ...light,\n  background: '#121923',\n  sceneBackground: { tint: '#0e1622', tintIntensity: 0.86 },\n  panelTheme: { ...light.panelTheme, tint: '#172434', tintOpacity: 0.82 },\n  dockedPanelTheme: { ...light.dockedPanelTheme, tint: '#172434', tintOpacity: 0.94 },\n  sectionTheme: { ...light.sectionTheme, tint: '#172434', tintOpacity: 0.9 },\n  sectionBackgrounds: { standard: '#172434', muted: '#243548' },\n  colors: { ink: '#edf4fc', body: '#c8d6e7', accent: '#80bfff', onAccent: '#102438', tabBackground: '#243548' },\n  minimapTheme: { ...light.minimapTheme, viewportColor: '#80bfff' },\n  interactionTheme: { ...light.interactionTheme, outlineColor: '#80bfff' }\n});\n"
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { BrandStageShell, ButtonGroup, resolveSpatialThemeRadii } from '@spatial-elements/sveltekit';\n  import { light, dark } from './themes';\n  let { children } = $props();\n  let colorScheme = $state\u003c'light' | 'dark'>('light');\n  const theme = $derived(colorScheme === 'dark' ? dark : light);\n\u003c/script>\n\n\u003cBrandStageShell {theme} {colorScheme}>\n  \u003cButtonGroup label=\"Appearance\"\n    shape={{ ...theme.panelShape, radius: resolveSpatialThemeRadii(theme).control }} theme={theme.panelTheme}\n    items={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}\n    value={colorScheme} onchange={(value) => { colorScheme = value === 'dark' ? 'dark' : 'light'; }} />\n  {@render children()}\n\u003c/BrandStageShell>\n"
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

<DocPage path="/docs/interaction/themes/" showContentMenu>
	<Section section={topic('introduction', 'Colour mode')}>
		<div class="prose">
			<p>
				When a visitor switches to dark mode, the HTML header and the 3D controls should change in
				the same frame. Keep the selected mode in your layout and pass it to both shells.
			</p>
		</div>
	</Section>
	<Section section={topic('define-two-palettes', 'Palettes')}>
		<div class="prose">
			<p>
				Give both palettes the same theme ID. Choose colours for text, controls and section
				backgrounds in each palette.
			</p>

			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
			<p>
				If the room behind a model is too bright, change <code>sceneBackground.tintIntensity</code>
				or <code>blurriness</code>. The HDR still lights the object. Remove the override to restore
				its own backdrop.
			</p>
			<p>
				Set <code>sectionBackgrounds</code> for the standard and muted sections.
				<code>ContentPage.background</code> changes the flat colour behind them. Panel tint affects the
				glass alone.
			</p>
			<p>
				Try <code>radii: &#123; control: 12, panel: 16 &#125;</code> for tighter corners on buttons
				than on panels. <code>resolveSpatialThemeRadii(theme)</code> also handles older themes with
				only <code>panelShape.radius</code>.
			</p>
		</div>
	</Section>
	<Section section={topic('supply-the-resolved-theme', 'Apply a theme')}>
		<div class="prose">
			<CodeBlock
				wrap
				code={examples[1].code}
				language={examples[1].language}
				highlighted={data.highlights[1]}
			/>
			<p>
				Update <code>theme</code> and <code>colorScheme</code> on the mounted shell. Recreating it interrupts
				the scene. The app decides whether to remember the choice or use the system preference.
			</p>
			<p><a href="/showcase/industrial/">Compare the hall in both modes</a></p>
		</div>
	</Section>
	<Section section={topic('reuse-buttongroup', 'Button groups')}>
		<div class="prose">
			<p>
				Use <code>ButtonGroup</code> for a controlled switch. Bind selection to the mode your app already
				stores.
			</p>
			<TableRegion label="Reuse ButtonGroup">
				<table>
					<thead>
						<tr>
							<th>Property</th>
							<th>Meaning</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>
								<a href="/docs/reference/components/#brand-stage-shell-items"><code>items</code></a>
							</td>
							<td>
								Readonly array of <code>
									&#123; value, label, tooltip?, disabled?, selection? &#125;
								</code>. Values must be unique.
							</td>
						</tr>
						<tr>
							<td><code>value</code></td>
							<td>Selected value; omit to leave all buttons unselected.</td>
						</tr>
						<tr>
							<td><code>onchange</code></td>
							<td>Called with the clicked value, including clicks on the current selection.</td>
						</tr>
						<tr>
							<td>
								<a href="/docs/reference/types/#spatial-element-media-item-label">
									<code>label</code>
								</a>
							</td>
							<td>Accessible name of the group.</td>
						</tr>
						<tr>
							<td><code>content</code></td>
							<td>
								Optional <code>Snippet&lt;[ButtonGroupItem]&gt;</code> for icons or custom content. Otherwise
								displays the label.
							</td>
						</tr>
						<tr>
							<td><code>iconOnly</code></td>
							<td>Fixed 40px button width; default false uses intrinsic text width.</td>
						</tr>
						<tr>
							<td>
								<code>shape</code>,
								<a href="/docs/reference/components/#brand-stage-shell-theme"><code>theme</code></a>
							</td>
							<td>
								Same appearance contract as Panel. Finite radius values are clamped only at zero;
								nonfinite values use 12px. Content inset is zero. Pass the resolved theme control
								radius for theme-aware controls.
							</td>
						</tr>
						<tr>
							<td><code>disabled</code>, <code>visible</code></td>
							<td>Disable the group or temporarily hide its contents.</td>
						</tr>
						<tr>
							<td>
								<code>focusReactive</code>, <code>focusAnchor</code>,
								<code>transitionGroup</code>
							</td>
							<td>Optional integration with stage focus and transitions.</td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>
				Use a short translated label for each choice. It doubles as the tooltip. The selected button
				exposes <code>aria-pressed</code> to assistive technology.
			</p>
		</div>
	</Section>
	<Section section={topic('compare-themes', 'Theme examples')}>
		<GuidePreview
			media="lighting"
			href="/features/foundations/#light-and-dark-right-into-the-scene"
			label="Compare the lighting and panel surfaces"
		/>
		<div class="prose">
			<p>
				<a href="/showcase/industrial/">Compare Industrial</a> with
				<a href="/showcase/exclusive/">Exclusive</a>. Pay attention to the panel edges against each
				scene.
			</p>
		</div>
	</Section>
	<Section section={topic('borders', 'Borders')}>
		<p>
			Set <code>colors.border</code> for cards, buttons and thumbnails. Use
			<code>colors.panelBorder</code> for panels, menus and popups. A docked menu keeps its bottom edge.
		</p>
		<p>
			The CSS variables are <code>--ps-border</code> and <code>--ps-panel-border</code>. Use
			<code>transparent</code> to hide an edge while keeping its width. Keyboard focus stays visible.
		</p>
	</Section>
	<Section section={topic('shadows', 'Shadows')}>
		<div class="prose">
			<p>
				Set the global shadow first. Override individual panel materials only where the background
				needs more contrast.
			</p>
			<p>
				The shared shadow intensity multiplies the strength of the material. To compare two
				settings, hold the camera still and watch the edge where the panel crosses the model.
			</p>
			<p>
				Override <code>panelTheme.shadowColor</code> for a panel or
				<code>dockedPanelTheme.shadowColor</code>
				for the compact header. Both inherit <code>--ps-shadow-color</code> if you omit the override.
			</p>
			<p>
				For CSS surfaces only, replace the whole shadow with <code>--ps-navigation-shadow</code>,
				<code>--ps-popup-shadow</code>, <code>--ps-surface-shadow</code> or
				<code>--ps-panel-shadow</code>.
			</p>
			<p>
				See the <a href="https://page-sections.bergjohann.com/docs/design-system/">
					Page Sections design system
				</a>
				and <a href="https://page-sections.bergjohann.com/docs/components/">shared components</a> for
				the common controls, popup surfaces and atomic component hierarchy. Header buttons remain borderless;
				panel edges and keyboard focus are independent of shadows.
			</p>
		</div>
	</Section>
</DocPage>
