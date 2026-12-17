import * as THREE from 'three/webgpu';

/** Shared by the detail model, minimap and its isolated captures. */
export const MODEL_ENVIRONMENT_INTENSITY = 0.5;

/** Adjust only private preview materials. Cached source materials also light the live hero. */
export function lightPreviewMaterial(
	material: THREE.Material,
	gains?: Readonly<Record<string, number>>
) {
	const gain = gains?.[material.name];
	if (
		gain &&
		gain > 0 &&
		Number.isFinite(gain) &&
		gain !== 1 &&
		material instanceof THREE.MeshStandardMaterial
	)
		material.color.multiplyScalar(gain);
}

export function addModelLights(scene: THREE.Scene) {
	scene.environmentIntensity = MODEL_ENVIRONMENT_INTENSITY;
	scene.add(new THREE.HemisphereLight(0xffffff, 0x20242d, 0.8));
	const key = new THREE.DirectionalLight(0xffffff, 2.6);
	key.position.set(4, 5, 3);
	scene.add(key);
}
