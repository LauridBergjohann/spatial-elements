import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';

type Frame = DetailSectionFrame;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
export const storyEase = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const easedPosition = (p: number) => Math.floor(p) + storyEase(p % 1);
const uneasedPosition = (p: number) => Math.floor(p) + (p % 1 < 0.5 ? Math.cbrt((p % 1) / 4) : 1 - Math.cbrt((1 - p % 1) / 4));
const easeSpeed = (p: number) => 12 * Math.min(p % 1, 1 - p % 1) ** 2;
type ModelFrame = NonNullable<Frame['modelFrame']>;

/** A finite, velocity-continuous leg. Every visual component shares its clock. */
function continuation(a: number, b: number, velocity: number, duration: number, t: number) {
	if (t >= 1) return b;
	const distance = b - a;
	// Do not introduce an overshoot when input reverses just before release.
	const tangent = distance ? distance * Math.max(0, Math.min(3, velocity * duration / distance)) : 0;
	return a + distance * t * t * (3 - 2 * t) + tangent * t * (1 - t) ** 2;
}
type Coast = { start: number; duration: number; from: number; to: number; speed: number;
	direction: number; documentY: number; frame?: ModelFrame; frameSpeed: ModelFrame; progress: number };

/** Exact critically damped integration: a changed goal preserves release velocity. */
function follow(position: number, velocity: number, target: number, delta: number, frequency = 4.5) {
	// This is an analytic solution, not an incremental physics integrator. A
	// slow frame must consume its full elapsed time instead of stretching motion.
	const dt = Math.max(0, Math.min(delta, 10));
	const offset = position - target;
	const impulse = velocity + frequency * offset;
	const decay = Math.exp(-frequency * dt);
	const next = target + (offset + impulse * dt) * decay;
	const speed = (velocity - frequency * impulse * dt) * decay;
	return Math.abs(next - target) < 0.0001 && Math.abs(speed) < 0.001
		? { position: target, velocity: 0 } : { position: next, velocity: speed };
}

/** Complete genuine gaps, but never acquire a section from its first visible edge. */
function completionTarget(frame: Frame, input: number, direction: number) {
	const fraction = input % 1;
	// Only assembly has a wipe/control state that must finish after release.
	// Feature/inspection/hero-only legs remain entirely scroll controlled.
	const neighbours = frame.anchors.slice(Math.floor(input), Math.floor(input) + 2);
	if (!frame.callouts?.some(section => section.assembly && neighbours.some(anchor => anchor.id === section.id))) return;
	const hero = input < 1;
	const threshold = hero ? 0.72 : 0.25;
	if (fraction === 0 || (direction > 0 ? fraction < threshold : fraction > 1 - threshold)) return;
	const destination = direction > 0 ? Math.ceil(input) : Math.floor(input);
	if (destination === 0) return destination;
	const anchor = frame.anchors[destination];
	if (anchor.top === undefined || anchor.bottom === undefined) return destination;
	const top = frame.readingTop ?? 0, bottom = frame.readingBottom ?? top + frame.readingHeight;
	const visible = Math.min(anchor.bottom - frame.scrollY, bottom) - Math.max(anchor.top - frame.scrollY, top);
	// Section padding/model placeholders are deliberately excluded from these bounds.
	if (visible >= Math.min(anchor.bottom - anchor.top, frame.readingHeight) * (hero ? 0.55 : 0.2)) return destination;
}

/** A held station occupies an interval. Enter it at the near edge, not its far end. */
function stationEntryY(frame: Frame, station: number, direction: number) {
	const anchor = frame.anchors[station], next = frame.anchors[station + 1];
	return direction < 0 && next
		? Math.min(next.scrollY, Math.max(anchor.scrollY, next.transitionStart ?? anchor.scrollY))
		: anchor.scrollY;
}

