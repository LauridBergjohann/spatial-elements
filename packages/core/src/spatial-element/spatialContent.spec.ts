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
