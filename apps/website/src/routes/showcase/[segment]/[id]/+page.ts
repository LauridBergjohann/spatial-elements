import { error } from '@sveltejs/kit';
import { showcaseElements } from '#lib/showcase/collection.ts';
import { showcaseProducts } from '#lib/showcase/products.ts';
import { loadShowcaseInspection } from '#lib/showcase/inspectionData.ts';
import type { PageLoad } from './$types';
export const entries = () =>
	showcaseProducts.map((product) => ({ segment: product.segment.id, id: product.id }));
export const load: PageLoad = async ({ params, fetch }) => {
	const product = showcaseProducts.find(
		(item) => item.id === params.id && item.segment.id === params.segment
	);
	const element = showcaseElements.find((item) => item.id === params.id);
	if (!product || !element) error(404, 'Product not found');
	return { product, element, inspection: await loadShowcaseInspection(element.id, fetch) };
};
