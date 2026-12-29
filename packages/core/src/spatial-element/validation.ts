import type { SpatialElementAssetResource } from '../catalog/spatialElementAssets.js';
import { resourceDecoders } from './resourceDecoders.js';

export interface SpatialValidationIssue {
	path: (string | number)[];
	code: string;
}

type Path = SpatialValidationIssue['path'];
type Fields = Record<string, unknown>;
const fields = (v: unknown): v is Fields => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const vector = (v: unknown): v is number[] => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const strings = (v: unknown): v is string[] =>
	Array.isArray(v) && v.every(text) && new Set(v).size === v.length;

function locationOf(value: unknown) {
	if (!text(value) || value !== value.trim() || /^[?#]|[\\\u0000-\u001f]/.test(value)) return;
	try {
		const url = new URL(value, 'https://example.invalid/');
		if (url.protocol === 'https:' || url.protocol === 'http:') return url;
	} catch { /* Report malformed URLs with their field path. */ }
}

class Check {
	issues: SpatialValidationIssue[] = [];

	fail(path: Path, code: string) {
		this.issues.push({ path, code });
	}

	bounds(value: unknown, path: Path) {
		if (!fields(value) || !vector(value.min) || !vector(value.max))
			return this.fail(path, 'invalid-bounds');
		const max = value.max;
		if (value.min.some((n, i) => n > max[i])) this.fail(path, 'inverted-bounds');
	}

	resource(value: unknown, path: Path) {
		if (!fields(value)) return this.fail(path, 'expected-resource');
		const url = locationOf(value.url);
		if (!url) this.fail([...path, 'url'], 'invalid-url');
		const ext = url?.pathname.match(/\.(glb|gltf)$/i)?.[1].toLowerCase();
		if ((value.format !== 'glb' && value.format !== 'gltf') || (ext && value.format !== ext))
			this.fail([...path, 'format'], 'invalid-format');
		if (!text(value.revision)) this.fail([...path, 'revision'], 'missing-revision');

		const req = value.requirements;
		if (req !== undefined) {
			const base = [...path, 'requirements'];
			if (!fields(req)) this.fail(base, 'invalid-requirements');
			else if (!strings(req.extensions)) this.fail([...base, 'extensions'], 'invalid-extensions');
			else {
				const expected = resourceDecoders(req.extensions);
				if (!strings(req.decoders) || req.decoders.length !== expected.length ||
					req.decoders.some((name) => !expected.some((decoder) => decoder === name)))
					this.fail([...base, 'decoders'], 'invalid-decoders');
			}
		}

		// Bounds are also commonly retained on their own in compact manifests.
		if (value.bounds !== undefined) this.bounds(value.bounds, [...path, 'bounds']);
		const meta = value.metadata;
		if (meta !== undefined) {
			const base = [...path, 'metadata'];
			if (!fields(meta)) return this.fail(base, 'invalid-metadata');
			for (const key of ['bytes', 'triangles', 'materials']) {
				const n = meta[key];
				if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < (key === 'bytes' ? 1 : 0))
					this.fail([...base, key], 'invalid-count');
			}
			if (meta.bounds !== undefined) this.bounds(meta.bounds, [...base, 'bounds']);
		}
	}

	pose(value: Fields, path: Path) {
		for (const key of ['position', 'rotation', 'scale']) {
			const v = value[key];
			if (v !== undefined && !vector(v) && !(key === 'scale' && Number.isFinite(v)))
				this.fail([...path, key], 'invalid-transform');
		}
	}

	environment(value: unknown, path: Path) {
		if (!fields(value)) return this.fail(path, 'expected-environment');
		if (value.objects === undefined) return;
		if (!Array.isArray(value.objects)) return this.fail([...path, 'objects'], 'expected-array');
		value.objects.forEach((item, i) => {
			const base = [...path, 'objects', i];
			if (!fields(item)) return this.fail(base, 'expected-object');
			this.pose(item, base);
			this.resource(item.resource, [...base, 'resource']);
		});
	}

	object(value: unknown, path: Path) {
		if (!fields(value) || value.kind !== 'object') return this.fail(path, 'expected-object');
		for (const key of ['id', 'title', 'hdr'])
			if (!text(value[key])) this.fail([...path, key], 'expected-text');
		if (value.environment !== undefined) this.environment(value.environment, [...path, 'environment']);
		const g = value.geometry;
		const base = [...path, 'geometry'];
		if (!fields(g)) return this.fail(base, 'expected-geometry');
		if (g.bounds !== undefined) this.bounds(g.bounds, [...base, 'bounds']);
		for (const key of ['low', 'high', 'preview']) {
			const v = g[key];
			if (v === undefined && key === 'preview') continue;
			if (typeof v === 'string') {
				if (!locationOf(v)) this.fail([...base, key], 'invalid-url');
			} else {
				this.resource(v, [...base, key]);
				const high = g.high;
				if (key !== 'high' && fields(v) && fields(high) && v.url === high.url &&
					(v.revision !== high.revision || v.format !== high.format ||
						JSON.stringify(v.requirements) !== JSON.stringify(high.requirements)))
					this.fail([...base, key], 'conflicting-resource');
			}
		}
	}

	scene(value: unknown) {
		if (!fields(value) || value.kind !== 'scene') return this.fail([], 'expected-scene');
		for (const key of ['id', 'title', 'fallbackImage'])
			if (!text(value[key])) this.fail([key], 'expected-text');
		for (const key of ['camera', 'portraitCamera', 'compactCamera']) {
			const c = value[key];
			if (key !== 'camera' && c === undefined) continue;
			if (!fields(c) || !vector(c.position) || !vector(c.target) ||
				(c.fov !== undefined && !(typeof c.fov === 'number' && c.fov > 0 && c.fov < 180)))
				this.fail([key], 'invalid-camera');
		}
		this.environment(value.environment, ['environment']);
		if (!Array.isArray(value.placements)) return this.fail(['placements'], 'expected-array');
		const ids = new Set<string>();
		value.placements.forEach((item, i) => {
			const base = ['placements', i];
			if (!fields(item)) return this.fail(base, 'expected-placement');
			if (!text(item.id)) this.fail([...base, 'id'], 'expected-text');
			else if (ids.has(item.id)) this.fail([...base, 'id'], 'duplicate-placement');
			else ids.add(item.id);
			this.pose(item, base);
			this.object(item.object, [...base, 'object']);
			const ref = item.transition;
			if (ref !== undefined && (!fields(ref) || ref.type !== 'shared-image' ||
				!text(ref.target) || !text(ref.mediaId))) this.fail([...base, 'transition'], 'invalid-reference');
		});
	}
}

/** Validate a JSON resource without fetching it or loading a renderer. */
export function validateSpatialResource(value: unknown): SpatialValidationIssue[] {
	const check = new Check();
	check.resource(value, []);
	return check.issues;
}

/** Narrow an untrusted JSON resource after the same structural checks. */
export function isSpatialResource(value: unknown): value is SpatialElementAssetResource {
	return validateSpatialResource(value).length === 0;
}

/** Check scene identity, cameras, placements, asset references and image mappings.
 * This intentionally does not type-guard arbitrary rendering and content options. */
export function validateSpatialScene(value: unknown): SpatialValidationIssue[] {
	const check = new Check();
	check.scene(value);
	return check.issues;
}
