import { describe, expect, it } from 'vitest';
import { DetailNavigationPresentation, detailNavigationPosition, detailNavigationParentId, resolveDetailNavigation, type DetailNavigationFrame } from './DetailNavigationPresentation.js';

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
	it('requests a glide only for manual changes, including reversals', () => {
		const presentation = new DetailNavigationPresentation();
		const samples: number[] = [];
		const animated: boolean[] = [];
		presentation.subscribe((value, animate) => { samples.push(value); animated.push(animate); });
		for (const scrollY of [700, 1800, 700, 0]) presentation.update({ ...frame, scrollY });
		expect(samples).toEqual([0, 1, 2, 1, 0]);
		expect(animated).toEqual([false, true, true, true, true]);
	});
	it('arrives at a short final section together with the document end', () => {
		const short = { ...frame, maxScrollY: 1450 };
		expect(detailNavigationPosition({ ...short, scrollY: 1402 })).toBe(1.5);
		expect(detailNavigationPosition({ ...short, scrollY: 1450 })).toBe(2);
	});
	it('drives anchor selection from the actual scroll distance, not elapsed time', () => {
		const presentation = new DetailNavigationPresentation();
		let position = 0;
		presentation.subscribe((value, animate) => { expect(animate).toBe(false); position = value; });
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
	it('keeps hero-only enhanced anchor navigation on the same journey as its document frame', () => {
		const presentation = new DetailNavigationPresentation();
		const samples: number[] = [];
		presentation.subscribe(value => samples.push(value));
		const navigation = { token: 1, targetId: 'last', fromY: 0, toY: 1800 };
		const spatial: DetailNavigationFrame['spatial'] = { anchors: [{ id: 'overview', scrollY: 0 }],
			story: { position: 0, from: 0, to: 0, progress: 0, ownerId: undefined, opacity: 0, settling: false } };
		for (const scrollY of [450, 900, 1350, 1800]) {
			// The page can publish before the enhanced hero's onPresentation callback.
			const document = presentation.update({ ...frame, navigation, scrollY });
			const enhanced = presentation.update({ ...frame, navigation, scrollY, spatial });
			expect(enhanced.position).toBe(document.position);
			expect(enhanced.position).toBe(scrollY / 900);
		}
		presentation.update({ ...frame, scrollY: 1800, spatial });
		expect(samples).toEqual([0, 0.5, 1, 1.5, 2]);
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

const storyFrame = (progress: number, ownerId = progress < 0.5 ? 'assembly' : 'inspection'): DetailNavigationFrame => ({
	sections: [
		{ id: 'build', top: 600, bottom: 900, headingLevel: 2 },
		{ id: 'assembly', top: 1000, bottom: 1800, headingLevel: 2 },
		{ id: 'inspection', top: 1900, bottom: 2800, headingLevel: 2 },
		{ id: 'notes', top: 2900, bottom: 3300, headingLevel: 2 }
	],
	scrollY: 1280, maxScrollY: 2800, readingTop: 100, readingBottom: 900,
	spatial: { anchors: [{ id: 'overview', scrollY: 0 }, { id: 'assembly', scrollY: 900 }, { id: 'inspection', scrollY: 1700 }],
		story: { position: 1 + progress, from: 1, to: 2, progress, ownerId, opacity: 0.7, settling: false } }
});

describe('shared spatial content selection', () => {
	it('keeps overview and its indicator aligned at the document start in compact layouts', () => {
		const value = storyFrame(0.7);
		value.scrollY = 0;
		value.sections = [{ id: 'build', top: 180, bottom: 450, headingLevel: 2 }, ...value.sections.slice(1)];
		const expected = { activeId: 'overview', position: 0, spatialOwnerId: undefined, opacity: 0 };
		expect(resolveDetailNavigation(value)).toEqual(expected);
		value.spatial = undefined;
		expect(resolveDetailNavigation(value)).toEqual(expected);
		value.scrollY = -12; // Browser overscroll must not select the visible first heading either.
		expect(resolveDetailNavigation(value)).toEqual(expected);
	});
	it('uses the rendered owner in both scroll directions even when the heading scrollspy disagrees', () => {
		for (const progress of [0.2, 0.7, 0.9, 0.6, 0.4]) {
			const resolved = resolveDetailNavigation(storyFrame(progress));
			expect(resolved.activeId).toBe(progress < 0.5 ? 'assembly' : 'inspection');
			expect(resolved.spatialOwnerId).toBe(resolved.activeId);
			expect(resolved.position).toBeCloseTo(2 + progress);
			expect(resolved.opacity).toBe(0.7);
		}
	});
	it('keeps the marker on the current tab at a partial spatial pose', () => {
		const presentation = new DetailNavigationPresentation();
		for (const progress of [0.47, 0.53, 0.48]) {
			const resolved = presentation.update(storyFrame(progress));
			expect(resolved.position).toBe(resolved.activeId === 'assembly' ? 2 : 3);
		}
	});
	it('does not replay a separate anchor-navigation indicator while a story frame exists', () => {
		const presentation = new DetailNavigationPresentation();
		const value = storyFrame(0.7);
		value.navigation = { token: 1, fromY: 1700, toY: 900, targetId: 'assembly' };
		const resolved = presentation.update(value);
		expect(resolved.activeId).toBe('inspection');
		expect(resolved.position).toBeCloseTo(2.7);
	});
	it('maps h3-h6 spatial features to their preceding h2 without moving between invisible tabs', () => {
		const value = storyFrame(0.7);
		value.sections = [
			{ id: 'features', top: 600, bottom: 900, headingLevel: 2 },
			{ id: 'assembly', top: 1000, bottom: 1800, headingLevel: 3 },
			{ id: 'inspection', top: 1900, bottom: 2800, headingLevel: 4 },
			{ id: 'notes', top: 2900, bottom: 3300, headingLevel: 2 }
		];
		expect(detailNavigationParentId(value.sections, 'inspection')).toBe('features');
		expect(resolveDetailNavigation(value)).toEqual({ activeId: 'features', spatialOwnerId: 'inspection', position: 1, opacity: 0.7 });
		// The introduction is the same semantic section, not an ordinary override.
		value.scrollY = 500;
		expect(resolveDetailNavigation(value).spatialOwnerId).toBe('inspection');
	});
	it('normal h2 content takes ownership without changing the retained camera story', () => {
		const value = storyFrame(1);
		value.scrollY = 2750;
		const original = structuredClone(value.spatial);
		expect(resolveDetailNavigation(value)).toEqual({ activeId: 'notes', spatialOwnerId: undefined, position: 4, opacity: 0 });
		expect(value.spatial).toEqual(original);
		value.scrollY = 500;
		expect(resolveDetailNavigation(value).activeId).toBe('build');
		expect(resolveDetailNavigation(value).spatialOwnerId).toBeUndefined();
	});
	it('fades spatial emphasis and the tab indicator together before an ordinary successor', () => {
		const value = storyFrame(1);
		value.scrollY = 2576; // 24px before Notes reaches the 300px reading line.
		const resolved = resolveDetailNavigation(value);
		expect(resolved.activeId).toBe('inspection');
		expect(resolved.position).toBeCloseTo(3.15625);
		expect(resolved.opacity).toBeCloseTo(0.7 * 0.6875);
		value.scrollY = 2600;
		expect(resolveDetailNavigation(value).opacity).toBe(0);
		expect(resolveDetailNavigation(value).activeId).toBe('notes');
	});
	it('retains the document fallback when WebGPU supplies no spatial presentation', () => {
		const value = storyFrame(0.7); value.spatial = undefined;
		expect(resolveDetailNavigation(value)).toEqual({ activeId: 'assembly', position: 2, spatialOwnerId: undefined, opacity: 0 });
	});
	it('crosses from an ordinary introduction into the first spatial h2 without an indicator jump', () => {
		let previous = 1;
		for (let scrollY = 650; scrollY <= 750; scrollY++) {
			const value = storyFrame(0.9, 'assembly');
			value.scrollY = scrollY;
			value.spatial!.story = { ...value.spatial!.story!, from: 0, to: 1 };
			const resolved = resolveDetailNavigation(value);
			expect(resolved.position).toBeGreaterThanOrEqual(previous);
			expect(resolved.position - previous).toBeLessThan(0.02);
			previous = resolved.position;
			if (scrollY < 699) expect(resolved.activeId).toBe('build');
			if (scrollY >= 701) expect(resolved.activeId).toBe('assembly');
		}
		expect(previous).toBe(2);
	});
	it('does not retreat from an h2 introduction while approaching its first h3 feature', () => {
		const value = storyFrame(0.1);
		value.sections = [{ id: 'features', headingLevel: 2, top: 600, bottom: 900 },
			{ id: 'assembly', headingLevel: 3, top: 1000, bottom: 1800 }];
		value.scrollY = 600;
		value.spatial!.story = { ...value.spatial!.story!, from: 0, to: 1, ownerId: undefined };
		const resolved = resolveDetailNavigation(value);
		expect(resolved.activeId).toBe('features');
		expect(resolved.position).toBe(1);
	});
});
