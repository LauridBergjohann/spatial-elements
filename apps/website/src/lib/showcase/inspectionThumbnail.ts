/** A part and its LDraw colour have one image across all builds. */
export function inspectionThumbnail(product: string, item: string) {
	const folder = product.startsWith('brick-') ? 'bricks' : product;
	return '/assets/inspection/thumbnails/' + folder + '/' + item.replace(':', '-') + '.webp';
}
