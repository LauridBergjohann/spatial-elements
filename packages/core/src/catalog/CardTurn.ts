import { Quaternion, Vector3 } from 'three/webgpu';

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

	move(dx: number, dy: number, width: number, height: number) {
		const gain = Math.PI / Math.max(140, Math.min(width * 0.8, height));
		this.goalYaw += dx * gain;
		this.goalPitch += dy * gain;
		return gain;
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
}
