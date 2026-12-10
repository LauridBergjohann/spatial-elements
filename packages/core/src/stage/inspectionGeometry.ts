import { BufferAttribute, BufferGeometry } from 'three/webgpu';

/** Versioned independent surface representation; no cached render materials are modified. */
export interface InspectionSurfaceData {
	version: 1;
	frameRevision: string;
	targets: { id: string; positions: number[]; indices: number[] }[];
}

export function decodeInspectionSurfaces(data: InspectionSurfaceData, frameRevision: string) {
	if (data.version !== 1 || data.frameRevision !== frameRevision || !Array.isArray(data.targets))
		throw new Error('Invalid inspection geometry frame or format.');
	const result = new Map<string, BufferGeometry>();
	try {
		for (const target of data.targets) {
			if (
				!target.id ||
				result.has(target.id) ||
				!Array.isArray(target.positions) ||
				!Array.isArray(target.indices) ||
				!target.positions.length ||
				target.positions.length % 3 ||
				!target.indices.length ||
				target.indices.length % 3 ||
				target.positions.some((n) => !Number.isFinite(n)) ||
				target.indices.some(
					(n) => !Number.isInteger(n) || n < 0 || n >= target.positions.length / 3
				)
			)
				throw new Error('Invalid inspection surface: ' + target.id);
			const geometry = new BufferGeometry();
			geometry.setAttribute('position', new BufferAttribute(new Float32Array(target.positions), 3));
			geometry.setIndex(new BufferAttribute(new Uint32Array(target.indices), 1));
			geometry.computeBoundingBox();
			geometry.computeBoundingSphere();
			result.set(target.id, geometry);
		}
		return result;
	} catch (error) {
		for (const geometry of result.values()) geometry.dispose();
		throw error;
	}
}

export async function loadInspectionSurfaces(
	resource: { url: string; sha256: string },
	frameRevision: string,
	signal: AbortSignal
) {
	const response = await fetch(resource.url, { signal });
	if (!response.ok) throw new Error('Inspection geometry request failed: ' + response.status);
	const bytes = await response.arrayBuffer();
	const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
		n.toString(16).padStart(2, '0')
	).join('');
	if (digest !== resource.sha256) throw new Error('Inspection geometry revision mismatch.');
	const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
	const packed = new Uint8Array(await new Response(stream).arrayBuffer());
	const data = await unpackInspectionSurfaces(packed);
	if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
	return decodeInspectionSurfaces(data, frameRevision);
}

export async function unpackInspectionSurfaces(packed: Uint8Array): Promise<InspectionSurfaceData> {
	if (packed.length < 4) throw new Error('Invalid inspection geometry header.');
	const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
	await MeshoptDecoder.ready;
	const headerLength = new DataView(packed.buffer, packed.byteOffset, packed.byteLength).getUint32(
		0,
		true
	);
	if (headerLength > packed.length - 4) throw new Error('Invalid inspection geometry header.');
	const header = JSON.parse(new TextDecoder().decode(packed.subarray(4, 4 + headerLength)));
	if (
		header.version !== 1 ||
		typeof header.frameRevision !== 'string' ||
		!Array.isArray(header.targets) ||
		!header.targets.length ||
		header.targets.length > 10_000
	)
		throw new Error('Invalid inspection geometry header.');
	let offset = 4 + headerLength;
	const targets = header.targets.map(
		(entry: {
			id: string;
			vertices: number;
			indices: number;
			vertexBytes: number;
			indexBytes: number;
		}) => {
			if (
				![entry.vertices, entry.indices, entry.vertexBytes, entry.indexBytes].every(
					(n) => Number.isSafeInteger(n) && n > 0
				) ||
				entry.vertices > 5_000_000 ||
				entry.indices > 15_000_000 ||
				offset + entry.vertexBytes + entry.indexBytes > packed.length
			)
				throw new Error('Invalid inspection geometry stream.');
			const vertices = new Uint8Array(entry.vertices * 12),
				indices = new Uint8Array(entry.indices * 4);
			MeshoptDecoder.decodeVertexBuffer(
				vertices,
				entry.vertices,
				12,
				packed.subarray(offset, offset + entry.vertexBytes)
			);
			offset += entry.vertexBytes;
			MeshoptDecoder.decodeIndexBuffer(
				indices,
				entry.indices,
				4,
				packed.subarray(offset, offset + entry.indexBytes)
			);
			offset += entry.indexBytes;
			return {
				id: entry.id,
				positions: Array.from(new Float32Array(vertices.buffer)),
				indices: Array.from(new Uint32Array(indices.buffer))
			};
		}
	);
	if (offset !== packed.length) throw new Error('Unexpected inspection geometry payload.');
	return { version: header.version, frameRevision: header.frameRevision, targets };
}
