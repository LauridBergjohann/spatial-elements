import { mix, panelPartRect, stackedCaptionRect, type PanelPartRect } from '@spatial-elements/core/stage/portalGeometry';
import { smoothFade, spatialMotion } from '@spatial-elements/core/catalog/transitionTiming';

const key = 'data-spatial-transition-key';
const px = (value: number) => value + 'px';

/** Decode matched media on the existing window while the route settles.
 * Network misses must never hold up a navigation indefinitely. */
export async function preparePanel(preview: HTMLElement) {
	const images = preview.querySelectorAll<HTMLImageElement>('img[' + key + '],[' + key + '] img');
	if (!images.length) return;
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			Promise.allSettled(Array.from(images, (image) => image.decode())),
			new Promise<void>((resolve) => {
				timer = setTimeout(resolve, 160);
			})
		]);
	} finally {
		clearTimeout(timer);
	}
}

// A key is local to one window or panel. Never guess between duplicates.
function index(root: HTMLElement) {
	const entries = new Map<string, HTMLElement | null>();
	for (const el of root.querySelectorAll<HTMLElement>('[' + key + ']')) {
		const id = el.getAttribute(key);
		if (id) entries.set(id, entries.has(id) ? null : el);
	}
	return entries;
}

function relative(node: HTMLElement, panel: DOMRect): PanelPartRect {
	const box = node.getBoundingClientRect();
	return { x: box.x - panel.x, y: box.y - panel.y, width: box.width, height: box.height };
}

function textFace(node: HTMLElement, box: PanelPartRect) {
	const style = getComputedStyle(node);
	const face = document.createElement('div');
	// Leave links, media controls, IDs and focus on the real document.
	face.textContent = node.textContent?.trim() ?? '';
	face.style.cssText = 'position:absolute;inset:0 auto auto 0;transform-origin:0 0;overflow:hidden;margin:0;padding:0';
	for (const property of ['font-family','font-size','font-weight','font-style','font-variation-settings',
		'line-height','letter-spacing','word-spacing','text-align','text-wrap','text-transform','direction',
		'overflow-wrap','hyphens','white-space','color','-webkit-line-clamp','-webkit-box-orient']) {
		face.style.setProperty(property, style.getPropertyValue(property));
	}
	if (style.webkitLineClamp !== 'none') face.style.display = '-webkit-box';
	face.style.width = px(box.width);
	face.style.height = px(box.height);
	// A single unchanged line can travel as one set of glyphs even when
	// tracking and weight differ. Measure the ink rather than the column.
	let line = 0;
	if (box.height <= parseFloat(style.lineHeight) + 1 && style.textAlign !== 'center' && style.direction === 'ltr') {
		const range = document.createRange();
		range.selectNodeContents(node);
		line = range.getBoundingClientRect().width;
	}
	return { face, line, size: parseFloat(style.fontSize), opacity: Number(style.opacity) };
}

/** A sibling clip follows the exact same four corners as the opaque shell.
 * It carries only matched faces, independent of the shell's crossfade. */
