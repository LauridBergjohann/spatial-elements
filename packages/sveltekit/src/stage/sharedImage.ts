import {
	interpolateQuad,
	mix,
	quadMatrix,
	rectQuad,
	type Quad
} from '@spatial-elements/core/stage/portalGeometry';
import { projectedCorners } from './portalJourney.js';

const px = (n: number) => n + 'px';
export function visibleArea(node: HTMLElement) {
	const r = node.getBoundingClientRect();
	const w = Math.min(r.right, innerWidth) - Math.max(0, r.left);
	const h = Math.min(r.bottom, innerHeight) - Math.max(0, r.top);
	return Math.max(w, 0) * Math.max(h, 0);
}

function coordinates(element: HTMLElement) {
	if (element instanceof HTMLImageElement) {
		const box = element.getBoundingClientRect();
		return rectQuad(box.x, box.y, box.width, box.height);
	}
	return projectedCorners(element);
}

// Preserve the source crop (often cover) and interpolate the painted bitmap,
// not just its mask. Both views use a centred image with the same aspect.
function measure(frame: HTMLElement, image: HTMLImageElement, ratio: number) {
	const css = getComputedStyle(frame);
	const img = getComputedStyle(image);
	const mounted = frame.contains(image);
	const width = frame.offsetWidth,
		height = frame.offsetHeight;
	const innerWidth = mounted
		? image.clientWidth - parseFloat(img.paddingLeft) - parseFloat(img.paddingRight)
		: width;
	const innerHeight = mounted
		? image.clientHeight - parseFloat(img.paddingTop) - parseFloat(img.paddingBottom)
		: height;
	const contain = mounted && img.objectFit === 'contain';
	const bitmap = (contain ? Math.min : Math.max)(innerWidth, innerHeight * ratio);
	const quad = coordinates(frame);
	if (!width || !height || !bitmap || !quadMatrix(quad, width, height).every(Number.isFinite))
		throw new Error('Empty image');
	return {
		width,
		height,
		quad,
		bitmap,
		radius: parseFloat(css.borderTopLeftRadius) || 0,
		background: css.backgroundColor,
		filter: mounted ? img.filter : 'none'
	};
}

export function sharedImage(host: HTMLElement, from: HTMLElement, to: HTMLElement, wall = false) {
	const image = to instanceof HTMLImageElement ? to : to.querySelector('img');
	const original = from.querySelector('img');
	if (!image || (!wall && (!original || original.src !== image.src))) return;
	const loaded = image.naturalWidth ? image : original;
	if (!loaded?.naturalWidth) return;
	const ratio = loaded.naturalWidth / loaded.naturalHeight;
	const a = measure(from, image === to ? image : original!, ratio);
	const b = measure(to, image, ratio);
	const mask = document.createElement('div');
	mask.dataset.spatialSharedImage = '';
	mask.style.cssText =
		'position:absolute;inset:0 auto auto 0;overflow:hidden;pointer-events:none;transform-origin:0 0;z-index:28';
	const copy = new Image();
	copy.src = image.currentSrc || image.src;
	copy.style.cssText =
		'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:none;max-height:none';
	mask.append(copy);
	host.append(mask);
	const tint = mask.animate(
		[{ backgroundColor: a.background }, { backgroundColor: b.background }],
		{ duration: 1000, fill: 'both' }
	);
	tint.pause();
	const light = copy.animate([{ filter: a.filter }, { filter: b.filter }], {
		duration: 1000,
		fill: 'both'
	});
	light.pause();
	const saved = [from.style.visibility, to.style.visibility];
	if (wall) from.setAttribute('data-spatial-lifted', '');
	else from.style.visibility = 'hidden';
	to.style.visibility = 'hidden';
	return {
		reset() {
			tint.cancel();
			light.cancel();
			mask.remove();
			if (wall) from.removeAttribute('data-spatial-lifted');
			else from.style.visibility = saved[0];
			to.style.visibility = saved[1];
		},
		paint(u: number, matrix?: DOMMatrix, scale = 1, panel?: DOMMatrix) {
			// While the preview is in motion, follow its plane exactly. Measure
			// once, then use the same perspective divisor as the window.
			const origin = matrix
				? (a.quad.map(({ x, y }) => {
						const q = matrix.transformPoint({ x: x * scale, y: y * scale });
						return { x: q.x / q.w, y: q.y / q.w };
					}) as Quad)
				: a.quad;
			const target = panel
				? (b.quad.map<Quad[number]>((point) => panel.transformPoint(point)) as Quad)
				: b.quad;
			const quad = interpolateQuad(origin, target, u);
			const w = mix(a.width, b.width, u),
				h = mix(a.height, b.height, u),
				bitmap = mix(a.bitmap, b.bitmap, u);
			tint.currentTime = light.currentTime = 1000 * u;
			mask.style.width = px(w);
			mask.style.height = px(h);
			mask.style.borderRadius = px(mix(a.radius, b.radius, u));
			mask.style.transform = 'matrix3d(' + quadMatrix(quad, w, h).join(',') + ')';
			copy.style.width = px(bitmap);
			copy.style.height = px(bitmap / ratio);
		}
	};
}

export function matchingImage(root: ParentNode, src: string) {
	const matches = Array.from(root.querySelectorAll('img')).filter(
		(img) => img.src === src && visibleArea(img)
	);
	return matches.length === 1 ? matches[0] : undefined;
}
