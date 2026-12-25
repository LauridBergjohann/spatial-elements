/// <reference types="node" />
/** Node-only GLB inspection for build scripts. No renderer or mesh decoder is loaded. */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import type { SpatialElementAssetResource } from './catalog/spatialElementAssets.js';

interface Document {
	asset: { version: string };
	extensionsUsed?: string[];
	extensionsRequired?: string[];
	scene?: number;
	scenes?: { nodes?: number[] }[];
	nodes?: { mesh?: number; children?: number[]; matrix?: number[]; translation?: number[];
		rotation?: number[]; scale?: number[] }[];
	meshes?: { primitives: { attributes: { POSITION: number }; indices?: number; mode?: number }[] }[];
	accessors?: { min?: number[]; max?: number[]; count: number }[];
	materials?: unknown[];
}

export interface SpatialAsset extends SpatialElementAssetResource {
	metadata: {
		bytes: number;
		triangles: number;
		materials: number;
		/** Conservative rest-pose bounds in scene axes, absent for incomplete accessor bounds. */
		bounds?: { min: [number, number, number]; max: [number, number, number] };
	};
}

/** Generate serializable resource metadata. Supply a public URL separately from the local path. */
export async function defineSpatialAsset(file: string | URL, url: string): Promise<SpatialAsset> {
	const bytes = await readFile(file);
	if (!url.trim()) throw new Error('Provide a public asset URL.');
	if (bytes.length < 20 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2 ||
		bytes.readUInt32LE(8) !== bytes.length || bytes.readUInt32LE(16) !== 0x4e4f534a ||
		bytes.readUInt32LE(12) > bytes.length - 20) throw new Error('Expected a GLB 2.0 file with a JSON chunk.');
	const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) as Document;
	if (doc.asset?.version !== '2.0') throw new Error('Expected glTF 2.0 metadata.');
	const extensions = [...new Set([...(doc.extensionsUsed ?? []), ...(doc.extensionsRequired ?? [])])].sort();
	const decoders = new Set<'draco' | 'ktx2' | 'meshopt'>();
	for (const ext of extensions) {
		if (ext === 'KHR_draco_mesh_compression') decoders.add('draco');
		if (ext === 'KHR_texture_basisu') decoders.add('ktx2');
		if (ext === 'EXT_meshopt_compression' || ext === 'KHR_meshopt_compression') decoders.add('meshopt');
	}
	const bounds = new Box3();
	let complete = true, triangles = 0;
	const visited = new Set<number>();
	function visit(index: number, parent: Matrix4) {
		const node = doc.nodes?.[index];
		if (!node || visited.has(index)) throw new Error('Invalid GLB scene hierarchy.');
		visited.add(index);
		const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
			new Vector3().fromArray(node.translation ?? [0, 0, 0]),
			new Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
			new Vector3().fromArray(node.scale ?? [1, 1, 1])
		);
		const world = local.premultiply(parent);
		if (node.mesh !== undefined) {
			const mesh = doc.meshes?.[node.mesh];
			if (!mesh) throw new Error('Missing GLB mesh.');
			for (const p of mesh.primitives) {
				const position = doc.accessors?.[p.attributes.POSITION];
				const count = (p.indices === undefined ? position : doc.accessors?.[p.indices])?.count;
				if (count === undefined) throw new Error('Missing GLB accessor.');
				const mode = p.mode ?? 4;
				if (mode === 4) triangles += Math.floor(count / 3);
				else if (mode === 5 || mode === 6) triangles += Math.max(count - 2, 0);
				if (position?.min && position.max) bounds.union(new Box3(
					new Vector3().fromArray(position.min), new Vector3().fromArray(position.max)
				).applyMatrix4(world));
				else complete = false;
			}
		}
		for (const child of node.children ?? []) visit(child, world);
	}
	for (const root of doc.scenes?.[doc.scene ?? 0]?.nodes ?? []) visit(root, new Matrix4());
	return {
		url, format: 'glb', revision: createHash('sha256').update(bytes).digest('hex'),
		requirements: { extensions, decoders: [...decoders].sort() },
		metadata: {
			bytes: bytes.length, triangles, materials: doc.materials?.length ?? 0,
			bounds: complete && !bounds.isEmpty() ? { min: bounds.min.toArray(), max: bounds.max.toArray() } : undefined
		}
	};
}
