import { describe, expect, it } from 'vitest';
import { DetailNavigationPresentation, detailNavigationPosition, type DetailNavigationFrame } from './DetailNavigationPresentation.js';

const frame: DetailNavigationFrame = {
	sections: [{ id: 'first', top: 1000, bottom: 2000 }, { id: 'last', top: 2000, bottom: 2300 }],
	scrollY: 0, maxScrollY: 1800, readingTop: 100, readingBottom: 900
};

describe('detail navigation presentation', () => {
	it('uses the visual scroll position without a delayed animation clock', () => {
		expect(detailNavigationPosition({ ...frame, scrollY: 652 })).toBe(0);
		expect(detailNavigationPosition({ ...frame, scrollY: 700 })).toBe(0.5);
		expect(detailNavigationPosition({ ...frame, scrollY: 748 })).toBe(1);
		expect(detailNavigationPosition({ ...frame, scrollY: 1700 })).toBe(1.5);
	});
	it('jumps directly across intermediate tabs and retraces the same path on reversal', () => {
		const presentation = new DetailNavigationPresentation();
		const samples: number[] = [];
		presentation.subscribe(value => samples.push(value));
		for (const scrollY of [700, 1800, 700, 0]) presentation.update({ ...frame, scrollY });
		expect(samples).toEqual([0, 0.5, 2, 0.5, 0]);
	});
	it('arrives at a short final section together with the document end', () => {
		const short = { ...frame, maxScrollY: 1450 };
		expect(detailNavigationPosition({ ...short, scrollY: 1402 })).toBe(1.5);
		expect(detailNavigationPosition({ ...short, scrollY: 1450 })).toBe(2);
	});
	it('drives anchor selection from the actual scroll distance, not elapsed time', () => {
		const presentation = new DetailNavigationPresentation();
		let position = 0;
		presentation.subscribe(value => { position = value; });
		const navigation = { token: 1, targetId: 'last', fromY: 0, toY: 1800 };
		presentation.update({ ...frame, navigation, scrollY: 450 });
		expect(position).toBe(0.5);
		presentation.update({ ...frame, navigation, scrollY: 900 });
		expect(position).toBe(1);
		presentation.update({ ...frame, navigation, scrollY: 1800 });
		expect(position).toBe(2);
		presentation.update({ ...frame, scrollY: 1800 });
		expect(position).toBe(2);
	});
	it('unsubscribes without leaving a presentation callback behind', () => {
		const presentation = new DetailNavigationPresentation();
		const samples: number[] = [];
		const unsubscribe = presentation.subscribe(value => samples.push(value));
		unsubscribe();
		presentation.update({ ...frame, scrollY: 1800 });
		expect(samples).toEqual([0]);
	});
});
