import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';
import { inverseStoryEase, storyEase } from './detailStoryCurve.js';
export { storyEase } from './detailStoryCurve.js';

type Frame = DetailSectionFrame;
type Assembly = NonNullable<Frame['assemblyPresentation']>;
type ModelFrame = NonNullable<Frame['modelFrame']>;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

/** A coordinate in station space, with explicit holds for the hero and long lists. */
export function storyPosition(frame: Frame, y = frame.scrollY) {
	const anchors = frame.anchors;
	const next = anchors.findIndex(anchor => anchor.scrollY > y);
	if (next < 0) return Math.max(0, anchors.length - 1);
	if (next === 0) return 0;
	const a = anchors[next - 1], b = anchors[next];
	const start = Math.min(b.scrollY, Math.max(a.scrollY, b.transitionStart ?? a.scrollY));
	const progress = clamp((y - start) / Math.max(1, b.scrollY - start));
	return next - 1 + (progress < 0.005 ? 0 : progress > 0.995 ? 1 : progress);
}
function storyScroll(frame: Frame, position: number) {
	const from = Math.floor(position), to = Math.min(frame.anchors.length - 1, from + 1);
	const a = frame.anchors[from], b = frame.anchors[to];
	if (from === to || position === from) return a.scrollY;
	const start = Math.min(b.scrollY, Math.max(a.scrollY, b.transitionStart ?? a.scrollY));
	return start + (b.scrollY - start) * (position - from);
}
export function mixStoryFrame(a: ModelFrame, b: ModelFrame, t: number) {
	return { left: a.left + (b.left - a.left) * t, top: a.top + (b.top - a.top) * t,
		width: a.width + (b.width - a.width) * t, height: a.height + (b.height - a.height) * t };
}

/** Wipe and controls share a 10–90% fade; full content holds around the station. */
function assemblyAt(frame: Frame, position: number): Assembly | undefined {
	const from = Math.floor(position), to = Math.min(frame.anchors.length - 1, from + 1);
	const a = frame.anchors[from], b = frame.anchors[to], fraction = position - from;
	const start = frame.callouts?.find(section => section.id === a.id)?.assembly;
	const end = frame.callouts?.find(section => section.id === b.id)?.assembly;
	// Adjacent builds meet at the complete product, where changing the selected
	// step is invisible. Their ordinary wide windows would otherwise overlap.
	if (start && end && from !== to) return fraction < 0.5
		? { id: a.id, selectedStep: start.selectedStep, side: 'exit', progress: 1 - storyEase((fraction - 0.2) / 0.3) }
		: { id: b.id, selectedStep: end.selectedStep, side: 'enter', progress: storyEase((fraction - 0.5) / 0.3) };
	if (start && (!end || fraction < 0.5 || from === to)) return {
		id: a.id, selectedStep: start.selectedStep, side: 'exit',
		progress: from === to ? 1 : 1 - storyEase((fraction - 0.1) / 0.8)
	};
	if (end) return { id: b.id, selectedStep: end.selectedStep, side: 'enter',
		progress: storyEase((fraction - 0.1) / 0.8) };
}

/** Limit only content travel, in eased phase space. Slow gestures remain exact;
 * a wheel tick cannot replace an entire wipe in a single frame. There is no
 * input debounce, pose lag or queue of obsolete sections. */
class AssemblyPresentationMotion {
	private value?: Assembly;
	private initialized = false;
	animating = false;
	reset() { this.value = undefined; this.initialized = false; this.animating = false; }
	sample(target: Assembly | undefined, delta: number, reduced: boolean) {
		const wasAnimating = this.animating;
		this.animating = false;
		if (!this.initialized || reduced) {
			this.initialized = true; this.value = target; return target;
		}
		const previous = this.value;
		// Different builds meet at the complete product, never at two partial steps.
		const outgoing = previous && previous.id !== target?.id && previous.progress > 0;
		const goal = outgoing ? { ...previous, progress: 0 } : target;
		if (!goal) { this.value = undefined; return; }
		const phase = inverseStoryEase(previous?.id === goal.id ? previous.progress : 0);
		const destination = inverseStoryEase(goal.progress);
		// The stage sleeps at rest. Its first delta can include seconds before this
		// input existed; only ongoing fades may consume the entire elapsed frame.
		const travel = Math.max(0, wasAnimating ? delta : Math.min(delta, 1 / 60)) / 0.4;
		const next = phase + Math.max(-travel, Math.min(travel, destination - phase));
		const progress = Math.abs(next - destination) < 1e-10 ? goal.progress : storyEase(next);
		this.animating = progress !== goal.progress || Boolean(outgoing && target);
		this.value = { ...goal, progress };
		if (outgoing && progress === 0 && target) this.value = { ...target, progress: 0 };
		if (outgoing && progress === 0 && !target) this.value = undefined;
		return this.value;
	}
}

