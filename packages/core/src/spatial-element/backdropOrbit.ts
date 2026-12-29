/** Viewport pixels. The optical axis goes through target, not the viewport centre. */
export interface BackdropCamera {
	target: readonly [number, number];
	distance: number;
	/** Half ranges in degrees. */
	orbit: readonly [number, number];
}

type Point = [number, number, number];
const rad = Math.PI / 180;
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Columns of Ry * Rx * Rz. Right-handed world, Y up, Z towards the viewer.
function basis(yaw: number, pitch: number, roll: number) {
	const a = Math.cos(yaw),
		b = Math.sin(yaw);
	const c = Math.cos(pitch),
		d = Math.sin(pitch);
	const e = Math.cos(roll),
		f = Math.sin(roll);
	const right: Point = [a * e + b * d * f, c * f, -b * e + a * d * f];
	const up: Point = [-a * f + b * d * e, c * e, b * f + a * d * e];
	const normal: Point = [b * c, -d, a * c];
	return { right, up, normal };
}

export function backdropView(camera: BackdropCamera, x: number, y: number) {
	const {
		orbit: [yaw, pitch],
		distance
	} = camera;
	const axes = basis(-x * yaw * rad, -y * pitch * rad, 0);
	const eye: Point = [
		axes.normal[0] * distance,
		axes.normal[1] * distance,
		axes.normal[2] * distance
	];
	return { ...axes, eye };
}

/** Lift a CSS centre into the world once, preserving the authored size at rest.
 * Depth is a fraction of the eye-to-target distance. Local units for children
 * (e.g. a 3D renderer) are panel widths, with the origin at its centre. */
export function backdropPlane(
	camera: BackdropCamera,
	x: number,
	y: number,
	width: number,
	depth: number,
	yaw: number,
	pitch: number,
	roll: number
) {
	const { target, distance } = camera;
	const dx = x - target[0],
		dy = y - target[1],
		scale = 1 - depth;
	const origin: Point = [dx * scale, -dy * scale, depth * distance];
	const axes = basis(yaw * rad, pitch * rad, roll * rad);
	function localEye(eye: Point): Point {
		const ray: Point = [eye[0] - origin[0], eye[1] - origin[1], eye[2] - origin[2]];
		const unit = scale * width;
		return [dot(axes.right, ray) / unit, dot(axes.up, ray) / unit, dot(axes.normal, ray) / unit];
	}
	const neutral = localEye([0, 0, distance]);
	return (view: ReturnType<typeof backdropView>) => {
		// Project in homogeneous coordinates. Undo the CSS layout offset
		// before division by w. Only the two panel axes and origin are needed.
		function column(point: Point, factor: number, offset = 0) {
			const w = offset - (dot(view.normal, point) * factor) / distance;
			return [
				dot(view.right, point) * factor - dx * w,
				-dot(view.up, point) * factor - dy * w,
				0,
				w
			];
		}
		const matrix = [
			...column(axes.right, scale),
			...column(axes.up, -scale),
			0,
			0,
			1,
			0,
			...column(origin, 1, 1)
		];
		return { matrix, eye: localEye(view.eye), neutral };
	};
}
