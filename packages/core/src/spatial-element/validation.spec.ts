import { expect, test } from 'vitest';
import { isSpatialResource, validateSpatialResource, validateSpatialScene } from './validation.js';
import { spatialHeroFrom, type SpatialScene } from './spatialContent.js';

const asset = {
	url: '../models/desk.glb?v=2', format: 'glb', revision: '2',
	requirements: { extensions: ['KHR_texture_basisu', 'KHR_meshopt_compression'], decoders: ['meshopt', 'ktx2'] },
	metadata: { bytes: 42, triangles: 0, materials: 1, bounds: { min: [-1, 0, 0], max: [1, 1, 1] } }
} as const;

test('checks resource identity without normalizing or fetching the source', () => {
	const json: unknown = JSON.parse(JSON.stringify(asset));
	expect(isSpatialResource(json)).toBe(true);
	expect(validateSpatialResource({ ...asset, url: 'https://cdn.test/id' })).toEqual([]);
	expect(validateSpatialResource({ ...asset, format: 'gltf' })[0].path).toEqual(['format']);
	for (const url of ['#bad', 'file:///local.glb', 'https://[', '']) {
		expect(validateSpatialResource({ ...asset, url })[0].path).toEqual(['url']);
	}
	expect(validateSpatialResource(null)[0].code).toBe('expected-resource');
	expect(json).toEqual(asset);
});

test('reports independent paths for decoder, metadata and transform errors', () => {
	const bad = { ...asset, revision: ' ', requirements: { ...asset.requirements, decoders: ['meshopt'] },
		metadata: { ...asset.metadata, bytes: 0, bounds: { min: [2, 0, 0], max: [1, 2, 1] } },
		bounds: { min: [0, Infinity, 0], max: [1, 1, 1] } };
	expect(validateSpatialResource(bad).map(issue => issue.path)).toEqual([
		['revision'], ['requirements', 'decoders'], ['bounds'], ['metadata', 'bytes'], ['metadata', 'bounds']
	]);
	for (const decoders of [['ktx2', 'ktx2'], ['draco', 'meshopt'], null])
		expect(isSpatialResource({ ...asset, requirements: { ...asset.requirements, decoders } })).toBe(false);
});

test('one object can appear twice, each print retains its own stable identity', () => {
	const print = {
		id: 'boat', transition: { type: 'shared-image', target: 'sailing', mediaId: 'regatta' },
		object: { kind: 'object', id: 'frame', title: 'Print', hdr: '/studio.hdr', geometry: { low: asset, high: asset } }
	} as const;
	const scene: SpatialScene = {
		id: 'studio', kind: 'scene', title: 'Studio', fallbackImage: '/studio.webp',
		environment: { objects: [{ resource: asset }] }, camera: { position: [1, 0, 2], target: [0, 0, 0] },
		placements: [print, { ...print, id: 'wall', transition: undefined }]
	};
	expect(validateSpatialScene(scene)).toEqual([]);
	expect(spatialHeroFrom(scene).elements[0].transition).toEqual(print.transition);
	const broken = { ...scene, placements: [print, { ...print, transition: {}, rotation: [1],
		object: { ...print.object, geometry: { low: asset, high: { ...asset, revision: '3' } } } }],
		environment: { objects: [{ resource: null }] } };
	expect(validateSpatialScene(broken).map(issue => issue.code)).toEqual([
		'expected-resource', 'duplicate-placement', 'invalid-transform', 'conflicting-resource', 'invalid-reference'
	]);
	expect(validateSpatialScene({ ...scene, compactCamera: { ...scene.camera, fov: 180 } })[0].path).toEqual(['compactCamera']);
});
