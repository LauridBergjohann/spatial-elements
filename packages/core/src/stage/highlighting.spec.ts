import { expect, test } from 'vitest';
import { Color, Group, Mesh, MeshStandardMaterial, type WebGPURenderer } from 'three/webgpu';
import { AssemblyFocus } from './AssemblyFocus.js';
import {
	contrastAccent,
	contrastRatio,
	highlightPalette,
	luminance,
	paletteSize
} from './highlightContrast.js';
import { HighlightMotion } from './highlightMotion.js';

test('preserves readable petrol and moves along the accent hue in either direction', () => {
	const ink = '#135a77';
	expect(contrastAccent(ink, '#dce5eb').getHexString()).toBe('135a77');
	for (const [accent, background] of [
		[ink, '#252b31'],
		[ink, '#818181'],
		['#f5de62', '#f7f7f7']
	]) {
		const y = luminance(new Color(background));
		const result = contrastAccent(accent, background);
		expect(contrastRatio(luminance(result), y)).toBeGreaterThanOrEqual(3);
		expect(result.r).not.toBeCloseTo(result.b, 2);
	}
	expect(luminance(contrastAccent(ink, '#252b31'))).toBeGreaterThan(luminance(new Color(ink)));
	expect(luminance(contrastAccent(ink, '#818181'))).toBeLessThan(luminance(new Color(ink)));
});
test('lookup bins protect contrast even at their least favourable endpoint', () => {
	for (const accent of ['#135a77', '#04b78c', '#ff8855']) {
		const { palette } = highlightPalette(accent);
		palette.forEach((c, i) => {
			for (const n of [i, i + 1])
				expect(contrastRatio(luminance(c), (n / paletteSize) ** 2)).toBeGreaterThanOrEqual(3);
		});
	}
});
test('interrupting a fade cannot revive the previous highlight', () => {
	const track = new HighlightMotion<string>();
	expect(track.update('a', 0, false)).toBe(true);
	track.update('a', 60, false);
	expect(track.value).toBeCloseTo(0.75);
	track.update(undefined, 60, false);
	track.update('b', 85, false);
	expect(track.id).toBe('b');
	expect(track.update('b', 205, false)).toBe(false);
	expect(track.value).toBe(1);
	track.update(undefined, 206, true);
	expect(track.id).toBeUndefined();
	expect(track.update('c', 207, true, true)).toBe(false);
	expect(track.value).toBe(1);
	track.reset();
	expect(track.id).toBeUndefined();
});
test('step focus is per placement even with one shared finish and restores the original pipeline', () => {
	const focus = new AssemblyFocus();
	const shared = new MeshStandardMaterial();
	const parts = [1, 2, 3].map((step) => {
		const node = new Group();
		node.userData.spatialSequenceStep = step;
		const mesh = new Mesh(undefined, shared);
		node.add(mesh);
		return mesh;
	});
	const amounts = () => parts.map((p) => focus.amount(p));
	focus.update(2, 0, false, false);
	expect(amounts()).toEqual([1, 0, 0]);
	focus.update(3, 10, false, false);
	expect(focus.update(3, 135, false, false)).toBe(true);
	expect(amounts()).toEqual([1, 0.5, 0]);
	focus.update(2, 136, true, false);
	expect(amounts()).toEqual([1, 0, 0]);
	focus.update(3, 137, true, true);
	expect(amounts()).toEqual([1, 1, 0]);
	const original = {};
	const renderer = { contextNode: original } as WebGPURenderer;
	expect(() =>
		focus.render(renderer, () => {
			expect(renderer.contextNode).not.toBe(original);
			throw Error('interrupted');
		})
	).toThrow('interrupted');
	expect(renderer.contextNode).toBe(original);
	focus.update(0, 200, true, false);
	expect(amounts()).toEqual([0, 0, 0]);
	expect(parts.every((part) => part.material === shared)).toBe(true);
});
