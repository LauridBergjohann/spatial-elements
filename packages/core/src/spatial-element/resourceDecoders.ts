import type { SpatialElementAssetRequirements } from '../catalog/spatialElementAssets.js';

type Decoder = SpatialElementAssetRequirements['decoders'][number];

export function resourceDecoders(extensions: readonly string[]): Decoder[] {
	const decoders = new Set<Decoder>();
	for (const ext of extensions) {
		if (ext === 'KHR_draco_mesh_compression') decoders.add('draco');
		if (ext === 'KHR_texture_basisu') decoders.add('ktx2');
		if (ext === 'EXT_meshopt_compression' || ext === 'KHR_meshopt_compression') decoders.add('meshopt');
	}
	return [...decoders].sort();
}