/** Completes only the wipe/control alpha. It cannot change a camera or a frame. */
class AssemblyContentMotion {
	private state?: { raw: number; presentation: Assembly };
	private pivot?: { raw: number; value: number; direction: number };
	private leg?: { start: number; duration: number; from: number; to: number; speed: number };
	private velocity = 0;
	animating = false;
	get settling() { return Boolean(this.leg); }
	reset() { this.state = undefined; this.pivot = undefined; this.leg = undefined; this.velocity = 0; this.animating = false; }
	sample(raw: Assembly | undefined, now: number, delta: number, direction: number, settled: boolean, reduced: boolean) {
		this.animating = false;
		if (!raw) { this.reset(); return; }
		if (raw.id !== this.state?.presentation.id) {
			this.reset(); this.state = { raw: raw.progress, presentation: { ...raw } };
		}
		const state = this.state!, before = state.presentation.progress;
		const change = raw.progress - state.raw;
		let value = before;
		if (Math.abs(change) > 1e-10) {
			const travel = Math.sign(change);
			if (this.leg || this.pivot && this.pivot.direction !== travel)
				this.pivot = { raw: state.raw, value: before, direction: travel };
			this.leg = undefined;
			if (this.pivot) {
				const end = travel > 0 ? 1 : 0;
				const span = end - this.pivot.raw;
				const amount = span ? clamp((raw.progress - this.pivot.raw) / span) : 1;
				value = this.pivot.value + (end - this.pivot.value) * amount;
				if (amount === 1) this.pivot = undefined;
			} else value = raw.progress;
			this.velocity = (value - before) / Math.max(0.001, delta);
		}
		// Once a fade has started, a pause resolves its logical state. A hero or
		// neighbouring section outside this window never acquires Assembly early.
		const partial = raw.progress > 0 && raw.progress < 1 && value > 0 && value < 1;
		if (settled && partial && !this.leg) {
			// Restored pages have no travel direction yet; choose their nearest
			// content endpoint. Once input exists its direction always takes priority.
			const target = direction ? direction * (raw.side === 'enter' ? 1 : -1) > 0 ? 1 : 0 : value >= 0.5 ? 1 : 0;
			if (reduced) value = target;
			else this.leg = { start: now - delta * 1000, duration: 0.55 + 0.3 * Math.abs(target - value),
				from: value, to: target, speed: this.velocity };
			this.pivot = { raw: raw.progress, value: target, direction: Math.sign(target - value) };
		}
		if (this.leg) {
			const leg = this.leg;
			const t = clamp((now - leg.start) / (leg.duration * 1000));
			const distance = leg.to - leg.from;
			const tangent = distance * Math.max(0, Math.min(3, leg.speed * leg.duration / distance));
			value = t === 1 ? leg.to : leg.from + distance * t * t * (3 - 2 * t) + tangent * t * (1 - t) ** 2;
			this.animating = t < 1;
			if (!this.animating) this.leg = undefined;
		}
		if (!settled && partial) this.animating = true;
		state.raw = raw.progress;
		state.presentation = { ...raw, progress: clamp(value) };
		return state.presentation;
	}
}

