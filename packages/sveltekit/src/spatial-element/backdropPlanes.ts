import { emitPortal } from '../stage/portalEvents.js';
import {
	backdropPlane,
	backdropView,
	type BackdropCamera
} from '@spatial-elements/core/spatial-element/backdropOrbit';

/** The same projection runs on the live scene and on the returning portal snapshot. */
export function backdropPlanes(scene: HTMLElement, camera: BackdropCamera) {
	const planes = Array.from(scene.querySelectorAll<HTMLElement>('[data-spatial-plane]'), (node) => {
		const [depth, yaw = 0, pitch = 0, roll = 0] = node.dataset
			.spatialPlane!.trim()
			.split(/\s+/)
			.map(Number);
		if (
			!node.offsetWidth ||
			depth >= 1 ||
			![depth, yaw, pitch, roll].every(Number.isFinite)
		)
			return;
		const project = backdropPlane(
			camera,
			node.offsetLeft,
			node.offsetTop,
			node.offsetWidth,
			depth,
			yaw,
			pitch,
			roll
		);
		return { node, project };
	});
	return (x: number, y: number) => {
		const view = backdropView(camera, x, y);
		for (const plane of planes) {
			if (!plane) continue;
			const { node, project } = plane;
			const { matrix, eye, neutral } = project(view);
			// Keep centring in the same property. CSS optimisers may fold
			// an independent translate into the authored fallback transform.
			node.style.transform = 'translate(-50%, -50%) matrix3d(' + matrix.join(',') + ')';
			// At the plane centre, a unit of material behind the display
			// projects towards the local eye by this slope.
			node.style.setProperty('--plane-side-x', String(eye[0] / eye[2]));
			node.style.setProperty('--plane-side-y', String(-eye[1] / eye[2]));
			if (node.hasAttribute('data-spatial-eye')) {
				emitPortal(node, 'spatialplaneview', { eye, neutral });
			}
		}
	};
}
