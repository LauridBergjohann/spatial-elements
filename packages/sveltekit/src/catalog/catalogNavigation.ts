import { getSpatialElementScene, hasSpatialElementScene } from '@spatial-elements/core/spatial-element/spatialElementScene';
import { spatialHeroFrom, type SpatialScene } from '@spatial-elements/core/spatial-element/spatialContent';
import { getContext } from 'svelte';
import { resolve } from '$app/paths';
import { navigating } from '$app/state';
import { preloadData } from '$app/navigation';
import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
import type { SpatialListItem } from '@spatial-elements/core/spatial-element/types';
/** Kit integration boundary: authoring components use ordinary hrefs and element metadata. */
export function useCatalogNavigation() {
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	const href = (value: string) => resolve(...([value] as unknown as Parameters<typeof resolve>));
	return {
		href,
		pending: () => navigating.to?.url,
		prepareScene(scene: SpatialScene) {
			if (!scene.href || !stage?.prefetchHero || document.hidden) return;
			const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
			if (connection?.saveData) return;
			const url = new URL(scene.href, location.href);
			if (url.origin !== location.origin || url.hash || url.pathname === location.pathname) return;
			void preloadData(url.href).catch(() => {});
			stage.prefetchHero(spatialHeroFrom(scene));
		},
		prepare(spatialElement: SpatialListItem) {
			void preloadData(href(spatialElement.href)).catch(() => {});
			if (hasSpatialElementScene(spatialElement)) stage?.prefetchSpatialElement?.(getSpatialElementScene(spatialElement));
		}
	};
}
