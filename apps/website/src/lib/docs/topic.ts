import type { SectionDefinition } from '@page-sections/core';

// A heading is also its label in the page menu. IDs stay stable when copy changes.
export function topic(id: string, title: string): SectionDefinition {
	return { id, title, headline: title, background: { color: 'standard' } };
}
