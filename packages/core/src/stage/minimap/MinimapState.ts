import * as THREE from 'three/webgpu';
import type { Object3D } from 'three';
import type { MinimapMaterialOpacityState } from './MinimapModel.js';
import type { MinimapBlurPipeline } from '../MinimapBlurPipeline.js';
import type { StageMinimapOptions } from '../stageTypes.js';
import type { SequenceTransitionPass } from '../SequenceTransitionPass.js';

export type ResolvedStageMinimapOptions = Required<Omit<StageMinimapOptions, 'dockedView'>>;

export type { MinimapMaterialOpacityState } from './MinimapModel.js';

/**
 * Owns all resources and animated values for one panel-backed element minimap.
 *
 * The live display model stays separate from the isolated blur capture so pointer
 * interaction cannot change the pixels used by the overlay.
 */
export interface StageMinimapState {
	/** Temporary sharp image of the same blended capture used by the blur. */
	sequenceTransition?: {
		pass: SequenceTransitionPass;
		mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.NodeMaterial>;
		center: { value: THREE.Vector2 };
		size: { value: THREE.Vector2 };
		opacity: { value: number };
	};
	panelIndex: number;
	screenCamera: THREE.PerspectiveCamera;
	camera: THREE.PerspectiveCamera;
	captureCamera: THREE.PerspectiveCamera;
	model: Object3D;
	sourceRoot: Object3D;
	displayModel: Object3D;
	/** Canonical element root within the minimap's centering/orientation hierarchy. */
	spatialElementRoot: Object3D;
	/** Per-mesh bound points expressed in the centered display model's local coordinates. */
	modelBoundsPoints: THREE.Vector3[];
	/** Camera-relative element pose captured from the fitted initial stage view. */
	restQuaternion: THREE.Quaternion;
	/** Optional camera-relative element pose authored for the docked presentation. */
	dockedQuaternion?: THREE.Quaternion;
	displayMaterials: MinimapMaterialOpacityState[];
	displayOpacity: number;
	layer: THREE.Group;
	modelRadius: number;
	baseWidth: number;
	baseHeight: number;
	baseRadius: number;
	currentWidth: number;
	currentHeight: number;
	sourceScene: THREE.Scene;
	captureLayer: THREE.Group;
	contextTarget: THREE.RenderTarget;
	displayTarget: THREE.RenderTarget;
	panelTarget: THREE.RenderTarget;
	blurPipeline: MinimapBlurPipeline;
	displayMaterial: THREE.NodeMaterial;
	displayQuad: THREE.QuadMesh;
	overlayComposite: THREE.Mesh<THREE.BufferGeometry, THREE.NodeMaterial>;
	/** Live source used to composite the glass result over the active stage capture. */
	stageCaptureTexture: { value: THREE.Texture };
	/** Matching preallocated blur capture used by frosted minimap surfaces. */
	stageBlurTexture: { value: THREE.Texture };
	overlayVisibility: { value: number };
	overlayPanelSize: { value: THREE.Vector2 };
	overlayViewportCenter: { value: THREE.Vector2 };
	overlayViewportHalfSize: { value: THREE.Vector2 };
	overlayViewportRadii: { value: THREE.Vector4 };
	captureUvScale: { value: THREE.Vector2 };
	blurGuard: number;
	captureExtentWidth: number;
	captureExtentHeight: number;
	overlayRing: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicNodeMaterial>;
	/** Stable depth variants avoid material recompilation on each zoom boundary. */
	ringRestMaterial: THREE.MeshBasicNodeMaterial;
	ringForegroundMaterial: THREE.MeshBasicNodeMaterial;
	overlayProgress: number;
	overlayGeometryWidth: number;
	overlayGeometryHeight: number;
	overlayGeometryDirty: boolean;
	/** Reusable numeric snapshot used to invalidate the expensive overlay captures. */
	overlayCaptureState: number[];
	overlayCaptureDirty: boolean;
	overlayCaptureValid: boolean;
	panelCaptureState: number[];
	panelCaptureDirty: boolean;
	panelCaptureValid: boolean;
	pointerReveal: number;
	/** Whether the panel-backed minimap intersects the viewport preload area. */
	viewportVisible: boolean;
	options: ResolvedStageMinimapOptions;
}
