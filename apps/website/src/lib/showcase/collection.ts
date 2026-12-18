import { getSpatialListItems, type SpatialObject } from '@spatial-elements/sveltekit';
import { optimizedSpatialElement } from './optimized';
import { showcaseProducts } from './products';

export const showcaseElements: SpatialObject[] = showcaseProducts.map((product) => ({
	...optimizedSpatialElement(product),
	kind: 'object',
	href: product.href
}));

// Match the studio response of the detail view on the smaller catalog meshes.
const cardGain: Record<string, Record<string, number>> = {
	'item-profile': { 'Profil.002': 0.79, 'Profil_Kante.002': 0.82 },
	'item-connector': { '2.2': 0.79, '2.2-02': 0.79, Gewinde: 0.83 }
};
export const showcaseItems = getSpatialListItems(showcaseElements, '/showcase').map((item) => ({
	...item,
	...(cardGain[item.id] && { model: { ...item.model, previewMaterialGain: cardGain[item.id] } }),
	...(item.geometry?.preview ? { geometry: { ...item.geometry, low: item.geometry.preview } } : {}),
	href: showcaseProducts.find((product) => product.id === item.id)!.href
}));
export const featuredItems = [
	'kraftform-kompakt',
	'chronograph',
	'logitech-ergo-k860',
	'logitech-z407'
].map((id) => showcaseItems.find((item) => item.id === id)!);
