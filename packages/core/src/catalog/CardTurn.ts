import { MathUtils, Quaternion, Vector3 } from 'three/webgpu';

const horizontal = new Vector3(1, 0, 0);
const vertical = new Vector3(0, 1, 0);

/** Manual orbit around the product's vertical axis and the screen's horizontal
 * axis. The card's passive motion remains a separate, bounded adjustment. */
export class CardTurn {
	yaw = 0;
	pitch = 0;
	private goalYaw = 0;
	private goalPitch = 0;
	private readonly q = new Quaternion();
	private readonly point = new Vector3();

	move(dx: number, dy: number, width: number, height: number, authored: Quaternion) {
		const elevation = Math.asin(
			MathUtils.clamp(this.point.copy(vertical).applyQuaternion(authored).z, -1, 1)
		);
		const gain = Math.PI / Math.max(140, Math.min(width * 0.8, height));
		this.goalYaw += dx * gain;
		this.goalPitch = MathUtils.clamp(
			this.goalPitch + dy * gain,
			-Math.PI / 2 - elevation,
			Math.PI / 2 - elevation
		);
	}

	step(delta: number, reduced: boolean) {
		const mix = reduced ? 1 : 1 - Math.exp(-delta * 32);
		const yaw = this.goalYaw - this.yaw,
			pitch = this.goalPitch - this.pitch;
		this.yaw = Math.abs(yaw) < 0.0002 ? this.goalYaw : this.yaw + mix * yaw;
		this.pitch = Math.abs(pitch) < 0.0002 ? this.goalPitch : this.pitch + mix * pitch;
		return this.pitch !== this.goalPitch || this.yaw !== this.goalYaw;
	}

	apply(view: Quaternion, authored: Quaternion) {
		view
			.multiply(this.q.setFromAxisAngle(horizontal, this.pitch))
			.multiply(authored)
			.multiply(this.q.setFromAxisAngle(vertical, this.yaw));
	}

	/** Cap the usual display scale only where a turn would overflow. The
	 * measured passive envelope plus maximum chord displacement is tight
	 * near rest. At larger angles use the tighter of the rotated box and
	 * the measured enclosing sphere. No mesh walks or layout reads on drag. */
	fit(
		rotation: Quaternion,
		corners: Vector3[],
		support: Vector3,
		radius: number,
		width: number,
		height: number,
		scale: number
	) {
		const chord =
			2 * radius * Math.sqrt(1 - (Math.cos(this.yaw / 2) * Math.cos(this.pitch / 2)) ** 2);
		let x = 0,
			y = 0,
			z = 0;
		for (const corner of corners) {
			this.point.copy(corner).applyQuaternion(rotation);
			x = Math.max(x, Math.abs(this.point.x));
			y = Math.max(y, Math.abs(this.point.y));
			z = Math.max(z, this.point.z);
		}
		x = Math.min(x, radius, support.x + chord);
		y = Math.min(y, radius, support.y + chord);
		z = Math.min(z, radius, support.z + chord);
		return Math.min(scale, 1 / (Math.max(x / (width * 0.49), y / (height * 0.49)) + z / 1000));
	}
}
