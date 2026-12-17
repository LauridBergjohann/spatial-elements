import * as THREE from 'three/webgpu';
import type { Material, Mesh, Object3D } from 'three';
import { MINIMAP_MODEL_RENDER_ORDER } from '../stageConstants.js';
import { disposeMaterialOnly } from '../stageSceneUtils.js';
import { lightPreviewMaterial, MODEL_ENVIRONMENT_INTENSITY } from '../modelLighting.js';
import { releaseMeshOpacity, setMeshOpacity } from '../meshOpacity.js';

/** Original material state retained while a minimap fades between overlay and hover views. */
export interface MinimapMaterialOpacityState {
	readonly material: Material;
	opacity: number;
	transparent: boolean;
	depthWrite: boolean;
	setOpacity(opacity: number): void;
}

const ownedMaterials = new WeakMap<Mesh, Material | Material[]>();

/** Clones minimap materials so opacity changes cannot mutate the main element. */
export function prepareMinimapModel(model: Object3D, gains?: Readonly<Record<string, number>>) {
	const materials: MinimapMaterialOpacityState[] = [];
	model.traverse((child) => {
		const mesh = child as Mesh;
		if (!mesh.isMesh) return;
		mesh.frustumCulled = false;
		mesh.renderOrder = MINIMAP_MODEL_RENDER_ORDER;
		mesh.material = cloneMinimapMaterial(mesh.material);
		ownedMaterials.set(mesh, mesh.material);
		const meshMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
		meshMaterials.forEach((material, index) => {
			lightPreviewMaterial(material, gains);
			materials.push({
				get material() { return Array.isArray(mesh.material) ? mesh.material[index] : mesh.material; },
				opacity: material.opacity,
				transparent: material.transparent,
				depthWrite: material.depthWrite,
				setOpacity(opacity) { setMeshOpacity(mesh, 'minimap', opacity); }
			});
		});
	});
	return materials;
}

/** Keeps the isolated capture's illumination identical to the detail model. */
export function configureMinimapCaptureLighting(scene: THREE.Scene) {
	// The live detail and catalog are environment-lit. Adding a separate key
	// here overexposes the small model as it transitions to an isolated capture.
	scene.environmentIntensity = MODEL_ENVIRONMENT_INTENSITY;
}

/** Disposes material clones owned by a minimap model. */
export function disposeMinimapModelMaterials(model: Object3D) {
	model.traverse((child) => {
		const mesh = child as Mesh;
		if (!mesh.isMesh) return;
		releaseMeshOpacity(mesh);
		const owned = ownedMaterials.get(mesh);
		if (owned) {
			disposeMaterialOnly(owned);
			ownedMaterials.delete(mesh);
		} else disposeMaterialOnly(mesh.material);
	});
}

function cloneMinimapMaterial(material: Material | Material[]): Material | Material[] {
	return Array.isArray(material)
		? material.map(cloneSingleMinimapMaterial)
		: cloneSingleMinimapMaterial(material);
}

function cloneSingleMinimapMaterial(material: Material): Material {
	const clone = material.clone();
	clone.needsUpdate = true;
	return clone;
}
