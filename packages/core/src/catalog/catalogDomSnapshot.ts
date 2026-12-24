type SnapshotElement = HTMLElement | SVGElement;

/** Freeze the displayed image, not an authored relative URL or responsive
 * candidate which would be resolved again after the destination changes URL.
 */
function freezeImageSource(source: SnapshotElement, copy: SnapshotElement) {
	if (source.tagName === 'IMG') {
		const image = source as HTMLImageElement;
		const selected = image.currentSrc || image.src;
		if (selected) copy.setAttribute('src', selected);
		copy.removeAttribute('srcset');
		copy.removeAttribute('sizes');
	} else if (source.tagName === 'SOURCE' && source.parentElement?.tagName === 'PICTURE') {
		// A picture source would otherwise override the frozen img currentSrc.
		copy.removeAttribute('srcset');
		copy.removeAttribute('sizes');
	}
}

export interface CatalogDomSnapshotElement {
	source: SnapshotElement;
	copy: SnapshotElement;
	style: CSSStyleDeclaration;
}

/** Capture decorative DOM while it still belongs to the outgoing page.
 * Read only rendered subtrees. Large navigation trees commonly contain several
 * hidden versions; reading every computed property of those invisible nodes
 * makes Chrome resolve their otherwise-lazy styles and can block navigation.
 * A display:none placeholder preserves the original lack of a layout box.
 */
export function snapshotCatalogDom(source: HTMLElement, scoped = false, viewportHeight?: number) {
	const copy = source.cloneNode(true) as HTMLElement;
	const elements: CatalogDomSnapshotElement[] = [];
	const visit = (original: SnapshotElement, cloned: SnapshotElement) => {
		const style = getComputedStyle(original);
		elements.push({ source: original, copy: cloned, style });
		freezeImageSource(original, cloned);
		// Copies lose their section id. Keep any id-scoped crop on product
		// photography below a short hero throughout the outgoing fade.
		if (scoped && original.tagName === 'IMG') cloned.style.aspectRatio = style.aspectRatio;
		if (style.display === 'none') {
			cloned.replaceChildren();
			cloned.style.cssText = 'display:none!important;';
			return;
		}
		// A spatial hero crossfades whole sections within the same styled stage.
		// Freeze inherited values at that boundary, keep scoped styles and inline
		// overrides below it. Shared actors moved out of their subtree need the
		// complete computed style (including SVG presentation) on every node.
		if (scoped && original === source) {
			const root = cloned.style;
			// Do not serialize hundreds of inherited custom properties on large pages.
			for (const name of ['display', 'box-sizing', 'background', 'border', 'border-radius',
				'box-shadow', 'color', 'font', 'padding', 'gap', 'align-items', 'justify-content',
				'grid-template-columns', 'flex-direction', 'overflow', 'text-align', 'line-height',
				'--hero-shade', '--hero-text', '--ps-font-family', '--spatial-element-accent'])
				root.setProperty(name, style.getPropertyValue(name));
		} else if (!scoped) {
			let css = '';
			for (const property of style) css += property + ':' + style.getPropertyValue(property) + ';';
			cloned.style.cssText = css;
		}
		// During an exit fade the outgoing page is stationary. Keep each section's
		// computed box, but skip the styles of offscreen galleries and part tables.
		if (!scoped && viewportHeight !== undefined && original !== source &&
			original.tagName === 'SECTION' && style.display !== 'contents') {
			const rect = original.getBoundingClientRect();
			if (rect.bottom <= 0 || rect.top >= viewportHeight) {
				cloned.replaceChildren();
				return;
			}
		}
		const children = original.children;
		const copies = cloned.children;
		for (let index = 0; index < children.length; index++)
			visit(children[index] as SnapshotElement, copies[index] as SnapshotElement);
	};
	visit(source, copy);
	return { copy, elements };
}