/** Geometry samples only document travel; Assembly content is independently finishable. */
export class DetailStoryMotion {
	private position?: number;
	private lastTime?: number;
	private lastNative = 0;
	private lastIntent = 0;
	private lastDocument = 0;
	private lastMovement = 0;
	private direction = 0;
	private nativeToken = 0;
	private manual = false;
	private manualFrame?: { position: number; frame: ModelFrame; owner?: string; documentY: number };
	private readonly content = new AssemblyContentMotion();
	private readonly presentation = new AssemblyPresentationMotion();
	private nav?: { token: number; from: number; fromIndex: number; to: number; progress: number; frame?: Frame['modelFrame'];
		input: NonNullable<Frame['navigation']>; assembly?: Frame['assemblyPresentation']; native?: boolean; opacity: number };
	private output?: Frame;
	animating = false;
	get value() { return this.output; }
	reset() {
		this.position = this.lastTime = undefined; this.output = undefined; this.nav = undefined;
		this.manualFrame = undefined; this.manual = this.animating = false; this.direction = 0; this.content.reset(); this.presentation.reset();
	}
	takeManual() {
		if (this.manual || this.position === undefined) return;
		this.manual = true;
		this.manualFrame = this.output?.modelFrame && { position: this.position, frame: this.output.modelFrame,
			owner: this.output.story?.ownerId, documentY: this.output.documentScrollY ?? this.output.scrollY };
		this.nav = undefined;
	}
	private navigationSourceIndex(source: Frame) {
		const previous = this.output?.story;
		const visible = source.anchors.findIndex(anchor => anchor.id === previous?.ownerId);
		return visible >= 0 ? visible : previous
			? previous.progress < 0.5 ? previous.from : previous.to : Math.round(this.position!);
	}
	advance(source: Frame, now: number, delta: number, reduced: boolean, contact = false): Frame {
		if (!source.anchors.length) return source;
		if (this.lastTime !== undefined) delta = Math.min(10, Math.max(0, (now - this.lastTime) / 1000));
		this.lastTime = now;
		const input = storyPosition(source);
		if (this.position === undefined) {
			this.position = input; this.lastNative = source.nativeScrollY; this.lastIntent = source.scrollIntent;
			this.lastDocument = source.scrollY; this.lastMovement = now;
		}
		if (Math.abs(source.scrollY - this.lastDocument) > 0.001) this.lastMovement = now;
		this.lastDocument = source.scrollY;
		const moved = source.scrollIntent !== this.lastIntent && source.nativeScrollY !== this.lastNative;
		if (moved) { this.direction = Math.sign(source.nativeScrollY - this.lastNative); this.manual = false; }
		this.lastNative = source.nativeScrollY; this.lastIntent = source.scrollIntent;
		let retargetNative = false;
		if (!source.navigation && this.nav && (this.nav.native
			? moved && Math.abs(source.nativeScrollY - this.nav.input.toY) > 0.5
			: moved || Math.abs(source.scrollY - this.nav.input.toY) > 1)) {
			retargetNative = Boolean(this.nav.native);
			this.nav = undefined;
		}
		const nativePosition = storyPosition(source, source.nativeScrollY);
		if (moved && !reduced && !contact && !this.manual && !source.navigation && !this.nav &&
			(retargetNative || Math.abs(nativePosition - this.position) > 1.05)) {
			const direct = { token: --this.nativeToken, fromY: this.output?.documentScrollY ?? source.scrollY, toY: source.nativeScrollY };
			this.nav = { token: direct.token, from: this.position, fromIndex: this.navigationSourceIndex(source), to: nativePosition, progress: 0,
				frame: this.output?.modelFrame, input: direct, assembly: this.output?.assemblyPresentation, native: true, opacity: this.output?.story?.opacity ?? 1 };
			this.content.reset();
		}
		let navigation = source.navigation ?? this.nav?.input;
		if (navigation) {
			if (this.nav?.token !== navigation.token) {
				const destination = source.anchors.findIndex(a => a.id === navigation!.targetId);
				this.nav = { token: navigation.token, from: this.position, fromIndex: this.navigationSourceIndex(source),
					to: destination >= 0 ? destination : storyPosition(source, navigation.toY), progress: 0,
					frame: this.output?.modelFrame, input: navigation, assembly: this.output?.assemblyPresentation, opacity: this.output?.story?.opacity ?? 1 };
				this.content.reset();
			}
			const destinationReached = Math.abs(source.scrollY - navigation.toY) < 1;
			this.nav.progress = destinationReached ? 1 : clamp((source.scrollY - navigation.fromY) / (navigation.toY - navigation.fromY || 1));
			this.position = this.nav.from + (this.nav.to - this.nav.from) * this.nav.progress;
			navigation = { ...navigation, toY: storyScroll(source, this.nav.to), progress: this.nav.progress };
			this.manual = false; this.manualFrame = undefined;
		} else this.position = input;
		const from = this.nav ? this.nav.fromIndex : Math.floor(this.position);
		const to = this.nav ? Math.round(this.nav.to) : Math.min(source.anchors.length - 1, from + 1);
		const progress = this.nav ? this.nav.progress : storyEase(this.position - from);
		const owner = progress < 0.5 ? from : to;
		const anchor = source.anchors[owner];
		const visible = (candidate: Frame['anchors'][number] | undefined) => !candidate ? 0 : candidate.top === undefined ? 1
			: Math.min(clamp((candidate.bottom! - source.scrollY - (source.readingTop ?? 0)) / 100),
				clamp(((source.readingBottom ?? source.readingHeight) - candidate.top + source.scrollY) / 100));
		const visibility = visible(anchor);
		const endpointOpacity = this.nav ? progress < 0.5 ? this.nav.opacity
			: ease(Math.abs(storyEase(this.nav.to % 1) - 0.5) / 0.35) : 1;
		const opacity = ease(Math.abs(progress - 0.5) / 0.35) * endpointOpacity * visibility;
		const sections = source.callouts ?? [];
		const section = sections.find(s => s.id === anchor.id);
		const a = source.anchors[from], b = source.anchors[to];
		let modelFrame = a.modelFrame && b.modelFrame ? mixStoryFrame(a.modelFrame, b.modelFrame, progress) : source.modelFrame;
		if (this.nav?.frame) {
			const i = Math.floor(this.nav.to), j = Math.min(source.anchors.length - 1, i + 1);
			const x = source.anchors[i].modelFrame, y = source.anchors[j].modelFrame;
			if (x && y) modelFrame = mixStoryFrame(this.nav.frame, mixStoryFrame(x, y, storyEase(this.nav.to - i)), this.nav.progress);
		}
		// Manual release depends exclusively on document distance, never time.
		if (this.manualFrame) {
			const origin = this.manualFrame, forward = this.position >= origin.position;
			// The overview is viewport-fixed even in a compact layout. Only the
			// contribution of an inline section follows the document after a drag.
			const travel = source.documentStage ? storyEase(clamp(origin.position)) : 0;
			const retained = travel ? { ...origin.frame, top: origin.frame.top + (origin.documentY - source.scrollY) * travel } : origin.frame;
			const candidates = source.anchors.map((value, index) => ({ value, index }));
			const destination = (forward ? candidates : candidates.reverse()).find(({ value, index }) =>
				value.id !== origin.owner && (forward ? index > origin.position + 0.001 : index < origin.position - 0.001));
			if (this.manual || !destination?.value.modelFrame) modelFrame = retained;
			else {
				const amount = clamp((this.position - origin.position) / (destination.index - origin.position));
				modelFrame = mixStoryFrame(retained, destination.value.modelFrame, storyEase(amount));
				if (amount === 1) this.manualFrame = undefined;
			}
		}
		let rawAssembly = assemblyAt(source, this.position);
		if (this.nav) {
			const start = this.nav.assembly, end = assemblyAt(source, this.nav.to);
			if (start && end && start.id !== end.id && start.progress > 0) {
				const first = progress < 0.5;
				const chosen = first ? start : end;
				const index = source.anchors.findIndex(value => value.id === chosen.id);
				rawAssembly = { ...chosen,
					side: (first ? this.nav.to < index : this.nav.from < index) ? 'enter' : 'exit',
					progress: first ? start.progress * (1 - storyEase(progress * 2)) : end.progress * storyEase((progress - 0.5) * 2) };
			} else if (end) rawAssembly = { ...end,
				progress: (start?.id === end.id ? start.progress : 0) * (1 - progress) + end.progress * progress };
			else if (start && start.progress > 0) rawAssembly = { ...start, progress: start.progress * (1 - progress),
				side: this.nav.to < source.anchors.findIndex(value => value.id === start.id) ? 'enter' : 'exit' };
			else rawAssembly = undefined;
		}
		const contentTarget = this.content.sample(rawAssembly, now, delta, this.direction,
			source.scrollSettled !== false && now - this.lastMovement >= 40 && (!this.nav || this.nav.progress === 1), reduced);
		const assemblyPresentation = this.presentation.sample(contentTarget, delta, reduced);
		const active = Boolean(section) && visibility > 0;
		// Content can finish before the pose reaches its Assembly owner. Controls
		// belong to that visible build, while camera/framing ownership stays put.
		const assemblyAnchor = source.anchors.find(value => value.id === assemblyPresentation?.id);
		const assemblySection = sections.find(value => value.id === assemblyPresentation?.id)?.assembly;
		const assembly = assemblyPresentation && assemblySection && assemblyPresentation.progress > 0 && visible(assemblyAnchor) > 0
			? { id: assemblyPresentation.id, selectedStep: assemblySection.selectedStep } : undefined;
		this.output = { ...source, documentScrollY: source.scrollY, scrollY: navigation ? storyScroll(source, this.position) : source.scrollY, navigation, modelFrame,
			activeId: active ? anchor.id : source.activeId,
			assembly,
			inspection: active && section?.inspection && (!assemblyPresentation || assemblyPresentation.progress < 0.001) ? section.inspection : undefined,
			assemblyPresentation,
			story: { position: this.position, from, to, progress, ownerId: active ? anchor.id : undefined,
				opacity: active ? opacity * (section?.assembly ? assemblyPresentation?.id === anchor.id ? assemblyPresentation.progress : 0 : 1) : 0,
				settling: this.content.settling } };
		this.animating = this.content.animating || this.presentation.animating || Boolean(this.nav && this.nav.progress < 1);
		if (this.nav?.progress === 1 && !source.navigation) this.nav = undefined;
		return this.output;
	}
}
