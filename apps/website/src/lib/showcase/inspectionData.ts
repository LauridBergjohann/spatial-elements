import type { SpatialInspectionDefinition, SpatialSectionView } from '@spatial-elements/sveltekit';

export interface InspectionRow {
	id: string;
	label: string;
	detail?: string;
	description?: string;
	quantity?: number;
	color?: { name: string; hex: string };
	brickLink?: { number: string; color: string };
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

export type InspectionColumn = 'label' | 'detail' | 'quantity';
export type InspectionSort = { column: InspectionColumn; direction: 'ascending' | 'descending' };

export function nextInspectionSort(
	sort: InspectionSort | undefined,
	column: InspectionColumn
): InspectionSort | undefined {
	if (sort?.column !== column) return { column, direction: 'ascending' };
	if (sort.direction === 'ascending') return { column, direction: 'descending' };
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export function sortInspectionRows(rows: InspectionRow[], sort?: InspectionSort) {
	if (!sort) return rows;
	const factor = sort.direction === 'ascending' ? 1 : -1;
	const detail = (row: InspectionRow) => row.color?.name ?? row.detail ?? row.description ?? '';
	return rows.slice().sort((a, b) => {
		if (sort.column === 'quantity') return factor * ((a.quantity ?? 1) - (b.quantity ?? 1));
		if (sort.column === 'detail') return factor * collator.compare(detail(a), detail(b));
		return factor * collator.compare(a.label, b.label);
	});
}

export const inspectionIds = new Set([
	'item-workstation',
	'wurm-asv101',
	'wurm-atv230',
	'wurm-fkl003',
	'wurm-fkp003',
	'wurm-multigate3',
	'brick-police-micro',
	'brick-police-medi',
	'brick-police-maxi',
	'brick-volcano-atv',
	'brick-firestation',
	'brick-volcano-truck',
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
