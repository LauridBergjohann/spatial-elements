import type { SpatialInspectionDefinition, SpatialSectionView } from '@spatial-elements/sveltekit';

export interface InspectionRow {
	id: string;
	label: string;
	detail?: string;
	description?: string;
	quantity?: number;
	color?: { name: string; hex: string };
	targetIds: string[];
	coverage?: string;
}
export interface ShowcaseInspection {
	id: string;
	title: string;
	anchor: string;
	view: SpatialSectionView;
	rows: InspectionRow[];
	definition: SpatialInspectionDefinition;
}

export const inspectionIds = new Set([
	'wurm-asv101',
	'wurm-atv230',
	'wurm-fkl003',
	'wurm-fkp003',
	'wurm-multigate3',
	'brick-police-micro',
	'brick-police-medi',
	'brick-police-maxi',
	'tool-check-plus',
	'kraftform-xxl',
	'kraftform-kompakt',
	'winkelschluessel',
	'kraftform-kompakt-20'
]);

/** Detail route only: catalog imports neither inventories nor instance geometry. */
export async function loadShowcaseInspection(
	id: string,
	fetcher: typeof fetch
): Promise<ShowcaseInspection | undefined> {
	if (!inspectionIds.has(id)) return;
	const response = await fetcher(`/assets/inspection/${id}.json`);
	if (!response.ok) throw new Error(`Missing inspection inventory: ${id}`);
	const { id: product, title, anchor, view, rows, definition } = await response.json();
	return { id: product, title, anchor, view, rows, definition };
}
