import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileLoader } from 'three';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';

const library = fileURLToPath(new URL('./bricks/library/', import.meta.url));
// Offline conversion must never silently fall back to external resources.
FileLoader.prototype.load = function (url, onLoad, _progress, onError) {
	const file = path.resolve(this.path || '', url);
	queueMicrotask(() => {
		if (!file.startsWith(library) || !existsSync(file))
			return onError?.(new Error('Missing local dependency: ' + file));
		onLoad(readFileSync(file, 'utf8'));
	});
};

export async function readModel(text) {
	const loader = new LDrawLoader();
	loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
	loader.setPartsLibraryPath(library.replaceAll('\\', '/'));
	await loader.preloadMaterials(path.join(library, 'LDConfig.ldr'));
	// Studio's Trans-Black alias is not yet a standard LDConfig code.
	const mapped = text.replace(/^1 100040 /gm, '1 10375 ');
	return new Promise((resolve, reject) => loader.parse(mapped, resolve, reject));
}
