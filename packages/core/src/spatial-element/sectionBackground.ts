import { resolveViewportLayout, type PageKind } from '@page-sections/core';

export { normalizeSectionBackground, createSectionBackgroundNormalizer } from '@page-sections/core';
export type { SectionBackgroundContext, SectionBackgroundDiagnostic, ResolvedSectionBackground } from '@page-sections/core';

/** Only the paint context changes. A short 3XL viewport still owns a panel
 * even when its camera and scrolling use the 2XL composition. */
export function sectionSurfaceKind(page: PageKind, viewportWidth?: number): PageKind {
	if (page === 'content') return 'content';
	// SSR keeps the authored full surface. The 3XL media query constrains
	// it to the pane even before hydration or when scripting is disabled.
	return viewportWidth !== undefined && resolveViewportLayout(viewportWidth) === '3xl' ? 'detail' : 'content';
}

export const SECTION_SURFACE_KIND = Symbol('spatial-section-surface-kind');
