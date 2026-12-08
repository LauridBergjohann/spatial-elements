import { Vector2, Vector3 } from 'three';

/** Release velocity for direct touch navigation; advanced by the existing stage clock. */
export class TouchModelInertia {
	readonly rotation = new Vector2();
	readonly pan = new Vector3();
	private readonly angularVelocity = new Vector2();
	private readonly panVelocity = new Vector3();
	private lastTime = 0;
	private sampled = false;
	private scale = 1;
	active = false;
	begin(now: number) { this.stop(); this.lastTime = now; }
	stop() {
		this.active = this.sampled = false;
		this.angularVelocity.set(0, 0); this.panVelocity.set(0, 0, 0);
	}
	sample(theta: number, phi: number, pan: Vector3, scale: number, now: number) {
		const elapsed = now - this.lastTime;
		this.lastTime = now;
		if (elapsed <= 0) return;
		if (elapsed > 100) this.sampled = false;
		const dt = Math.max(8, Math.min(50, elapsed)) / 1000;
		const weight = this.sampled ? 0.65 : 1;
		this.angularVelocity.multiplyScalar(1 - weight);
		this.angularVelocity.x += theta / dt * weight;
		this.angularVelocity.y += phi / dt * weight;
		this.angularVelocity.clampLength(0, 8);
		this.scale = Math.max(scale, 0.001);
		this.panVelocity.multiplyScalar(1 - weight).addScaledVector(pan, weight / dt).clampLength(0, this.scale * 5);
		this.sampled = true;
	}
	release(now: number) {
		this.active = this.sampled && now - this.lastTime < 80;
		if (!this.active) this.stop();
		return this.active;
	}
	advance(delta: number) {
		if (!this.active) return false;
		const decay = Math.exp(-7.5 * Math.min(delta, 0.05));
		const travel = (1 - decay) / 7.5;
		this.rotation.copy(this.angularVelocity).multiplyScalar(travel);
		this.pan.copy(this.panVelocity).multiplyScalar(travel);
		this.angularVelocity.multiplyScalar(decay); this.panVelocity.multiplyScalar(decay);
		if (this.angularVelocity.length() < 0.01 && this.panVelocity.length() < this.scale * 0.001) this.stop();
		return true;
	}
}