/** A coordinate in station space, with explicit holds for the hero and long lists. */
export function storyPosition(frame: Frame, y = frame.scrollY) {
	const anchors = frame.anchors;
	const next = anchors.findIndex(anchor => anchor.scrollY > y);
	if (next < 0) return Math.max(0, anchors.length - 1);
	if (next === 0) return 0;
	const a = anchors[next - 1], b = anchors[next];
	const start = Math.min(b.scrollY, Math.max(a.scrollY, b.transitionStart ?? a.scrollY));
	const progress = clamp((y - start) / Math.max(1, b.scrollY - start));
	// Subpixel/layout rounding must not send a stationary section to its neighbour
	// or leave a practically invisible wipe drawing two scenes forever.
	return next - 1 + (progress < 0.005 ? 0 : progress > 0.995 ? 1 : progress);
}
function storyScroll(frame: Frame, position: number) {
	const from = Math.floor(position), to = Math.min(frame.anchors.length - 1, from + 1);
	const a = frame.anchors[from], b = frame.anchors[to];
	if (from === to || position === from) return a.scrollY;
	const start = Math.min(b.scrollY, Math.max(a.scrollY, b.transitionStart ?? a.scrollY));
	return start + (b.scrollY - start) * (position - from);
}
export function mixStoryFrame(a: NonNullable<Frame['modelFrame']>, b: NonNullable<Frame['modelFrame']>, t: number) {
	return { left: a.left + (b.left - a.left) * t, top: a.top + (b.top - a.top) * t,
		width: a.width + (b.width - a.width) * t, height: a.height + (b.height - a.height) * t };
}

