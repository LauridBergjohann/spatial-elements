import type { SpatialHeroVector } from '@spatial-elements/core';

export interface SpatialPortalEvents {
	spatialportaltransfer: { target: HTMLCanvasElement; signal: AbortSignal };
	spatialportalframe: number;
	spatialportalreturn: number;
	spatialbackdropmove: { x: number; y: number };
	spatialplaneview: { eye: SpatialHeroVector; neutral: SpatialHeroVector };
}

export function emitPortal<K extends keyof SpatialPortalEvents>(
	node: EventTarget, name: K, detail: SpatialPortalEvents[K]
) {
	node.dispatchEvent(new CustomEvent(name, { detail }));
}

/** Events are local to the emitting node. Return the disposer from a Svelte effect. */
export function onSpatialPortal<K extends keyof SpatialPortalEvents>(
	node: EventTarget, name: K, listener: (detail: SpatialPortalEvents[K]) => void
) {
	const receive = (event: Event) => listener((event as CustomEvent<SpatialPortalEvents[K]>).detail);
	node.addEventListener(name, receive);
	return () => node.removeEventListener(name, receive);
}
