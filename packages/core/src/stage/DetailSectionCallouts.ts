import { Box3, Matrix4, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { DetailSectionFrame, SpatialSplitRegistration } from '../spatial-element/spatialSplitSection.js';
import { detailSectionSegment } from './DetailSectionTimeline.js';

const SVG = 'http://www.w3.org/2000/svg';

/** One owner, centred on the camera's pose rather than the submenu's reading line. */
export function detailCalloutEnvelope(anchors: DetailSectionFrame['anchors'], scrollY: number, readingHeight: number) {
	if (!anchors.length) return undefined;
	const segment = detailSectionSegment(anchors, scrollY);
	const index = segment.progress < 0.5 ? segment.from : segment.to;
	const anchor = anchors[index], previous = anchors[index - 1], next = anchors[index + 1];
	const start = previous ? (Math.max(previous.scrollY, anchor.transitionStart ?? previous.scrollY) + anchor.scrollY) / 2 : anchor.scrollY - readingHeight / 2;
	const end = next ? (Math.max(anchor.scrollY, next.transitionStart ?? anchor.scrollY) + next.scrollY) / 2 : anchor.scrollY + readingHeight * 0.65;
	// Each fade takes 65% of its half-window, leaving a broad, fully visible centre.
	// Adjacent windows meet at zero: no overlapping highlights or timed fade queues.
	const entering = anchor.scrollY > start ? (scrollY - start) / ((anchor.scrollY - start) * 0.65) : 1;
	const leaving = end > anchor.scrollY ? (end - scrollY) / ((end - anchor.scrollY) * 0.65) : 1;
	const t = Math.max(0, Math.min(1, entering, leaving));
	return { id: anchor.id, opacity: t * t * (3 - 2 * t) };
}

function edgeOpacity(distance: number) {
	const t = Math.max(0, Math.min(1, distance / 96));
	return t * t * (3 - 2 * t);
}

/** Capture in model space once; later model transforms must not redefine the feature. */
export function detailCalloutLocalPoint(anchor: readonly [number, number, number], bounds: Box3, inverse: Matrix4) {
	return new Vector3(
		bounds.min.x + (bounds.max.x - bounds.min.x) * anchor[0],
		bounds.min.y + (bounds.max.y - bounds.min.y) * anchor[1],
		bounds.min.z + (bounds.max.z - bounds.min.z) * anchor[2]
	).applyMatrix4(inverse);
}

interface Callout {
	element: HTMLElement;
	group: SVGGElement;
	line: SVGLineElement;
	dot: SVGCircleElement;
}

/** Native overlay, sampled in the same frame as the rendered camera and model. */
export class DetailSectionCallouts {
	private readonly svg = document.createElementNS(SVG, 'svg');
	private readonly entries = new Map<string, Callout>();
	private bounds?: Box3;
	private readonly inverse = new Matrix4();
	constructor() {
		this.svg.setAttribute('aria-hidden', 'true');
		this.svg.dataset.spatialCallouts = '';
		// A sibling of the model canvas, below the document and native panel layers.
		this.svg.style.cssText = 'position:fixed;inset:0;z-index:0;width:100%;height:100%;overflow:hidden;pointer-events:none';
	}
	mount(stage: HTMLElement) { stage.append(this.svg); }
	setReference(bounds: Box3, modelMatrix: Matrix4) {
		this.bounds = bounds.clone();
		this.inverse.copy(modelMatrix).invert();
	}
	clear() {
		for (const entry of this.entries.values()) entry.element.style.removeProperty('--spatial-callout-opacity');
		this.entries.clear();
		this.svg.replaceChildren();
	}
	dispose() { this.clear(); this.svg.remove(); }
	private create(section: SpatialSplitRegistration): Callout {
		const group = document.createElementNS(SVG, 'g');
		group.dataset.spatialCallout = section.id;
		const line = document.createElementNS(SVG, 'line');
		line.setAttribute('stroke', 'currentColor');
		line.setAttribute('stroke-width', '2');
		const dot = document.createElementNS(SVG, 'circle');
		dot.setAttribute('r', '3');
		dot.setAttribute('fill', 'currentColor');
		group.append(line, dot);
		this.svg.append(group);
		return { element: section.element, group, line, dot };
	}
	update(frame: DetailSectionFrame | undefined, model: Object3D | undefined, camera: PerspectiveCamera, uiOpacity: number) {
		const sections = frame?.callouts?.filter(section => section.callout) ?? [];
		for (const [id, entry] of this.entries) {
			if (sections.some(section => section.id === id && section.element === entry.element)) continue;
			entry.element.style.removeProperty('--spatial-callout-opacity');
			entry.group.remove();
			this.entries.delete(id);
		}
		if (!frame || !model || !this.bounds) { this.clear(); return; }
		model.updateWorldMatrix(true, false);
		camera.updateMatrixWorld(true);
		const width = window.innerWidth, height = window.innerHeight;
		const top = frame.readingTop ?? 0, bottom = frame.readingBottom ?? height;
		const display = frame.contentPresentation ?? frame.story;
		const envelope = display ? { id: display.ownerId, opacity: display.opacity } : detailCalloutEnvelope(frame.anchors, frame.scrollY, frame.readingHeight);
		const panels = (frame.callouts ?? []).map(section => section.element.querySelector<HTMLElement>('[data-spatial-split-content]')?.getBoundingClientRect()).filter(rect => !!rect);
		const nearest = (y: number) => frame.anchors.reduce((best, anchor) => Math.abs(anchor.scrollY - y) < Math.abs(best.scrollY - y) ? anchor : best).id;
		const navigationIds = frame.navigation && frame.anchors.length ? [nearest(frame.navigation.fromY), nearest(frame.navigation.toY)] : undefined;
		for (const section of sections) {
			let entry = this.entries.get(section.id);
			if (!entry) { entry = this.create(section); this.entries.set(section.id, entry); }
			const panel = section.element.querySelector<HTMLElement>('[data-spatial-split-content]');
			const heading = panel?.querySelector<HTMLElement>('[data-spatial-callout-heading]') ?? panel?.querySelector<HTMLElement>('h2,h3,h4,h5,h6');
			let opacity = 0;
			if (section.id === envelope?.id && panel && heading && uiOpacity > 0 && (!navigationIds || navigationIds.includes(section.id))) {
				const panelRect = panel.getBoundingClientRect(), headingRect = heading.getBoundingClientRect();
				const y = headingRect.top + headingRect.height / 2;
				const point = detailCalloutLocalPoint(section.callout!.anchor, this.bounds, this.inverse).applyMatrix4(model.matrixWorld);
				const inFront = point.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
				point.project(camera);
				const modelX = (point.x + 1) * width / 2, modelY = (1 - point.y) * height / 2;
				// Fade before the model endpoint enters a panel or leaves the viewport,
				// rather than cutting a still-bright line off at that boundary.
				const clearance = Math.min(modelX, width - modelX, modelY, height - modelY, ...panels.map(rect => Math.hypot(
					Math.max(rect.left - modelX, 0, modelX - rect.right),
					Math.max(rect.top - modelY, 0, modelY - rect.bottom)
				)));
				if (inFront && Math.abs(point.z) <= 1) {
					opacity = uiOpacity * Math.min(envelope.opacity, edgeOpacity(Math.min(y - top, bottom - y, clearance)));
					const x = section.element.dataset.composition === 'split' || section.element.dataset.contentSide !== 'left' ? panelRect.left : panelRect.right;
					entry.line.setAttribute('x1', String(modelX));
					entry.line.setAttribute('y1', String(modelY));
					entry.line.setAttribute('x2', String(x));
					entry.line.setAttribute('y2', String(y));
					entry.dot.setAttribute('cx', entry.line.getAttribute('x1')!);
					entry.dot.setAttribute('cy', entry.line.getAttribute('y1')!);
					entry.group.style.color = getComputedStyle(panel, '::after').borderLeftColor;
				}
			}
			entry.group.style.opacity = String(opacity);
			section.element.style.setProperty('--spatial-callout-opacity', String(opacity));
		}
	}
}
