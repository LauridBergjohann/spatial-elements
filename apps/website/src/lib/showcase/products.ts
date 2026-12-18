import { productSegment, productHref } from './segments';
import { zyklopSplitSections } from './zyklopSplitSections';
import documents from './products.json' with { type: 'json' };
import photoAssets from './photo-assets.json' with { type: 'json' };

export const manufacturers = {
	wurm: { name: 'Wurm', href: 'https://www.wurm.de/', domain: 'wurm.de' },
	wera: { name: 'Wera', href: 'https://www.wera.de/', domain: 'wera.de' },
	atelier: { name: 'Spatial Elements', href: '/showcase/exclusive/', domain: 'Spatial Elements' },
	watches: { name: 'Rolex', href: 'https://www.rolex.com/', domain: 'rolex.com' },
	logitech: { name: 'Logitech', href: 'https://www.logitech.com/', domain: 'logitech.com' },
	item: { name: 'item', href: 'https://www.item24.com/', domain: 'item24.com' }
} as const;

export const showcaseProducts = documents.map((document) => {
	const manufacturer = manufacturers[document.manufacturer as keyof typeof manufacturers];
	const images = photoAssets.find((asset) => asset.productId === document.id)?.images ?? [];
	const drawings = ['item-assembly-table', 'item-shelving', 'item-workstation'].includes(
		document.id
	);
	const photos = images.filter((image) => image.role === 'gallery');
	return {
		...document,
		features:
			document.id === 'zyklop-speed'
				? zyklopSplitSections.map((feature) => feature.title)
				: document.features,
		segment: productSegment(document.manufacturer),
		href: productHref({ id: document.id, manufacturerId: document.manufacturer }),
		manufacturer,
		manufacturerId: document.manufacturer as keyof typeof manufacturers,
		drawings,
		photos,
		video: document.video
			? {
					...document.video,
					href: `https://www.youtube.com/watch?v=${document.video.id}`,
					poster: images.find((image) => image.role === 'video-poster') ?? photos[0]
				}
			: undefined
	};
});

export type ShowcaseProduct = (typeof showcaseProducts)[number];
