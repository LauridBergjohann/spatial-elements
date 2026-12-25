import type { WebGPURenderer } from 'three/webgpu';
import type { SpatialElementAssetManager } from '../catalog/assets/SpatialElementAssetManager.js';

export interface StageDiagnostics {
	frameMs?: number;
	cpuMs: number;
	gpuMs?: number;
	drawCalls: number;
	triangles: number;
	residentBytes: number;
	cached: number;
	pending: number;
	lastLoadMs?: number;
	firstFrameMs: number;
	reason: 'journey' | 'hero' | 'page' | 'detail' | 'scroll';
	levels: readonly string[];
	shadows: number;
}

/** Observe existing submissions only. No polling, GPU readback waits or idle frames. */
export class FrameMeter {
	private readonly created = performance.now();
	private first?: number;
	private previous?: number;
	private lastReport = -Infinity;
	private gpu?: number;
	private resolving = false;
	private readonly timestamps: boolean;
	constructor(private renderer: WebGPURenderer, private assets: SpatialElementAssetManager,
		private notify: (sample: StageDiagnostics) => void) {
		this.timestamps = renderer.hasFeature('timestamp-query');
		if (this.timestamps) this.toggle(true);
	}
	private toggle(enabled: boolean) {
		// Three's public renderer declarations omit the backend option at runtime.
		(this.renderer.backend as { trackTimestamp?: boolean }).trackTimestamp = enabled;
	}
	dispose() { if (this.timestamps) this.toggle(false); }

	begin(reason: StageDiagnostics['reason'], hero?: { levels: readonly string[]; shadows: number }) {
		const counters = this.renderer.info.render;
		const calls = counters.drawCalls, triangles = counters.triangles;
		const start = performance.now();
		return () => {
			const elapsed = performance.now() - start;
			const draws = counters.drawCalls - calls;
			if (draws <= 0) return;
			const gap = start - (this.previous ?? -Infinity);
			this.previous = start;
			this.first ??= start - this.created + elapsed;
			if (this.timestamps && !this.resolving) {
				this.resolving = true;
				void this.renderer.resolveTimestampsAsync().then(value => {
					this.gpu = value;
				}).catch(() => { this.gpu = undefined; }).finally(() => { this.resolving = false; });
			}
			if (start - this.lastReport < 200) return;
			this.lastReport = start;
			const cache = this.assets.getStats();
			const load = cache.loadTimings.at(-1);
			this.notify({
				frameMs: gap > 0 && gap < 500 ? gap : undefined, cpuMs: elapsed,
				gpuMs: this.gpu, drawCalls: draws, triangles: counters.triangles - triangles,
				residentBytes: cache.estimatedResidentBytes, cached: cache.cachedResources, pending: cache.pendingLoads,
				lastLoadMs: load && load.fetchMs + load.decodeMs + load.gateWaitMs,
				firstFrameMs: this.first, reason, levels: hero?.levels ?? [], shadows: hero?.shadows ?? 0
			});
		};
	}
}
