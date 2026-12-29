<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { BrandStageShell, type SpatialMessagesInput } from '@spatial-elements/sveltekit';\n  import { theme } from '#lib/theme.ts';\n\n  let { children } = $props();\n  const messages = {\n    assembly: { stepValue: 'Schritt {step} von {total}' },\n    navigation: { media: 'Medien', overview: 'Übersicht' },\n    carousel: { select: '{title} auswählen' },\n    hero: { top: 'Nach oben' },\n    controls: {\n      help: '3D-Steuerung',\n      closeHelp: 'Hilfe schließen',\n      detailView: 'Detailansicht',\n      fullscreen: 'Vollbild'\n    },\n    interactionHelp: {\n      title: 'In 3D erkunden',\n      rotate: 'Drehen',\n      zoom: 'Zoomen',\n      pan: 'Verschieben',\n      mouseRotate: 'Mit gedrückter linker Maustaste ziehen',\n      mouseZoom: 'Strg + Mausrad: Zoomen',\n      mousePan: 'Mit gedrückter rechter Maustaste ziehen',\n      mouseNavigationHint: 'Nutzen Sie alternativ eine {spacemouse} zur Navigation.',\n      touchRotate: 'Mit einem Finger ziehen',\n      touchZoom: 'Zwei Finger auseinander- oder zusammenziehen',\n      touchPan: 'Zwei Finger gemeinsam bewegen',\n      touchHint: '3D · Mit einem Finger drehen',\n      touchScrollHint: 'Außerhalb des Modells berühren, um die Seite zu scrollen.'\n    }\n  } satisfies SpatialMessagesInput;\n\u003c/script>\n\n\u003cBrandStageShell {theme} {messages}>\n  {@render children?.()}\n\u003c/BrandStageShell>\n"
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