/** One interruptible clock for the entire detail presentation. It never writes scroll. */
export class DetailStoryMotion {
	private position?: number;
	private velocity = 0;
	private lastTime?: number;
	private lastInput = 0;
	private lastNative = 0;
	private lastIntent = 0;
	private lastMovement = 0;
	private direction = 0;
	private settleTarget?: number;
	// Content may finish before the document reaches its station. Keep the model
	// on that station's document track instead of prematurely centring it on screen.
	private staging?: { destination: number; direction: number; documentY: number };
	private stagingOffset = 0;
	private coast?: Coast;
	private frameSpeed: ModelFrame = { left: 0, top: 0, width: 0, height: 0 };
	private nativeToken = 0;
	private pivot?: { input: number; output: number };
	private manual = false;
	private manualFrame?: Frame['modelFrame'];
	private framePivot?: { position: number; frame: ModelFrame; owner?: string; documentY?: number };
	private nav?: { token: number; from: number; to: number; progress: number; velocity: number; frame?: Frame['modelFrame'];
		input: NonNullable<Frame['navigation']>; assembly?: Frame['assemblyPresentation']; native?: boolean };
	private output?: Frame;
	animating = false;
	get value() { return this.output; }
	private navigationFrame() {
		const frame = this.output?.modelFrame;
		return frame ? { ...frame, top: frame.top - this.stagingOffset } : undefined;
	}
	reset() { this.position = undefined; this.lastTime = undefined; this.output = undefined; this.nav = undefined; this.pivot = undefined;
		this.frameSpeed = { left: 0, top: 0, width: 0, height: 0 };
		this.settleTarget = undefined; this.staging = undefined; this.coast = undefined; this.stagingOffset = 0; this.manualFrame = undefined; this.framePivot = undefined; this.manual = this.animating = false; this.direction = this.velocity = 0; }
	takeManual() {
		if (this.manual || this.position === undefined) return;
		this.manual = true; this.manualFrame = this.output?.modelFrame;
		this.staging = undefined;
		this.coast = undefined;
		this.stagingOffset = 0;
		this.framePivot = undefined;
		this.settleTarget = this.nav ? (this.nav.progress < 0.5 ? Math.round(this.nav.from) : Math.round(this.nav.to)) : Math.round(this.position);
		this.nav = undefined;
	}
	advance(source: Frame, now: number, delta: number, reduced: boolean, contact = false): Frame {
		if (!source.anchors.length) return source;
		// The stage caps delta for incremental input controls. This exact spring
		// follows elapsed time while running, so a busy GPU cannot stretch its tail
		// into many seconds. Starting after idle still uses the small input delta.
		if (this.animating && this.lastTime !== undefined) delta = Math.min(10, Math.max(0, (now - this.lastTime) / 1000));
		this.lastTime = now;
		const input = storyPosition(source);
		const initial = this.position === undefined;
		if (initial) {
			this.position = input; this.lastInput = input; this.lastNative = source.nativeScrollY;
			this.lastIntent = source.scrollIntent; this.lastMovement = now;
		}
		const moved = source.scrollIntent !== this.lastIntent && source.nativeScrollY !== this.lastNative;
		const nativeDirection = Math.sign(source.nativeScrollY - this.lastNative);
		if (moved && nativeDirection !== this.direction && this.framePivot?.documentY !== undefined && this.output?.modelFrame) {
			// A second reversal must start at the current image, not at the first
			// interruption's origin (which can already be on the hero endpoint).
			this.framePivot = { position: this.position!, frame: this.output.modelFrame, documentY: this.output.documentScrollY };
		}
		if (this.coast && (source.navigation || reduced || contact || moved &&
			(nativeDirection !== this.coast.direction || (input - this.coast.to) * nativeDirection >= 0))) {
			// Interrupt from the displayed document-space frame, never from a stale
			// centred pose. Document translation itself must not acquire a spring.
			if (this.coast.progress < 1 || nativeDirection !== this.coast.direction) {
				if (this.output?.modelFrame) this.framePivot = { position: this.position!, frame: this.output.modelFrame,
					documentY: this.output.documentScrollY };
			}
			this.coast = undefined; this.stagingOffset = 0;
		}
		if (moved) {
			this.direction = Math.sign(source.nativeScrollY - this.lastNative);
			this.lastMovement = now;
			if (this.settleTarget !== undefined || this.manual) {
				// Resume at the image the user actually saw, not at the abandoned scroll fraction.
				this.pivot = { input: this.lastInput, output: this.position! };
				if (this.manualFrame) this.framePivot = { position: this.position!, frame: this.manualFrame, owner: this.output?.story?.ownerId };
				this.settleTarget = undefined; this.manual = false; this.manualFrame = undefined;
			}
		}
		this.lastIntent = source.scrollIntent; this.lastNative = source.nativeScrollY;
		if (contact && !this.manual && this.settleTarget !== undefined) {
			this.pivot = { input, output: this.position! };
			this.settleTarget = undefined;
		}
		let target = input;
		if (this.pivot) {
			const { input: at, output } = this.pivot;
			// Within a hero/list hold the document can reverse while station space
			// stays equal. Native direction must still release an anchor/manual pose.
			const forward = input === at ? this.direction >= 0 : input > at;
			const end = forward ? Math.max(Math.ceil(at), Math.ceil(output)) : Math.min(Math.floor(at), Math.floor(output));
			if ((forward && input >= end) || (!forward && input <= end)) this.pivot = undefined;
			else target = output + (end - output) * clamp((input - at) / (end - at));
		}
		const destination = !reduced && !this.manual && !contact && !source.navigation && this.direction
			? completionTarget(source, input, this.direction) : undefined;
		// Capture once while the scroll-follow movement is still running. Continue
		// in presentation space (after easing), so release cannot accelerate through
		// the middle of a second easing curve. No delayed vertical follow-up exists.
		const completion = now - this.lastMovement >= 40;
		if (destination !== undefined && completion && !this.coast && !this.nav && Math.abs(destination - this.position!) > 0.0001) {
			const from = easedPosition(this.position!);
			const speed = this.velocity * easeSpeed(this.position!);
			const duration = Math.max(1.4, Math.min(2.2, 2 * Math.abs(destination - from) / Math.max(0.35, Math.abs(speed))));
			this.coast = { start: now - delta * 1000, duration, from, to: destination, speed, direction: this.direction,
				documentY: source.scrollY, frame: this.output?.modelFrame, frameSpeed: { ...this.frameSpeed }, progress: 0 };
			this.settleTarget = destination;
			this.staging = undefined; this.stagingOffset = 0;
			this.framePivot = undefined;
		}
		if (this.manual && this.settleTarget !== undefined) target = this.settleTarget;
		// Finish the same direct leg after native smooth scrolling has ended. A real
		// interruption leaves from the currently displayed position instead.
		if (!source.navigation && this.nav && (this.nav.native
			? moved && (this.direction !== Math.sign(this.nav.to - this.nav.from) || (input - this.nav.to) * this.direction > 0.25)
			: moved || Math.abs(source.scrollY - this.nav.input.toY) > 1)) {
			this.pivot = { input: this.lastInput, output: this.position! };
			target = this.position!;
			this.nav = undefined;
		}
		// A fast native scroll can overtake a whole station while its image is still
		// catching up. Retarget from the visible camera just like an anchor link;
		// never replay obsolete intermediate poses/assembly modes in a queue.
		if (moved && !reduced && !contact && !this.manual && !source.navigation && !this.nav &&
			(destination !== undefined || Number.isInteger(input)) && Math.abs(input - this.position!) > 1.05) {
			const to = destination ?? (this.direction > 0 ? Math.floor(input) : Math.ceil(input));
			if (Math.abs(to - this.position!) > 1.05) {
				const direct = { token: --this.nativeToken, fromY: source.scrollY, toY: storyScroll(source, to), targetId: source.anchors[to].id };
				this.nav = { token: direct.token, from: this.position!, to, progress: 0,
					velocity: Math.max(0, this.velocity / (to - this.position!)), frame: this.navigationFrame(),
					input: direct, assembly: this.output?.assemblyPresentation, native: true };
				this.staging = { destination: to, direction: Math.sign(to - input), documentY: source.scrollY };
			}
		}
		let navigation = source.navigation ?? this.nav?.input;
		if (navigation) {
			if (this.nav?.token !== navigation.token) {
				const destination = source.anchors.findIndex(a => a.id === navigation!.targetId);
				this.nav = { token: navigation.token, from: this.position!, to: destination >= 0 ? destination : storyPosition(source, navigation.toY),
					progress: 0, velocity: 0, frame: this.navigationFrame(), input: navigation, assembly: this.output?.assemblyPresentation };
				this.staging = undefined;
			}
			const goal = clamp((source.scrollY - navigation.fromY) / (navigation.toY - navigation.fromY || 1));
			const destinationReached = this.nav.native || Math.abs(source.scrollY - navigation.toY) < 1;
			const next = follow(this.nav.progress, this.nav.velocity, destinationReached ? 1 : goal, delta);
			this.nav.progress = reduced ? (destinationReached ? 1 : goal) : clamp(next.position);
			this.nav.velocity = reduced ? 0 : next.velocity;
			target = this.nav.from + (this.nav.to - this.nav.from) * this.nav.progress;
			this.position = target; this.velocity = (this.nav.to - this.nav.from) * this.nav.velocity;
			navigation = { ...navigation, toY: storyScroll(source, this.nav.to), progress: this.nav.progress };
			this.pivot = undefined; this.settleTarget = undefined;
			this.framePivot = undefined;
		} else if (this.coast) {
			const c = this.coast;
			c.progress = clamp((now - c.start) / (c.duration * 1000));
			const q = continuation(c.from, c.to, c.speed, c.duration, c.progress);
			const previous = this.position!;
			this.position = uneasedPosition(q);
			this.velocity = c.progress === 1 ? 0 : (this.position - previous) / Math.max(0.001, delta);
			target = this.position;
			this.settleTarget = c.to;
		} else {
			this.nav = undefined;
			const next = follow(this.position!, this.velocity, target, delta, this.manual ? 8 : 4.5);
			this.position = initial || reduced ? target : next.position;
			this.velocity = initial || reduced ? 0 : next.velocity;
		}
		this.position = Math.max(0, Math.min(source.anchors.length - 1, this.position!));
		const from = this.nav ? Math.round(this.nav.from) : Math.floor(this.position);
		const to = this.nav ? Math.round(this.nav.to) : Math.min(source.anchors.length - 1, from + 1);
		const progress = this.nav ? this.nav.progress : storyEase(this.position - from);
		const owner = progress < 0.5 ? from : to;
		const anchor = source.anchors[owner];
		const visibility = anchor.top === undefined ? 1 : Math.min(clamp((anchor.bottom! - source.scrollY - (source.readingTop ?? 0)) / 100),
			clamp(((source.readingBottom ?? source.readingHeight) - anchor.top + source.scrollY) / 100));
		const opacity = ease(Math.abs(progress - 0.5) / 0.35) * visibility;
		const sections = source.callouts ?? [];
		const section = sections.find(s => s.id === anchor.id);
		const a = source.anchors[from], b = source.anchors[to];
		let modelFrame = a.modelFrame && b.modelFrame ? mixStoryFrame(a.modelFrame, b.modelFrame, progress) : source.modelFrame;
		if (this.nav?.frame) {
			const destination = source.anchors[Math.round(this.nav.to)]?.modelFrame;
			if (destination) modelFrame = mixStoryFrame(this.nav.frame, destination, this.nav.progress);
		}
		if (this.manual && this.manualFrame) modelFrame = this.manualFrame;
		if (this.framePivot) {
			const pivot = this.framePivot;
			const forward = this.direction >= 0;
			const candidates = source.anchors.map((anchor, index) => ({ anchor, index }));
			const destination = (forward ? candidates : candidates.reverse()).find(({ anchor, index }) =>
				anchor.id !== pivot.owner && (forward ? index > pivot.position + 0.001 : index < pivot.position - 0.001));
			if (destination?.anchor.modelFrame) {
				const amount = clamp((this.position - pivot.position) / (destination.index - pivot.position));
				const origin = pivot.documentY === undefined ? pivot.frame : { ...pivot.frame, top: pivot.frame.top + pivot.documentY - source.scrollY };
				modelFrame = mixStoryFrame(origin, destination.anchor.modelFrame, storyEase(amount));
				if (amount === 1) this.framePivot = undefined;
			} else if (pivot.documentY === undefined) modelFrame = pivot.frame;
			else this.framePivot = undefined;
		}
		this.stagingOffset = 0;
		if (this.coast?.frame) {
			const c = this.coast, end = source.anchors[c.to];
			if (end.modelFrame) {
				const start = c.frame!;
				modelFrame = { ...start };
				for (const key of ['left', 'top', 'width', 'height'] as const) {
					const a = start[key] + (key === 'top' ? c.documentY : 0);
					const b = end.modelFrame[key] + (key === 'top' ? stationEntryY(source, c.to, c.direction) : 0);
					modelFrame[key] = continuation(a, b, c.frameSpeed[key], c.duration, c.progress);
				}
				modelFrame.top -= source.scrollY;
			}
		}
		if (this.staging && modelFrame && !this.manual && !this.framePivot) {
			const { destination, direction, documentY } = this.staging;
			const entryY = stationEntryY(source, destination, direction);
			const remaining = entryY - source.scrollY;
			if (direction * remaining <= 0 || (moved && direction !== this.direction)) this.staging = undefined;
			else {
				const amount = this.nav?.progress ?? 1;
				this.stagingOffset = (entryY - documentY) * amount + documentY - source.scrollY;
				modelFrame = { ...modelFrame, top: modelFrame.top + this.stagingOffset };
			}
		}
		const startAssembly = sections.find(s => s.id === a.id)?.assembly;
		const endAssembly = sections.find(s => s.id === b.id)?.assembly;
		let assemblyPresentation = startAssembly
			? { id: a.id, selectedStep: startAssembly.selectedStep, progress: from === to ? 1 : 1 - progress, side: 'exit' as const }
			: endAssembly ? { id: b.id, selectedStep: endAssembly.selectedStep, progress, side: 'enter' as const } : undefined;
		if (this.nav) {
			const start = this.nav.assembly;
			if (endAssembly) assemblyPresentation = { id: b.id, selectedStep: endAssembly.selectedStep,
				progress: (start?.id === b.id ? start.progress : 0) * (1 - progress) + progress, side: 'enter' };
			else if (start && start.progress > 0) assemblyPresentation = { ...start, progress: start.progress * (1 - progress), side: 'exit' };
			else assemblyPresentation = undefined;
		}
		const active = Boolean(section) && visibility > 0;
		if (modelFrame && this.output?.modelFrame && delta > 0) {
			for (const key of ['left', 'top', 'width', 'height'] as const)
				this.frameSpeed[key] = (modelFrame[key] - this.output.modelFrame[key] + (key === 'top' && this.coast ? source.scrollY - (this.output.documentScrollY ?? source.scrollY) : 0)) / delta;
		}
		this.output = { ...source, documentScrollY: source.scrollY, scrollY: storyScroll(source, this.position), navigation, modelFrame,
			activeId: active ? anchor.id : source.activeId,
			assembly: active && section?.assembly ? { id: anchor.id, ...section.assembly } : undefined,
			inspection: active && section?.inspection && (!assemblyPresentation || assemblyPresentation.progress < 0.001) ? section.inspection : undefined,
			assemblyPresentation,
			story: { position: this.position, from, to, progress, ownerId: active ? anchor.id : undefined, opacity: active ? opacity : 0, settling: this.settleTarget !== undefined } };
		this.lastInput = input;
		this.animating = Math.abs(this.position - target) > 0.00001 || Math.abs(this.velocity) > 0.001 || Boolean(this.nav && this.nav.progress < 1) ||
			Boolean(this.coast && this.coast.progress < 1) ||
			(destination !== undefined && !completion);
		if (this.nav?.progress === 1 && !source.navigation) {
			this.pivot = { input, output: this.position };
			this.nav = undefined;
		}
		return this.output;
	}
}
