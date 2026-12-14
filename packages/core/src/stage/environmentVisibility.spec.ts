import { it, expect } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { splitAmount, environmentVisibility, underViewSoftness } from './environmentVisibility.js';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';
import type { SpatialEnvironmentOptions } from '../spatial-element/spatialHero.js';
const at = (y: number, options: SpatialEnvironmentOptions = {}, split = 0) =>
	environmentVisibility(
		{ surface: { position: [0, 1, 0], size: [2, 2] } },
		options,
		new Vector3(0, y, 1),
		new Vector3(0, 1.05, 0),
		split
	);
it('fades using signed distance to the authored slab and the final look direction', () => {
	expect(at(1).support).toBe(0);
	expect(at(1.2).support).toBeGreaterThan(0);
	expect(at(1.2).support).toBeLessThan(1);
	expect(at(1.5).support).toBe(1);
	expect(at(0, { surfaceVisibility: 'always' }).support).toBe(1);
	expect(at(2, { surfaceVisibility: 'hidden' }).support).toBe(0);
});
it('retains the room below a support when the soft backdrop is enabled', () => {
	expect(at(0, { softBackgroundBelow: true })).toMatchObject({ support: 0, background: 1 });
	expect(at(2, { softBackgroundBelow: true })).toMatchObject({ support: 1, background: 1 });
});
it('softens progressively below the horizon without changing the room opacity at the tabletop', () => {
	const soft = (y: number) => underViewSoftness(new Vector3(0, y, 1), new Vector3());
	expect(soft(0.2)).toBe(0);
	expect(soft(0)).toBeLessThan(0.04);
	expect(soft(-0.2)).toBeGreaterThan(soft(0));
	expect(soft(-0.2)).toBeLessThan(0.5);
	expect(soft(-1)).toBe(1);
	const view = (y: number) => at(y, { softBackgroundBelow: true });
	expect(view(1.22).support).toBe(1);
	expect(view(1.1).support).toBeGreaterThan(0);
	expect(view(1.1).support).toBeLessThan(1);
	for (const y of [1.22, 1.1, 1, 0.75]) expect(view(y).background).toBe(1);
});
it('retains the architecture throughout floor withdrawal until the story isolates the product', () => {
	for (const y of [0.2, 0.05, 0, -0.5]) {
		const view = (split: number) => environmentVisibility(
			{ surface: { size: [20, 20], kind: 'floor' }, depthOfField: { near: 3, far: 8, radius: 0.01 } },
			{ softBackgroundBelow: true, splitSections: 'isolate' },
			new Vector3(0, y, 1), new Vector3(0, 0.1, 0), split
		);
		expect(view(0).background).toBe(1);
		expect(view(0.5).background).toBe(0.5);
		expect(view(1)).toMatchObject({ support: 0, background: 0 });
	}
});
it('can fade the room in lockstep with the surface without changing the default or the studio', () => {
	const follow = { fadeBackgroundWithSurface: true };
	expect(at(0).background).toBe(1);
	expect(at(0, follow).background).toBe(0);
	expect(at(1.2, follow).background).toBe(at(1.2, follow).support);
	expect(at(2, follow).background).toBe(1);
	expect(at(0, { surfaceVisibility: 'hidden' })).toMatchObject({ support: 0, background: 1 });
	expect(at(2, { ...follow, splitSections: 'isolate' }, 1).background).toBe(0);
	expect(at(2, { ...follow, splitSections: 'background' }, 1).background).toBe(1);
});
it('keeps a modelled floor at eye level and fades before crossing it', () => {
	const view = (height: number) =>
		environmentVisibility(
			{ surface: { kind: 'floor', size: [30, 48] } },
			{ fadeBackgroundWithSurface: true },
			new Vector3(1, height, 4),
			new Vector3(1, 1.5, 0),
			0
		);
	expect(view(1.5)).toMatchObject({ support: 1, background: 1 });
	expect(view(0.3).support).toBeGreaterThan(0);
	expect(view(0.3).support).toBeLessThan(1);
	expect(view(0)).toMatchObject({ support: 0, background: 0 });
});
it('leaves the projected interior before the camera reaches an authored wall', () => {
	const view = (x: number) =>
		environmentVisibility(
			{ groundProjection: { captureHeight: 1.5, radius: 25, wallRadius: 6 } },
			{},
			new Vector3(x, 1.5, 0),
			new Vector3(0, 1, -4),
			0
		);
	expect(view(4).support).toBe(1);
	expect(view(5).support).toBeGreaterThan(0);
	expect(view(5).support).toBeLessThan(1);
	expect(view(5.9)).toMatchObject({ support: 0, background: 1 });
	expect(view(6).support).toBe(0);
	expect(view(4).support).toBe(1);
});
it('keeps only the room in background mode, and never resurrects an isolated workbench', () => {
	expect(at(2, { splitSections: 'background' }, 1)).toMatchObject({ support: 0, background: 1 });
	expect(at(2, { splitSections: 'keep' }, 1).support).toBe(1);
	for (const y of [2, 0.5, 1.1, 2])
		expect(at(y, { splitSections: 'isolate' }, 1)).toMatchObject({ support: 0, background: 0 });
	expect(at(2, { splitSections: 'isolate' }, 0.5)).toMatchObject({ support: 0.5, background: 0.5 });
});
it('uses the displayed first leg even in a fixed stage and holds between later stations', () => {
	const frame = {
		fixedStage: true,
		anchors: [{ scrollY: 0 }, { scrollY: 100 }, { scrollY: 200 }],
		scrollY: 200
	} as DetailSectionFrame;
	expect(splitAmount(frame)).toBe(1);
	for (const [from, to, progress, t] of [
		[0, 1, 0.6, 0.6],
		[1, 0, 0.4, 0.6],
		[1, 2, 0, 1],
		[0, 0, 1, 0]
	])
		expect(
			splitAmount({
				...frame,
				story: { position: 0, from, to, progress, opacity: 1, settling: false }
			})
		).toBeCloseTo(t);
	expect(splitAmount()).toBe(0);
});
it('keeps the aligned hall after losing the floor and fades to neutral at extremes', () => {
	const view = (
		x: number,
		y: number,
		splitSections: SpatialEnvironmentOptions['splitSections'] = 'keep'
	) =>
		environmentVisibility(
			{ groundProjection: { captureHeight: 1.5, radius: 25 } },
			{ splitSections },
			new Vector3(x, y, 0),
			new Vector3(0, 1, -4),
			1
		);
	expect(view(8.1, 1.5)).toMatchObject({ support: 0, background: 1 });
	expect(view(0, 1.5, 'background')).toMatchObject({ support: 0, background: 1 });
	expect(view(0, 1.5, 'isolate')).toMatchObject({ support: 0, background: 0 });
	expect(view(0, -1)).toMatchObject({ support: 0, background: 0 });
	expect(view(12, 1.5)).toMatchObject({ support: 0, background: 0 });
});
it('returns exactly to the photographed floor after low, extreme or close views', () => {
	const ground = (x: number, y: number, z: number) =>
		environmentVisibility(
			{ groundProjection: { captureHeight: 1.5, radius: 25 } },
			{},
			new Vector3(x, y, z),
			new Vector3(0, 1, -4),
			0
		).support;
	expect(ground(0, 1.5, 0)).toBe(1);
	expect(ground(0, 0, 0)).toBe(0);
	expect(ground(9, 1.5, 0)).toBe(0);
	expect(ground(0, 1, -3.9)).toBe(0);
	expect(ground(0, 1.5, 0)).toBe(1);
});