<DocPage path="/docs/interaction/help/" showContentMenu>
	<Section section={topic('introduction', 'Translations')}>
		<div class="prose">
			<p>
				To translate the viewer, pass <code>messages</code> to <code>BrandStageShell</code>. This
				example keeps the application in English and translates the 3D controls into German.
			</p>

			<CodeBlock
				wrap
				code={examples[0].code}
				language={examples[0].language}
				highlighted={data.highlights[0]}
			/>
			<p>Override only the strings you need. Missing entries retain their English defaults.</p>

			<p>
				Use <a href="/docs/reference/types/#spatial-messages-input">SpatialMessagesInput</a> for a
				partial translation. Call <code>resolveSpatialMessages(input)</code> when you need the full dictionary.
			</p>
		</div>
	</Section>
	<Section section={topic('available-strings', 'Message keys')}>
		<div class="prose">
			<p>
				The <code>assembly</code> group covers previous and next actions, accessible labels, step
				counts and fallback help. Keep <code>{'{step}'}</code>, <code>{'{total}'}</code>
				and <code>{'{title}'}</code> in translated templates. Use <code>navigation</code> for
				section and media controls, <code>carousel</code> for product selection and
				<code>hero</code> for scene links and highlights.
			</p>
			<p>
				On <code>ContentPage</code> and <code>SpatialElementPage</code>, pass
				<code>
					lang="de" breadcrumbHomeHref="/de/" breadcrumbHomeLabel="Startseite"
					breadcrumbLabel="Seitenpfad"
				</code>. Omit the labels to inherit Page Sections defaults.
			</p>
			<TableRegion label="Available strings">
				<table>
					<thead>
						<tr>
							<th>Key</th>
							<th>English default / use</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td><code>controls.help</code></td>
							<td><code>3D controls</code> — icon-button accessible name and tooltip</td>
						</tr>
						<tr>
							<td><code>controls.closeHelp</code></td>
							<td><code>Close help</code> — close-button accessible name and tooltip</td>
						</tr>
						<tr>
							<td><code>controls.detailView</code></td>
							<td><code>Detail view</code> — detail-mode button accessible name and tooltip</td>
						</tr>
						<tr>
							<td><code>controls.fullscreen</code></td>
							<td><code>Fullscreen</code> — fullscreen-mode button accessible name and tooltip</td>
						</tr>
						<tr>
							<td><code>interactionHelp.title</code></td>
							<td><code>Explore in 3D</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.rotate</code></td>
							<td><code>Rotate</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.zoom</code></td>
							<td><code>Zoom</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.pan</code></td>
							<td><code>Pan</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.mouseRotate</code></td>
							<td><code>Drag with the left mouse button</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.mouseZoom</code></td>
							<td><code>Ctrl + scroll wheel to zoom</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.mousePan</code></td>
							<td><code>Drag with the right mouse button</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.mouseNavigationHint</code></td>
							<td><code>Alternatively, use a &#123;spacemouse&#125; to navigate.</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.touchRotate</code></td>
							<td><code>Drag with one finger</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.touchZoom</code></td>
							<td><code>Pinch with two fingers</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.touchPan</code></td>
							<td><code>Drag with two fingers</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.touchHint</code></td>
							<td><code>3D · Drag with one finger to rotate</code></td>
						</tr>
						<tr>
							<td><code>interactionHelp.touchScrollHint</code></td>
							<td><code>Touch outside the model to scroll the page.</code></td>
						</tr>
					</tbody>
				</table>
			</TableRegion>
			<p>
				<code>controls</code> supplies button labels and tooltips. <code>interactionHelp</code> supplies
				the instructions.
			</p>

			<p>
				In <code>mouseNavigationHint</code>, place <code>&#123;spacemouse&#125;</code> where the 3Dconnexion
				link belongs. Omit the placeholder to show plain text. Touch hints are independent.
			</p>
			<p>
				The SpaceMouse button connects a compatible 3D controller. <a
					href="/features/foundations/#spacemouse"
				>
					See how the cap controls zoom
				</a>.
			</p>
			<p>
				If access is blocked, allow local connections in the browser’s site settings. Check the
				3DxWare driver if the connection still fails. A driver session cannot confirm that a
				physical device is attached.
			</p>
			<p>
				A previous grant or successful connection allows the desktop app to retry on reload.
				Disconnecting or cancelling stops retries until the next successful manual connection. A
				saved preference cannot override denied permission. Translate <code>spaceMouse*</code> in
				<code>interactionHelp</code>.
			</p>
			<p>
				In Vite, add <code>@3dconnexion/3dconnexionjs</code> to <code>optimizeDeps.include</code> to avoid
				a dev server reload on first use. The browser loads the SDK only when connecting.
			</p>
			<p>
				Check that the controller moves only the active view and stops when the page loses focus.
			</p>
		</div>
	</Section>
	<Section section={topic('detail-page-view-switch', 'Fullscreen')}>
		<GuidePreview
			media="fullscreen"
			href="/features/detail-pages/#fullscreen-exploration"
			label="See how selection survives fullscreen"
		/>
		<div class="prose">
			<p>
				Detail view includes the page content. Fullscreen gives the model or the active assembly or
				inspection section more space.
			</p>
			<p>
				Fullscreen keeps the model, minimap, help and view switch. Drag or zoom anywhere on the
				canvas. Picking and hover are paused. If the browser blocks fullscreen, the viewer fills the
				viewport instead.
			</p>
			<p>Return with the Detail view button or leave browser fullscreen.</p>
		</div>
	</Section>
	<Section section={topic('detail-page-interaction-help', 'Help panel')}>
		<div class="prose">
			<p>
				The help button sits beside the view controls. Keep it reachable when adding your own
				buttons.
			</p>
			<p>
				Help stays open until dismissed. Keyboard activation focuses the close button. Press Escape
				to return to the opener. The instructions adapt to mouse and touch.
			</p>
		</div>
	</Section>
	<Section section={topic('related-panel-options', 'Panel options')}>
		<div class="prose">
			<p>
				On <code>Panel</code>, set <code>pointerReactive</code> to <code>true</code> for lift and
				tilt, <code>"lift"</code> for lift alone or <code>false</code> for neither. Set
				<code>focusReactive</code>
				to <code>false</code> to stay visible during zoom or <code>"top-right"</code> to move into
				the corner. Use <code>focusAnchor</code> to follow a neighbouring panel.
			</p>
			<p>
				For a native popover, use <code>nativeContent</code>, bind <code>visible</code> to its open
				state and disable both reactive effects. Use <code>nativeLayout</code> to position it after
				its anchor moves. For external changes, dispatch <code>STAGE_PANEL_LAYOUT_EVENT</code> outside
				the callback.
			</p>
		</div>
	</Section>
</DocPage>