export function panelParts(host: HTMLElement, preview: HTMLElement, destination: HTMLElement, shell: HTMLElement) {
	const from = index(preview), to = index(destination);
	if (!from.size || !to.size) return;
	const source = preview.getBoundingClientRect(), target = destination.getBoundingClientRect();
	// Read the row geometry once, before moving any decoded images. Only
	// unambiguous side-by-side to stacked changes need a different route.
	const pictures: { from: PanelPartRect; to: PanelPartRect }[] = [];
	for (const [id, node] of from) {
		const end = to.get(id);
		if (!node || !end || !(node.matches('img') || node.querySelector('img'))) continue;
		if (!(end.matches('img,video') || end.querySelector('img,video'))) continue;
		pictures.push({ from: relative(node, source), to: relative(end, target) });
	}
	const layer = document.createElement('div');
	layer.style.cssText = shell.style.cssText;
	layer.style.background = 'transparent';
	layer.style.boxShadow = 'none';
	layer.dataset.spatialParts = '';
	const tracks: ((u: number) => void)[] = [];
	const restore: (() => void)[] = [];
	const hide = (node: HTMLElement) => {
		const opacity = node.style.opacity;
		node.style.opacity = '0';
		restore.push(() => { node.style.opacity = opacity; });
	};
	for (const [id, node] of from) {
		const end = to.get(id);
		if (!node || !end) continue;
		const a = relative(node, source), b = relative(end, target);
		if (Math.min(a.width, a.height, b.width, b.height) <= 0) continue;
		const media = node.matches('img') ? node as HTMLImageElement : node.querySelector('img');
		const picture = end.matches('img,video') ? end : end.querySelector('img,video');
		// Cloned images can still be loading even when their original is
		// already visible. The measured wrapper supplies both dimensions.
		if (media && (!picture || media.hidden || !media.src || (media.complete && !media.naturalWidth))) continue;
		if (!media && (picture || !node.textContent?.trim() || !end.textContent?.trim())) continue;

		const beside = media ? [] : pictures.filter(({ from: first, to: last }) =>
			first.x + first.width <= a.x && first.y < a.y + a.height && a.y < first.y + first.height &&
			last.y + last.height <= b.y && last.x < b.x + b.width && b.x < last.x + last.width
		);
		const anchor = beside.length === 1 ? beside[0] : undefined;
		const part = document.createElement('div');
		part.dataset.spatialPart = id;
		part.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;overflow:clip';
		const crossing = Math.abs((a.x + a.width / 2) / source.width - (b.x + b.width / 2) / target.width) > 0.4;
		const bend = crossing && media ? Math.min(88, target.height * 0.18) : 0;
		let face: (u: number, box: PanelPartRect) => void;
		if (media && picture) {
			part.style.zIndex = '1';
			// The preview is disposable in both directions. Keep its decoded
			// image and a silent layout placeholder so the remaining keys don't move.
			const img = media;
			const slot = img.cloneNode(false) as HTMLImageElement;
			slot.style.visibility = 'hidden';
			const sourceFilter = getComputedStyle(img).filter;
			const r0 = parseFloat(getComputedStyle(node).borderRadius) || 0;
			img.replaceWith(slot);
			img.loading = 'eager';
			img.alt = '';
			img.style.cssText = 'display:block;width:100%;height:100%;max-width:none;object-fit:cover';
			const r1 = parseFloat(getComputedStyle(end).borderRadius) || 0;
			const tint = img.animate([{ filter: sourceFilter }, { filter: getComputedStyle(picture).filter }],
				{ duration: 1000, fill: 'both' });
			tint.pause();
			restore.push(() => tint.cancel());
			part.append(img);
			face = u => {
				tint.currentTime = u * 1000;
				part.style.borderRadius = px(mix(r0, r1, u));
			};
		} else {
			const first = textFace(node, a), last = textFace(end, b);
			const sameLine = first.line && last.line && first.face.textContent === last.face.textContent;
			if (sameLine) part.append(last.face);
			else part.append(first.face, last.face);
			face = (u, rect) => {
				const size = mix(first.size, last.size, u);
				if (sameLine) {
					const width = Math.min(rect.width, mix(first.line, last.line, u));
					last.face.style.transform = 'scale(' + width / last.line + ',' + size / last.size + ')';
					last.face.style.opacity = String(mix(first.opacity, last.opacity, u));
					return;
				}
				// Keep the total weight stable while switching line breaks.
				const fade = smoothFade(u, spatialMotion.panel.text);
				first.face.style.opacity = String(first.opacity * (1 - fade));
				last.face.style.opacity = String(last.opacity * fade);
				first.face.style.transform = 'scale(' + Math.min(size / first.size, rect.width / a.width) + ')';
				last.face.style.transform = 'scale(' + Math.min(size / last.size, rect.width / b.width) + ')';
			};
		}
		layer.append(part);
		tracks.push(u => {
			const rect = anchor ? stackedCaptionRect(a, b, u, anchor) : panelPartRect(a, b, u, bend);
			// When media changes sides, move it across before it expands
			// over the arriving text. Both directions use the same path.
			if (bend) rect.x = mix(a.x, b.x, 1 - (1 - u) ** 2);
			part.style.transform = 'translate(' + px(rect.x) + ',' + px(rect.y) + ')';
			part.style.width = px(rect.width);
			part.style.height = px(rect.height);
			face(u, rect);
		});
		if (node !== media) hide(node);
		hide(end);
	}
	if (!tracks.length) return;
	// Clear dividers, window chrome and unmatched siblings as a unit so
	// they cannot cross the moving text. The shell underneath stays opaque.
	for (const child of preview.children) {
		if (!(child instanceof HTMLElement) || child.style.opacity === '0') continue;
		const initial = child.style.opacity, opacity = Number(getComputedStyle(child).opacity);
		tracks.push(u => { child.style.opacity = String(opacity * (1 - smoothFade(u, spatialMotion.panel.siblings))); });
		restore.push(() => { child.style.opacity = initial; });
	}
	host.append(layer);
	return {
		paint(u: number, radius: string) {
			layer.style.width = shell.style.width;
			layer.style.height = shell.style.height;
			layer.style.transform = shell.style.transform;
			layer.style.borderRadius = radius;
			for (const track of tracks) track(u);
		},
		reset() {
			layer.remove();
			for (const release of restore) release();
		}
	};
}
