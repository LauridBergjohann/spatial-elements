<script lang="ts">
	import type { Snippet } from 'svelte';
	import Panel from '../stage/Panel.svelte';
	import { useSpatialTheme } from './brandContext.js';
	let { radius, visible, opacity = 1, children }: { radius: number; visible: boolean; opacity?: number; children?: Snippet } = $props();
	const readTheme = useSpatialTheme();
</script>

<Panel class="assembly-control-panel" data-stage-fullscreen-visible data-stage-presentation-opacity={opacity}
	shape={{ radius, contentInset: 0 }} theme={readTheme().panelTheme}
	borderColor="transparent" pointerReactive={false} nativeContent
	{visible}>
	{@render children?.()}
</Panel>

<style>
	:global(.assembly-control-panel) { width: 100%; height: 100%; }
</style>
