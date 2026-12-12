import { expect, it } from 'vitest';
import { hasVisibleSplitModel, type DetailSectionFrame } from './spatialSplitSection.js';

const split: DetailSectionFrame = {
	activeId: 'assembly',
	scrollY: 920,
	nativeScrollY: 920,
	readingHeight: 700,
	readingTop: 140,
	readingBottom: 840,
	scrollIntent: 1,
	anchors: [
		{ id: 'overview', scrollY: 0 },
		{ id: 'assembly', scrollY: 920, modelFrame: { left: 10, top: 155, width: 360, height: 330 } }
	]
};

it('distinguishes a visible model from a docked summary without measuring the DOM', () => {
	expect(hasVisibleSplitModel(split)).toBe(true);
	expect(hasVisibleSplitModel({ ...split, modelCovered: true })).toBe(false);
	expect(hasVisibleSplitModel({ ...split, activeId: 'ordinary' })).toBe(false);
	expect(hasVisibleSplitModel({ ...split, activeId: 'ordinary', fixedStage: true })).toBe(true);
	expect(hasVisibleSplitModel(undefined)).toBe(false);
});

it('uses the document model slot on compact screens before and after camera binding', () => {
	expect(hasVisibleSplitModel({ ...split, documentStage: true })).toBe(true);
	for (const top of [-500, 930])
		expect(
			hasVisibleSplitModel({
				...split,
				documentStage: true,
				modelFrame: { left: 0, top, width: 360, height: 330 }
			})
		).toBe(false);
});
