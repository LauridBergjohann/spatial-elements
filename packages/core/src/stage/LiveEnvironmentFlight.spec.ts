import { it, expect, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import {
	captureSpatialElementProjection,
	type SpatialGeometryCapture
} from '../catalog/SpatialGeometryCapture.js';
import { heroResource, resolveSpatialElementGeometry } from '../spatial-element/spatialElementGeometry.js';
import {
	LiveEnvironmentFlight,
	flightCamera,
	sampleFlight,
	compatibleWorld,
	matchesProduct,
	type FlightSource
} from './LiveEnvironmentFlight.js';
import type { SpatialHeroElement } from '../spatial-element/spatialHero.js';
import type { resolveStageProfile } from './resolveStageProfile.js';
it('rejects matching URLs with a different stage, placement, product, or asset revision', () => {
	const env = { hdr: 'light', background: 'hall', rotation: 1 };
	const detail = { environment: env, environmentOptions: { placement: { scale: 0.2 } } };
	const geometry = { high: 'hi', low: 'lo', revision: 'a' };
	const item = { scale: 0.2, element: { geometry, id: 'test', ...detail } } as SpatialHeroElement;
	const profile = {
		detailEnvironment: structuredClone(detail),
		spatialElementId: 'test',
		lodPair: resolveSpatialElementGeometry(geometry),
		model: {}
	} as ReturnType<typeof resolveStageProfile>;
	expect(matchesProduct(item, env, profile)).toBe(true);
	const cardGeometry = { ...geometry, preview: 'batched-card-only.glb' };
	const assembly = { ...cardGeometry, heroLod: 'low' as const };
	expect(heroResource(assembly, true).url).toBe(cardGeometry.preview);
	expect(heroResource(assembly).url).toBe(geometry.low);
	expect(heroResource(cardGeometry).url).toBe(geometry.high);
	expect(matchesProduct({ ...item, element: { ...item.element, geometry: assembly } }, env, profile)).toBe(true);
	expect(matchesProduct({ ...item, element: { ...item.element, geometry: { ...assembly, high: geometry.low } } }, env, profile)).toBe(false);
	expect(resolveSpatialElementGeometry(cardGeometry, true).low.url).toBe(cardGeometry.preview);
	expect(matchesProduct({ ...item, element: { ...item.element, geometry: cardGeometry } }, env, profile)).toBe(true);
	const promoted = { ...item, element: { ...item.element, geometry: { ...geometry, low: 'hi' } } };
	expect(matchesProduct(promoted, env, profile)).toBe(true);
	for (const change of [
		{ high: 'other' },
		{ revision: 'b' },
		{ high: { url: 'hi', revision: 'new', format: 'glb' as const } }
	]) {
		expect(
			matchesProduct(promoted, env, {
				...profile,
				lodPair: resolveSpatialElementGeometry({ ...geometry, ...change })
			})
		).toBe(false);
	}
	expect(
		matchesProduct(
			{ ...item, element: { ...item.element, geometry: { ...geometry, low: 'other' } } },
			env,
			profile
		)
	).toBe(false);
	expect(matchesProduct({ ...item, placementId: 'desk-left' }, env, profile)).toBe(true);
	expect(matchesProduct({ ...item, placementId: 'desk-right', scale: 0.1 }, env, profile)).toBe(
		false
	);
	expect(matchesProduct(item, env, { ...profile, spatialElementId: 'other' })).toBe(false);
	expect(
		matchesProduct(item, env, {
			...profile,
			lodPair: resolveSpatialElementGeometry({ ...geometry, revision: 'b' })
		})
	).toBe(false);
	expect(compatibleWorld({ ...env, rotation: 0 }, item, detail)).toBe(false);
	expect(compatibleWorld(env, { ...item, scale: 0.1 }, detail)).toBe(false);
});
it('keeps the display and its backing distinct in the flight depth buffer', () => {
	const camera = new THREE.PerspectiveCamera(42, 1.9, 0.01, 100);
	camera.position.z = 2;
	const pose = captureSpatialElementProjection(new THREE.Group(), camera);
	const start = flightCamera(pose, pose.model);
	const { eye } = sampleFlight(start, start, pose.model, pose.model, 0.5);
	const front = new THREE.Vector3().project(eye).z;
	const back = new THREE.Vector3(0, 0, -0.0005).project(eye).z;
	expect(Math.abs(back - front) * 2 ** 23).toBeGreaterThan(8);
});
it('matches cropped start and off-axis target and visits a real intermediate viewpoint', () => {
	const camera = new THREE.PerspectiveCamera(42, 1.9, 0.01, 100);
	camera.position.set(0, 0.3, 1);
	camera.lookAt(0, 0, 0);
	const product = new THREE.Group();
	product.position.x = 0.12;
	product.rotation.y = 0.3;
	const a = captureSpatialElementProjection(product, camera);
	a.clip.premultiply(new THREE.Matrix4().makeScale(1, 0.7, 1).setPosition(0, 0.3, 0));
	product.position.set(0.03, 0, 0);
	product.rotation.y = 0;
	product.scale.setScalar(3);
	camera.position.set(0.5, 0.4, 0.7);
	camera.lookAt(0, 0, 0);
	camera.setViewOffset(1440, 900, 232, 0, 1440, 900);
	const b = captureSpatialElementProjection(product, camera);
	const start = flightCamera(a, a.model),
		end = flightCamera(b, a.model);
	for (const t of [0, 0.5, 1]) {
		const { eye, placed } = sampleFlight(start, end, a.model, a.model, t);
		expect(placed.elements[12]).toBeCloseTo(0.12);
		if (t === 0.5) {
			expect(eye.position.distanceTo(start.position)).toBeGreaterThan(0.1);
			expect(eye.position.distanceTo(end.position)).toBeGreaterThan(0.1);
		} else {
			const p = new THREE.Vector3(0.05, 0.01, 0.03);
			const screen = p.clone().applyMatrix4(placed).project(eye);
			const expected = p.applyMatrix4(t === 0 ? a.clip : b.clip);
			expect(screen.x).toBeCloseTo(expected.x, 6);
			expect(screen.y).toBeCloseTo(expected.y, 6);
		}
	}
});
it('releases the flight once if cancelled before drawing', () => {
	const remove = vi.fn(),
		dispose = vi.fn();
	vi.stubGlobal('document', {
		createElement: () => ({
			width: 1,
			height: 1,
			setAttribute: vi.fn(),
			dataset: {},
			style: {},
			remove
		})
	});
	try {
		const flight = new LiveEnvironmentFlight(
			{ detail: { dispose } } as unknown as FlightSource,
			{} as SpatialGeometryCapture,
			{} as HTMLElement,
			true,
			'#fff'
		);
		flight.dispose();
		flight.dispose();
		expect(dispose).toHaveBeenCalledOnce();
		expect(remove).toHaveBeenCalledOnce();
	} finally {
		vi.unstubAllGlobals();
	}
});
