import { describe, expect, it } from 'vitest';
import { spatialHeroFrom, type SpatialScene } from './spatialContent.js';
import { linkedHero, sampleSpatialHero, spatialHeroHeightCSS } from './spatialHero.js';

describe('spatial hero document range', () => {
	it.each([
		[900, undefined, 900, 834],
		[900, { maxPx: 720 }, 720, 654],
		[900, { viewportFraction: 2 / 3 }, 600, 534],
		[1200, { viewportFraction: 2 / 3, maxPx: 720 }, 720, 654]
	] as const)(
		'resolves %i viewport and %o in the stable opening range',
		(viewport, options, open, range) => {
			const css = spatialHeroHeightCSS(options);
			const fraction = Number(css.match(/([\d.]+)svh/)![1]) / 100;
			const limit = Number(css.match(/, ([\d.]+)px\)\)/)?.[1] ?? Infinity);
			const measured = Math.min(fraction * viewport, limit);
			expect(measured).toBeCloseTo(open);
			for (const f of [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25, 0]) {
				const sample = sampleSpatialHero(f * range, measured);
				expect(sample.progress).toBeCloseTo(f);
				expect(sample.height).toBeCloseTo(open - f * range);
			}
		}
	);
	it('handles a zero range, invalid inputs, CSS strings and changing the opening limit', () => {
		for (const height of [0, 40, 66, NaN])
			expect(sampleSpatialHero(0, height)).toEqual({ progress: 1, height: 66, contentOpacity: 0 });
		for (const fraction of [-1, 0, 1.1, Infinity, NaN])
			expect(spatialHeroHeightCSS({ viewportFraction: fraction, maxPx: -10 })).toBe(
				spatialHeroHeightCSS(undefined)
			);
		expect(spatialHeroHeightCSS('62svh', 56)).toBe('max(56px, 62svh)');
		expect(sampleSpatialHero(267, 600)).toMatchObject({ height: 333, progress: 0.5 });
		expect(sampleSpatialHero(260, 720).height).toBe(460);
		expect(sampleSpatialHero(534, 600).height).toBe(66);
	});
	it('keeps content and the shrinking header on the same boundary', () => {
		for (const height of [390, 844, 900, 1440]) {
			for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
				const scroll = (height - 66) * progress;
				const sample = sampleSpatialHero(scroll, height);
				expect(sample.progress).toBeCloseTo(progress);
				expect(sample.height).toBeCloseTo(height - scroll);
			}
		}
	});
	it('holds the compact header on overscroll and restores the original pose exactly', () => {
		expect(sampleSpatialHero(2000, 900)).toEqual({ progress: 1, height: 66, contentOpacity: 0 });
		const forward = [0, 205, 410, 615, 834].map((scroll) => sampleSpatialHero(scroll, 900));
		expect(
			[834, 615, 410, 205, 0].map((scroll) => sampleSpatialHero(scroll, 900)).reverse()
		).toEqual(forward);
		expect(sampleSpatialHero(-100, 900)).toEqual(forward[0]);
	});
	it('supports custom compact heights and short landscape viewports', () => {
		expect(sampleSpatialHero(250, 350, 100).height).toBe(100);
		expect(sampleSpatialHero(100, 60, 80).height).toBe(80);
		expect(sampleSpatialHero(1000, 400, 0).height).toBe(48);
	});
});

describe('links between open heroes', () => {
	const desk = new URL('https://example.test/desk/?mode=light');
	const room = new URL('/room/', desk);
	const target = (href?: string): SpatialScene => ({
		kind: 'scene', id: 'other', title: 'Room', href: room.pathname,
		camera: { position: [1, 2, 3], target: [0, 0, 0] },
		environment: {}, fallbackImage: '/room.webp',
		placements: ['cabinet', 'truck'].map(id => ({
			id, href: id === 'truck' ? href : undefined,
			object: { id, kind: 'object', title: id, href: '/' + id, hdr: '/room.hdr', geometry: { low: '/a.glb', high: '/b.glb' } }
		}))
	});
	const source = (href?: string) => spatialHeroFrom({ ...target(href), id: 'desk', href: desk.pathname });

	it('prefers the linked placement to another shared model in both directions', () => {
		expect(linkedHero(source('/room/'), [target()], desk, room)).toMatchObject({ id: 'truck', inward: false });
		expect(linkedHero(source(), [target('/desk/')], desk, room)).toMatchObject({ id: 'truck', inward: true });
	});
	it('requires the same site, an open destination and at least one shared model', () => {
		const link = (url: URL) => linkedHero(source(), [target()], desk, url);
		expect(link(new URL('https://elsewhere.test/room/'))).toBeUndefined();
		expect(link(new URL('#products', room))).toBeUndefined();
		expect(link(new URL('/unknown/', desk))).toBeUndefined();
		expect(linkedHero(source(), [{ ...target(), placements: [] }], desk, room)).toBeUndefined();
	});
});
