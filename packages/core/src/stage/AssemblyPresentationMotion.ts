import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';
import { dampAndSnap } from './damping.js';

type Presentation = NonNullable<DetailSectionFrame['assemblyPresentation']>;

/** A short, interruptible visual follow of scroll progress on the existing stage
 * clock. Retain the outgoing step until its wipe has actually reached overview. */
export class AssemblyPresentationMotion {
	private current?: Presentation;
	private initialized = false;
	private previousY = 0;
	animating = false;
	get value() { return this.current; }
	reset() { this.current = undefined; this.initialized = false; this.animating = false; this.previousY = 0; }
	update(target: Presentation | undefined, scrollY: number, delta: number, reducedMotion: boolean) {
		if (!this.initialized || reducedMotion) {
			this.current = target && { ...target };
			this.initialized = true;
			this.animating = false;
		} else {
			if (!this.current && target) this.current = { ...target, progress: 0 };
			if (this.current) {
				const same = target?.id === this.current.id;
				const goal = same ? target!.progress : 0;
				this.current = {
					...(same ? target! : this.current),
					side: same ? target!.side : scrollY === this.previousY ? this.current.side : scrollY > this.previousY ? 'exit' : 'enter',
					progress: dampAndSnap(this.current.progress, goal, 14, Math.max(0, Math.min(delta, 0.05)), 0.001)
				};
				this.animating = this.current.progress !== goal || Boolean(target && !same);
				if (!same && this.current.progress === 0) this.current = undefined;
			} else this.animating = false;
		}
		this.previousY = scrollY;
		return this.current;
	}
}
