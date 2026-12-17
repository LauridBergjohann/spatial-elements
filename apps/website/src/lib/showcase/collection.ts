import { getSpatialListItems, type SpatialObject } from '@spatial-elements/sveltekit';
import { optimizedSpatialElement } from './optimized';
import { showcaseProducts } from './products';

export const showcaseElements: SpatialObject[] = showcaseProducts.map((product) => ({
	...optimizedSpatialElement(product),
	kind: 'object',
	href: product.href
}));

export const showcaseItems = getSpatialListItems(showcaseElements, '/showcase').map((item) => ({
	...item,
	...(item.geometry?.preview ? { geometry: { ...item.geometry, low: item.geometry.preview } } : {}),
	href: showcaseProducts.find((product) => product.id === item.id)!.href
}));
export const featuredItems = [
	'kraftform-kompakt',
	'chronograph',
	'logitech-ergo-k860',
	'logitech-z407'
].map((id) => showcaseItems.find((item) => item.id === id)!);
