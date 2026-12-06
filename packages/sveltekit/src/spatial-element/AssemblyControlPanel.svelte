<script lang="ts">
	import type { Snippet } from 'svelte';
	import Panel from '../stage/Panel.svelte';
	import { useSpatialTheme } from './brandContext.js';
	let { radius, visible, children }: { radius: number; visible: boolean; children?: Snippet } = $props();
	const readTheme = useSpatialTheme();
	// The native layout owns these portaled anchors and the moving slider thumb.
	// Measure them in the render transaction, after their CSS positions update.
	const measureLayout = () => {};
</script>

<Panel class="assembly-control-panel" data-stage-fullscreen-visible shape={{ radius, contentInset: 0 }} theme={readTheme().panelTheme}
	borderColor="transparent" pointerReactive={false} focusReactive={false} nativeContent
	nativeLayout={measureLayout} {visible}>
	{@render children?.()}
</Panel>

<style>
	:global(.assembly-control-panel) { width: 100%; height: 100%; }
</style>
