import { Box3, Matrix4, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { DetailSectionFrame, SpatialSplitRegistration } from '../spatial-element/spatialSplitSection.js';
import { detailSectionFocusLine } from '../spatial-element/activeDetailSection.js';

const SVG = 'http://www.w3.org/2000/svg';

/** Smooth scroll envelope with no time-based lag behind the model or document. */
export function detailCalloutOpacity(center: number, focus: number, reach: number) {
	const t = Math.max(0, Math.min(1, 1 - Math.abs(center - focus) / Math.max(1, reach)));
	return t * t * (3 - 2 * t);
}

/** Fade within the active section's interval, never across two sections at once. */
export function detailCalloutActivation(top: number, bottom: number, focus: number) {
	const ramp = Math.min(80, Math.max(1, (bottom - top) * 0.2));
	const t = Math.max(0, Math.min(1, (focus - top) / ramp, (bottom - focus) / ramp));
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
		const focus = (top + bottom) / 2;
		const panels = (frame.callouts ?? []).map(section => section.element.querySelector<HTMLElement>('[data-spatial-split-content]')?.getBoundingClientRect()).filter(rect => !!rect);
		const nearest = (y: number) => frame.anchors.reduce((best, anchor) => Math.abs(anchor.scrollY - y) < Math.abs(best.scrollY - y) ? anchor : best).id;
		const navigationIds = frame.navigation && frame.anchors.length ? [nearest(frame.navigation.fromY), nearest(frame.navigation.toY)] : undefined;
		for (const section of sections) {
			let entry = this.entries.get(section.id);
			if (!entry) { entry = this.create(section); this.entries.set(section.id, entry); }
			const panel = section.element.querySelector<HTMLElement>('[data-spatial-split-content]');
			const heading = panel?.querySelector<HTMLElement>('[data-spatial-callout-heading]') ?? panel?.querySelector<HTMLElement>('h2,h3,h4,h5,h6');
			let opacity = 0;
			if (section.id === frame.activeId && panel && heading && uiOpacity > 0 && (!navigationIds || navigationIds.includes(section.id))) {
				const rect = section.element.getBoundingClientRect();
				const panelRect = panel.getBoundingClientRect(), headingRect = heading.getBoundingClientRect();
				const y = headingRect.top + headingRect.height / 2;
				const point = detailCalloutLocalPoint(section.callout!.anchor, this.bounds, this.inverse).applyMatrix4(model.matrixWorld);
				const inFront = point.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
				point.project(camera);
				const modelX = (point.x + 1) * width / 2, modelY = (1 - point.y) * height / 2;
				const covered = panels.some(rect => modelX >= rect.left && modelX <= rect.right && modelY >= rect.top && modelY <= rect.bottom);
				if (!covered && inFront && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && Math.abs(point.z) <= 1 && y >= top && y <= bottom) {
					opacity = uiOpacity * detailCalloutOpacity(rect.top + rect.height / 2, focus, Math.max(frame.readingHeight * 0.65, rect.height * 0.7));
					opacity *= detailCalloutActivation(rect.top, rect.bottom, detailSectionFocusLine(top, bottom));
					opacity *= Math.min(1, (y - top) / 24, (bottom - y) / 24);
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
