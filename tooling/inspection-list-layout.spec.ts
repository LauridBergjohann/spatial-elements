import { describe, expect, it } from 'vitest';
import { inspectionListSize } from '../apps/website/src/lib/showcase/inspectionListLayout';
import { sortInspectionRows, nextInspectionSort } from '../apps/website/src/lib/showcase/inspectionData';

it('sorts numerically, keeps ties stable, switches columns and restores authored order', () => {
	const rows = [12, 1, 2, 1].map((quantity, i) => ({
		id: String(i), label: 'Part ' + (12 - i), targetIds: [], quantity
	}));
	let sort = nextInspectionSort(undefined, 'quantity');
	const ids = () => sortInspectionRows(rows, sort).map(r => r.id);
	expect(ids()).toEqual(['1', '3', '2', '0']);
	sort = nextInspectionSort(sort, 'quantity');
	expect(ids()).toEqual(['0', '2', '1', '3']);
	sort = nextInspectionSort(sort, 'quantity');
	expect(ids()).toEqual(['0', '1', '2', '3']);
	sort = nextInspectionSort(nextInspectionSort(sort, 'quantity'), 'label');
	expect(ids()).toEqual(['3', '2', '1', '0']);
});

describe('inspection preview fitting', () => {
	it('uses a compact phone preview and a larger wide-screen preview', () => {
		const heights = Array(30).fill(50);
		expect(inspectionListSize('xs', 1500, 30, heights)).toEqual({ rows: 3, height: 180 });
		expect(inspectionListSize('3xl', 1500, 30, heights)).toEqual({ rows: 20, height: 1030 });
	});
	it('caps the preview by the actual available height, including wrapped rows', () => {
		expect(inspectionListSize('3xl', 300, 30, [60, 90, 110, 50, 50])).toEqual({ rows: 3, height: 290 });
		expect(inspectionListSize('xs', 75, 30, [90, 50, 50])).toEqual({ rows: 1, height: 75 });
	});
	it('never invents blank rows for short or filtered inventories', () => {
		expect(inspectionListSize('3xl', 1500, 30, [50, 80])).toEqual({ rows: 2, height: 160 });
		expect(inspectionListSize('3xl', 1500, 30, [])).toEqual({ rows: 0, height: 30 });
	});
	it('estimates not-yet-mounted rows, then uses their measured heights', () => {
		expect(inspectionListSize('xl', 300, 30, [60, 60, 60, undefined, undefined])).toEqual({ rows: 4, height: 270 });
		expect(inspectionListSize('xl', 300, 30, [60, 60, 60, 100, undefined])).toEqual({ rows: 3, height: 210 });
	});
});
