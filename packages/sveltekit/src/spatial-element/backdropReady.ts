/** Decode the selected artwork once per distinct source, including SVG image
 * references. Call from SpatialBackdrop.prepare after selecting the theme. */
export async function decodeBackdropImages(host: HTMLElement, signal: AbortSignal) {
	const sources = new Set<string>();
	for (const image of host.querySelectorAll('img, image')) {
		if (signal.aborted) return;
		const url = image instanceof HTMLImageElement
			? image.currentSrc || image.src
			: image.getAttribute('href') || image.getAttribute('xlink:href');
		if (url && !url.startsWith('#')) sources.add(new URL(url, image.baseURI).href);
	}
	await Promise.all([...sources].map(async src => {
		const image = new Image();
		image.src = src;
		await image.decode();
	}));
}
