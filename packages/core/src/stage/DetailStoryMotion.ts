import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';

type Frame = DetailSectionFrame;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
export const storyEase = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/** Exact critically damped integration: a changed goal preserves release velocity. */
function follow(position: number, velocity: number, target: number, delta: number, frequency = 4.5) {
	const dt = Math.max(0, Math.min(delta, 0.05));
	const offset = position - target;
	const impulse = velocity + frequency * offset;
	const decay = Math.exp(-frequency * dt);
	const next = target + (offset + impulse * dt) * decay;
	const speed = (velocity - frequency * impulse * dt) * decay;
	return Math.abs(next - target) < 0.0001 && Math.abs(speed) < 0.001
		? { position: target, velocity: 0 } : { position: next, velocity: speed };
}

/** Only finish the last part of a leg once its actual reading content is in focus. */
function completionTarget(frame: Frame, input: number, direction: number) {
	const fraction = input % 1;
	if (fraction === 0 || (direction > 0 ? fraction < 0.72 : fraction > 0.28)) return;
	const destination = direction > 0 ? Math.ceil(input) : Math.floor(input);
	if (destination === 0) return destination;
	const anchor = frame.anchors[destination];
	if (anchor.top === undefined || anchor.bottom === undefined) return destination;
	const top = frame.readingTop ?? 0, bottom = frame.readingBottom ?? top + frame.readingHeight;
	const visible = Math.min(anchor.bottom - frame.scrollY, bottom) - Math.max(anchor.top - frame.scrollY, top);
	// Section padding/model placeholders are deliberately excluded from these bounds.
	if (visible >= Math.min(anchor.bottom - anchor.top, frame.readingHeight) * 0.55) return destination;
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
	private lastInput = 0;
	private lastNative = 0;
	private lastIntent = 0;
	private lastMovement = 0;
	private direction = 0;
	private settleTarget?: number;
	private pivot?: { input: number; output: number };
	private manual = false;
	private manualFrame?: Frame['modelFrame'];
	private framePivot?: { position: number; frame: NonNullable<Frame['modelFrame']>; owner?: string };
	private nav?: { token: number; from: number; to: number; progress: number; velocity: number; frame?: Frame['modelFrame'];
		input: NonNullable<Frame['navigation']>; assembly?: Frame['assemblyPresentation'] };
	private output?: Frame;
	animating = false;
	get value() { return this.output; }
	reset() { this.position = undefined; this.output = undefined; this.nav = undefined; this.pivot = undefined;
		this.settleTarget = undefined; this.manualFrame = undefined; this.framePivot = undefined; this.manual = this.animating = false; this.direction = this.velocity = 0; }
	takeManual() {
		if (this.manual || this.position === undefined) return;
		this.manual = true; this.manualFrame = this.output?.modelFrame;
		this.framePivot = undefined;
		this.settleTarget = this.nav ? (this.nav.progress < 0.5 ? Math.round(this.nav.from) : Math.round(this.nav.to)) : Math.round(this.position);
		this.nav = undefined;
	}
	advance(source: Frame, now: number, delta: number, reduced: boolean, contact = false): Frame {
		if (!source.anchors.length) return source;
		const input = storyPosition(source);
		const initial = this.position === undefined;
		if (initial) {
			this.position = input; this.lastInput = input; this.lastNative = source.nativeScrollY;
			this.lastIntent = source.scrollIntent; this.lastMovement = now;
		}
		const moved = source.scrollIntent !== this.lastIntent && source.nativeScrollY !== this.lastNative;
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
			const forward = input >= at;
			const end = forward ? Math.max(Math.ceil(at), Math.ceil(output)) : Math.min(Math.floor(at), Math.floor(output));
			if ((forward && input >= end) || (!forward && input <= end)) this.pivot = undefined;
			else target = output + (end - output) * clamp((input - at) / (end - at));
		}
		const destination = !reduced && !this.manual && !contact && !source.navigation && this.direction
			? completionTarget(source, input, this.direction) : undefined;
		// Feed completion into the same moving spring. There is no wait-for-rest,
		// no second tween and no velocity reset between scrolling and its tail.
		const completion = ease((now - this.lastMovement - 40) / 260);
		if (destination !== undefined && completion > 0) this.settleTarget = destination;
		if (this.manual && this.settleTarget !== undefined) target = this.settleTarget;
		else if (this.settleTarget !== undefined) target += (this.settleTarget - target) * completion;
		// Finish the same direct leg after native smooth scrolling has ended. A real
		// interruption leaves from the currently displayed position instead.
		if (!source.navigation && this.nav && (moved || Math.abs(source.scrollY - this.nav.input.toY) > 1)) {
			this.pivot = { input: this.lastInput, output: this.position! };
			target = this.position!;
			this.nav = undefined;
		}
		let navigation = source.navigation ?? this.nav?.input;
		if (navigation) {
			if (this.nav?.token !== navigation.token) {
				const destination = source.anchors.findIndex(a => a.id === navigation!.targetId);
				this.nav = { token: navigation.token, from: this.position!, to: destination >= 0 ? destination : storyPosition(source, navigation.toY),
					progress: 0, velocity: 0, frame: this.output?.modelFrame, input: navigation, assembly: this.output?.assemblyPresentation };
			}
			const goal = clamp((source.scrollY - navigation.fromY) / (navigation.toY - navigation.fromY || 1));
			const destinationReached = Math.abs(source.scrollY - navigation.toY) < 1;
			const next = follow(this.nav.progress, this.nav.velocity, destinationReached ? 1 : goal, delta);
			this.nav.progress = reduced ? (destinationReached ? 1 : goal) : clamp(next.position);
			this.nav.velocity = reduced ? 0 : next.velocity;
			target = this.nav.from + (this.nav.to - this.nav.from) * this.nav.progress;
			this.position = target; this.velocity = (this.nav.to - this.nav.from) * this.nav.velocity;
			navigation = { ...navigation, toY: storyScroll(source, this.nav.to), progress: this.nav.progress };
			this.pivot = undefined; this.settleTarget = undefined;
			this.framePivot = undefined;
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
				modelFrame = mixStoryFrame(pivot.frame, destination.anchor.modelFrame, storyEase(amount));
				if (amount === 1) this.framePivot = undefined;
			} else modelFrame = pivot.frame;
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
		this.output = { ...source, documentScrollY: source.scrollY, scrollY: storyScroll(source, this.position), navigation, modelFrame,
			activeId: active ? anchor.id : source.activeId,
			assembly: active && section?.assembly ? { id: anchor.id, ...section.assembly } : undefined,
			inspection: active && section?.inspection && (!assemblyPresentation || assemblyPresentation.progress < 0.001) ? section.inspection : undefined,
			assemblyPresentation,
			story: { position: this.position, from, to, progress, ownerId: active ? anchor.id : undefined, opacity: active ? opacity : 0, settling: this.settleTarget !== undefined } };
		this.lastInput = input;
		this.animating = Math.abs(this.position - target) > 0.00001 || Math.abs(this.velocity) > 0.001 || Boolean(this.nav && this.nav.progress < 1) ||
			(destination !== undefined && completion < 1);
		if (this.nav?.progress === 1 && !source.navigation) {
			this.pivot = { input, output: this.position };
			this.nav = undefined;
		}
		return this.output;
	}
}
