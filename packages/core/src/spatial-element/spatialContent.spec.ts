import { heroScanEnabled, resolveHeroLink } from './spatialHero.js';
import { describe, expect, it } from 'vitest';
import {
	spatialHeroFrom,
	resolveSpatialCollection,
	type SpatialObject,
	type SpatialScene
} from './spatialContent.js';

const object: SpatialObject = {
	kind: 'object',
	id: 'same',
	title: 'Tool',
	hdr: '/tool.hdr',
	geometry: { low: '/a.glb', high: '/b.glb' }
};
const scene: SpatialScene = {
	kind: 'scene',
	id: 'same',
	title: 'Workshop',
	environment: { hdr: '/room.hdr' },
	href: '/workshop',
	camera: { position: [1, 2, 3], target: [0, 0, 0] },
	fallbackImage: '/room.webp',
	placements: [
		{ id: 'first', object },
		{ id: 'second', object, position: [1, 0, 0] }
	]
};
describe('Reusable spatial content', () => {
	it('keeps content, list occurrence and navigation independent', () => {
		const items = resolveSpatialCollection([
			object,
			scene,
			{ source: scene, itemKey: 'repeat', href: '/other' }
		]);
		expect(items.map((item) => item.href)).toEqual(['', '/workshop', '/other']);
		expect(items[1].scene).toBe(items[2].scene);
		expect(items[1].itemKey).not.toBe(items[0].id);
		expect(() => resolveSpatialCollection([scene, scene])).toThrow(/itemKey/);
	});
	it('projects repeated placements and environment-only scenes without changing the product', () => {
		const hero = spatialHeroFrom(scene);
		expect(hero.elements.map((e) => e.placementId)).toEqual(['first', 'second']);
		expect(hero.environment).toBe(scene.environment);
		expect(object.hdr).toBe('/tool.hdr');
		expect(spatialHeroFrom({ ...scene, placements: [] }).elements).toEqual([]);
		expect(() =>
			spatialHeroFrom({ ...scene, placements: [scene.placements[0], scene.placements[0]] })
		).toThrow(/placement/);
		expect(spatialHeroFrom(object, scene).elements[0].element.geometry).toBe(object.geometry);
	});
});

describe('Hero navigation', () => {
	const linked = { ...object, href: '/tool/' };
	const placements = [
		{ id: 'default', object: linked },
		{ id: 'inherited', object: linked, href: undefined, label: '  ' },
		{ id: 'other', object: linked, href: '/manual/', label: 'Open manual' },
		{ id: 'external', object, href: 'https://example.org/', label: 'Visit site' },
		{ id: 'disabled', object: linked, href: null },
		{ id: 'legacy', object: linked, href: '' },
		{ id: 'unlinked', object }
	];
	const hero = spatialHeroFrom({ ...scene, placements });
	it('resolves each occurrence independently and only prepares the original route', () => {
		const own = { href: '/tool/', label: 'Tool', detail: true };
		expect(hero.elements.map(resolveHeroLink)).toEqual([
			own, own,
			{ href: '/manual/', label: 'Open manual', detail: false },
			{ href: 'https://example.org/', label: 'Visit site', detail: false },
			undefined, undefined, undefined
		]);
		expect(hero.elements[4].href).toBeNull();
		expect(linked.href).toBe('/tool/');
		expect(object.href).toBeUndefined();
		const { element } = hero.elements[0];
		expect(resolveHeroLink({ element, href: element.href, label: '' })).toEqual(own);
		expect(resolveHeroLink({ element, href: null })).toBeUndefined();
		expect(resolveHeroLink({ element, href: '' })).toBeUndefined();
		expect(spatialHeroFrom(linked, { ...scene, placement: { href: null } }).elements[0].href).toBeNull();
	});
	it('only offers a sweep when at least one target is enabled', () => {
		const elements = hero.elements.slice(4);
		expect(heroScanEnabled({ elements, highlight: true })).toBe(false);
		expect(heroScanEnabled({ elements: [], highlight: {} })).toBe(false);
		expect(heroScanEnabled({ elements: hero.elements.slice(3), highlight: {} })).toBe(true);
		expect(heroScanEnabled({ elements: hero.elements, highlight: false })).toBe(false);
	});
});
