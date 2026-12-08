<script lang="ts">
 import type { HTMLAttributes } from "svelte/elements";
 type StagePanelAttributes = HTMLAttributes<HTMLDivElement>;
	import { getContext, onDestroy, onMount, untrack } from 'svelte';
	import { authoredStyle } from './authoredStyle.js';
	import type { Snippet } from 'svelte';
	import {
		STAGE_CONTEXT_KEY,
		STAGE_PANEL_LAYOUT_EVENT,
		type StageContext,

		type StagePanelMinimapOptions,
		type StagePanelPose,
		type StagePanelShape,
		type StagePanelTheme
	} from '@spatial-elements/core/stage/panelContext';
	import { getSharedPanelBoxShadow, resolvePanelShadowStrength } from '@spatial-elements/core/stage/panelShadow';
	import type { StagePanelSurface } from '@spatial-elements/core/stage/stageTypes';
	import type { CatalogTransitionGroup } from '@spatial-elements/core/catalog/catalogPresentation';
	import type { CatalogEndpointAddress } from '@spatial-elements/core/catalog/CatalogEndpointRegistry';
	import { createCatalogEndpointAction } from '../catalog/catalogEndpointAction.js';

	type Props = Omit<StagePanelAttributes, 'class'> & {
		children?: Snippet;
		class?: string;
		contentClass?: string;
		/** CSS outline color; transparent disables the panel edge without changing geometry. */
		borderColor?: string;
		minimap?: boolean | StagePanelMinimapOptions;
		/** true: proximity lift and tilt; 'lift': a 2px mouse-hover lift without tilt; false: still. */
		pointerReactive?: boolean | 'lift';
		/** false keeps the pose; 'top-right' reaches the corner as the surrounding UI clears. */
		focusReactive?: boolean | 'top-right';
		/** Optional neighbouring panel frame whose top-left corner moves with a 'top-right' control. */
		focusAnchor?: HTMLElement;
		/** Retain native DOM layout, including popover semantics, while rendering the glass surface. */
		nativeContent?: boolean;
		/** Position native content in the stage render frame, after projected anchors have moved. */
		nativeLayout?: () => void;
		/** Visibility of an optional native-content panel. */
		visible?: boolean;
		/** Controls the minimap selection outline, preserving its live model. */
		minimapSelected?: boolean;
		pose?: StagePanelPose;
		shape: StagePanelShape;
		surface?: StagePanelSurface;
		theme?: StagePanelTheme;
		transitionGroup?: CatalogTransitionGroup;
		catalogEndpoint?: CatalogEndpointAddress;
	};

	let {
		children,
		class: frameClass = '',
		contentClass = '',
		borderColor = 'var(--ps-panel-border, transparent)',
		minimap = false,
		pointerReactive = true,
		focusReactive = true,
		focusAnchor,
		nativeContent = false,
		nativeLayout,
		visible = true,
		minimapSelected = true,
		pose,
		shape,
		style: contentStyle = '',
		surface,
		theme = {},
		transitionGroup,
		catalogEndpoint,
		...rest
	}: Props = $props();

	let frameElement: HTMLDivElement;
	let surfaceElement: HTMLDivElement;
	let contentElement: HTMLDivElement;
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	const registerEndpoint = createCatalogEndpointAction();
	const resolvedSurface = $derived(surface ?? theme.surface ?? 'glass');

	if (!stage) {
		throw new Error('Panel must be rendered inside a Stage component');
	}

	const unregister = stage.registerPanel({
		getContentInset,
		getElement: () => contentElement,
		getFrameElement: () => frameElement,
		getSurfaceElement: () => surfaceElement,
		getPointerReactive: () => pointerReactive,
		getFocusReactive: () => focusReactive,
		getFocusAnchor: () => focusAnchor,
		getNativeContent: () => nativeContent,
		// Absence matters: only an actively positioned popover needs a fresh
		// native measurement on every render; ordinary panels use the layout cache.
		get updateNativeLayout() { return nativeLayout; },
		getVisible: () => visible,
		getPresentationOpacity: () => {
			const value = Number(contentElement?.dataset.stagePresentationOpacity ?? 1);
			return Number.isFinite(value) ? clamp(value, 0, 1) : 1;
		},
		getMinimapSelected: () => minimapSelected,
		getMinimapOptions: () => getMinimapOptions(),
		getMinimapDockProgress,
		getMinimapModelScale,
		getMinimapModelTop,
		getMinimapModelCenterY,
		getMinimapModelLeft,
		getSurface: () => resolvedSurface,
		getSurfaceOpacity,
		getOptions: getPanelOptions
	});

	onDestroy(unregister);
	$effect(() => {
		getPanelOptions();
		getContentInset();
		Object.values(getMinimapOptions() ?? {});
		void resolvedSurface;
		void nativeContent;
		stage.updatePanelAppearance?.();
	});
	$effect(() => {
		void visible;
		void minimapSelected;
		window.dispatchEvent(new Event(STAGE_PANEL_LAYOUT_EVENT));
	});

	onMount(() => {
		if (!getMinimapOptions()) return;
		const minimapContent = contentElement;

		const resetView = (event: MouseEvent) => {
			if (event.defaultPrevented || event.button !== 0) return;
			stage.resetView();
		};

		minimapContent.addEventListener('click', resetView);
		return () => minimapContent.removeEventListener('click', resetView);
	});

	function getContentInset() {
		return shape.contentInset ?? Math.max(16, Math.round(shape.radius * 0.7));
	}

	function getPanelOptions() {
		const visualTheme = { ...theme };
		delete visualTheme.surface;
		return {
			...visualTheme,
			...(pose ?? {}),
			radius: shape.radius,
			squareBottom: shape.squareBottom
		};
	}

	function getMinimapOptions() {
		if (!minimap) return undefined;
		return minimap === true ? {} : minimap;
	}

	/** Reads the dock-controlled surface alpha while leaving HTML content untouched. */
	function getSurfaceOpacity() {
		const value = Number.parseFloat(
			frameElement?.style.getPropertyValue('--stage-panel-surface-opacity') || '1'
		);
		return Number.isFinite(value) ? clamp(value, 0, 1) : 1;
	}

	/** Reads a transient model-only scale without changing the panel geometry. */
	function getMinimapModelScale() {
		const value = Number.parseFloat(frameElement?.dataset.stageMinimapModelScale || '1');
		return Number.isFinite(value) ? clamp(value, 0.2, 2) : 1;
	}

	/** Reads the dock controller's normalized view transition. */
	function getMinimapDockProgress() {
		const value = Number.parseFloat(frameElement?.dataset.stageMinimapDockProgress || '0');
		return Number.isFinite(value) ? clamp(value, 0, 1) : 0;
	}

	/** Reads the dock-controlled viewport anchor independently of model scale. */
	function getMinimapModelTop() {
		const value = Number.parseFloat(frameElement?.dataset.stageMinimapModelTop ?? '');
		return Number.isFinite(value) ? value : undefined;
	}

	function getMinimapModelCenterY() {
		const value = Number.parseFloat(frameElement?.dataset.stageMinimapModelCenterY ?? "");
		return Number.isFinite(value) ? value : undefined;
	}

	function getMinimapModelLeft() {
		const value = Number.parseFloat(frameElement?.dataset.stageMinimapModelLeft ?? '');
		return Number.isFinite(value) ? value : undefined;
	}

	function getFallbackStyle() {
		const tintOpacity = clamp(theme.tintOpacity ?? 0.28, 0, 1);
		const shadowIntensity = getShadowIntensity();
		const specularOpacity = clamp(theme.specularOpacity ?? 0.18, 0, 1);
		const thickness = clamp(theme.thickness ?? 0.35, 0, 1);
		const bezel = Math.max(theme.bezel ?? 18, 0);
		const backdropBlur = Math.max(theme.backdropBlur ?? 5, 0);
		const style = [
			`--stage-panel-radius: ${shape.radius}px`,
			`--stage-panel-bottom-radius: ${shape.squareBottom ? 0 : shape.radius}px`,
			`--stage-panel-content-inset: ${getContentInset()}px`,
			`--stage-panel-tint-rgb: ${getTintRgb()}`,
			`--stage-panel-tint-opacity: ${tintOpacity}`,
			`--stage-panel-shadow-intensity: ${shadowIntensity}`,
			`--stage-panel-shadow-strength: ${resolvePanelShadowStrength(shadowIntensity)}`,
			`--stage-panel-box-shadow: ${getSharedPanelBoxShadow(shadowIntensity, theme.shadowColor)}`,
			`--stage-panel-specular-opacity: ${specularOpacity}`,
			`--stage-panel-thickness: ${thickness}`,
			`--stage-panel-bezel: ${bezel}px`,
			`--stage-panel-opacity: ${clamp(theme.opacity ?? 1, 0, 1)}`,
			`--stage-panel-css-blur: ${Math.min(backdropBlur, 100)}px`
		];

		if (pose) {
			style.push(
				`--stage-panel-width: ${pose.width}px`,
				`--stage-panel-height: ${pose.height}px`,
				`--stage-panel-x: ${pose.position.x}px`,
				`--stage-panel-y: ${pose.position.y}px`
			);
		}

		return style.join('; ');
	}

	function getContentThemeStyle() {
		const shadowIntensity = getShadowIntensity();
		return [
			contentStyle,
			`--stage-panel-opacity: ${clamp(theme.opacity ?? 1, 0, 1)}`,
			`--stage-panel-shadow-intensity: ${shadowIntensity}`,
			`--stage-panel-shadow-strength: ${resolvePanelShadowStrength(shadowIntensity)}`
		]
			.filter(Boolean)
			.join('; ');
	}

	function getShadowIntensity() {
		return clamp(theme.shadowIntensity ?? 0.28, 0, 1);
	}

	function getTintRgb() {
		const tint = theme.tint ?? '#ffffff';

		if (typeof tint === 'number') {
			return hexToRgb(tint.toString(16).padStart(6, '0'));
		}

		if (typeof tint === 'string') {
			const value = tint.trim().replace(/^#/, '');
			if (/^[0-9a-f]{3}$/i.test(value)) {
				return hexToRgb(value.replace(/(.)/g, '$1$1'));
			}
			if (/^[0-9a-f]{6}$/i.test(value)) {
				return hexToRgb(value);
			}
		}

		return '255 255 255';
	}

	function hexToRgb(hex: string) {
		const value = Number.parseInt(hex, 16);
		return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
	}

	function clamp(value: number, min: number, max: number) {
		return Math.min(Math.max(value, min), max);
	}
	// SSR styles are static; the action patches only authored properties after hydration.
	const initialFallbackStyle = untrack(getFallbackStyle);
	const initialContentStyle = untrack(getContentThemeStyle);
</script>

<div
	bind:this={frameElement}
	data-stage-panel-fallback
	data-stage-panel-native-content={nativeContent ? '' : undefined}
	data-catalog-transition-group={transitionGroup}
	data-stage-panel-minimap={minimap ? '' : undefined}
	data-stage-minimap-docked-view-scale={getMinimapOptions()?.dockedView?.scale}
	data-stage-panel-surface={resolvedSurface}
	class={[frameClass, 'stage-panel-fallback', pose ? 'stage-panel-posed' : '']
		.filter(Boolean)
		.join(' ')}
	style={initialFallbackStyle}
	use:authoredStyle={getFallbackStyle()}
>
	<div
		bind:this={surfaceElement}
		data-stage-panel-css-surface
		data-catalog-transition-group={transitionGroup}
		data-stage-panel-minimap={minimap ? '' : undefined}
		data-stage-panel-surface={resolvedSurface}
		class="stage-panel-surface"
		style={initialFallbackStyle}
		data-stage-panel-authored-style={getFallbackStyle()}
		use:authoredStyle={getFallbackStyle()}
	>
		<div
			{...rest}
			bind:this={contentElement}
			use:registerEndpoint={catalogEndpoint}
			data-stage-panel-content
			data-stage-corner-control={focusReactive === 'top-right' ? '' : undefined}
			data-catalog-transition-group={transitionGroup}
			class={contentClass}
			style={initialContentStyle}
			data-stage-panel-authored-style={getContentThemeStyle()}
			use:authoredStyle={getContentThemeStyle()}
		>
			{@render children?.()}
			<span class="panel-edge" aria-hidden="true"
				style:inset={`${-getContentInset()}px`}
				style:border-color={borderColor}
				style:border-radius={`${shape.radius}px ${shape.radius}px ${shape.squareBottom ? 0 : shape.radius}px ${shape.squareBottom ? 0 : shape.radius}px`}></span>
		</div>
	</div>
</div>

<style>
	.panel-edge { position: absolute; border: 1px solid; box-sizing: border-box; pointer-events: none; z-index: 2; }
	.stage-panel-fallback {
		z-index: 2;
		box-sizing: border-box;
		border-radius: var(--stage-panel-radius) var(--stage-panel-radius) var(--stage-panel-bottom-radius, var(--stage-panel-radius)) var(--stage-panel-bottom-radius, var(--stage-panel-radius));
	}

	.stage-panel-posed {
		position: absolute;
		left: calc(50% + var(--stage-panel-x) - var(--stage-panel-width) / 2);
		top: calc(50% - var(--stage-panel-y) - var(--stage-panel-height) / 2);
		width: var(--stage-panel-width);
		height: var(--stage-panel-height);
	}

	.stage-panel-surface {
		position: relative;
		z-index: 1;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		padding: var(--stage-panel-content-inset);
		border-radius: var(--stage-panel-radius) var(--stage-panel-radius) var(--stage-panel-bottom-radius, var(--stage-panel-radius)) var(--stage-panel-bottom-radius, var(--stage-panel-radius));
		/* Keep opacity/filter off the element that owns backdrop-filter. Chrome
		 * otherwise creates a new Backdrop Root as soon as zoom starts. */
		opacity: 1;
		transform: translateZ(0);
		transform-style: preserve-3d;
	}

	:global([data-stage-panel-content]) {
		transform-style: preserve-3d;
		/* Content can leave its CSS surface when glass uses the DOM projection layer. */
		opacity: calc(
			var(--stage-panel-opacity, 1) * var(--stage-panel-content-opacity, 1) *
				var(--catalog-reveal-opacity, var(--stage-transition-opacity, 1))
		);
	}

	/* A settled panel leaves every perspective ancestor so browser-native text
	 * rasterization can be used until spatial motion starts again. */
	:global([data-stage-panel-render-mode='native']),
	:global([data-stage-panel-content][data-stage-panel-render-mode='native']),
	:global([data-stage-panel-render-mode='native'] [data-stage-panel-content]) {
		transform-style: flat;
	}

	.stage-panel-surface::before,
	.stage-panel-surface::after {
		/* These two paint owners share their surface's local reveal value. Ordinary
		 * descendants do not inherit it; the content has its own existing factor. */
		--catalog-reveal-opacity: inherit;
		position: absolute;
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
		content: '';
		opacity: calc(
			var(--stage-panel-opacity) * var(--stage-panel-surface-opacity, 1) *
				var(--stage-panel-focus-opacity, 1) * var(--catalog-reveal-opacity, var(--stage-transition-opacity, 1))
		);
	}

	.stage-panel-surface::before {
		background: rgb(var(--stage-panel-tint-rgb) / var(--stage-panel-tint-opacity));
		box-shadow:
			var(--ps-panel-shadow, var(--stage-panel-box-shadow)),
			inset 0 0 var(--stage-panel-bezel) rgb(16 24 32 / calc(var(--stage-panel-thickness) * 0.12));
		-webkit-backdrop-filter: blur(var(--stage-panel-css-blur));
		backdrop-filter: blur(var(--stage-panel-css-blur));
	}

	.stage-panel-surface[data-stage-panel-surface='solid']::before {
		-webkit-backdrop-filter: none;
		backdrop-filter: none;
	}

	.stage-panel-surface::after {
		inset: 0;
		background:
			radial-gradient(120% 72% at 50% 0%, rgb(255 255 255 / 0.72), transparent 58%),
			linear-gradient(145deg, rgb(255 255 255 / 0.58), transparent 42%);
		box-shadow: inset 0 0 var(--stage-panel-bezel) rgb(255 255 255 / 0.36);
		mix-blend-mode: screen;
		opacity: calc(
			var(--stage-panel-opacity) * var(--stage-panel-surface-opacity, 1) *
				var(--stage-panel-focus-opacity, 1) * var(--stage-panel-specular-opacity) *
				var(--catalog-reveal-opacity, var(--stage-transition-opacity, 1))
		);
	}

	.stage-panel-surface[data-stage-panel-surface='solid']::after,
	.stage-panel-surface[data-stage-panel-surface='frosted']::after {
		display: none;
	}

	.stage-panel-surface :global([data-stage-panel-content]) {
		position: relative;
		z-index: 1;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
	}
</style>
