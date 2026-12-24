import { asset } from '$app/paths';
import type { ImageData, MediaGridItem } from '@page-sections/core';
import type { BrickImage } from '#lib/showcase/brickEditorial.ts';
import { error } from '@sveltejs/kit';
import { brickModels } from '#lib/showcase/bricks.ts';
import type { BrickDetail } from '#lib/showcase/brickDetail.ts';
import { loadShowcaseInspection } from '#lib/showcase/inspectionData.ts';
import type { PageLoad } from './$types';

function url(path: string) {
	return asset(path.slice(1) as Parameters<typeof asset>[0]);
}

function sources(path: string, width: number) {
	const small = width === 1962 ? 1200 : 800;
	return (
		url(path.replace(/\.webp$/, '-' + small + '.webp')) +
		' ' +
		small +
		'w, ' +
		url(path) +
		' ' +
		width +
		'w'
	);
}

function picture(image: BrickImage, wide = false): ImageData {
	return {
		...image,
		src: url(image.src),
		srcset: sources(image.src, image.width),
		sizes: wide
			? '(min-width: 2300px) 50vw, (max-width: 1536px) 100vw, 1488px'
			: '(max-width: 640px) 100vw, (min-width: 2300px) 24vw, (max-width: 1536px) 48vw, 732px',
		aspect: wide ? 'none' : '4/3',
		objectFit: 'contain'
	};
}

export const entries = () => brickModels.map((model) => ({ id: model.id }));
export const load: PageLoad = async ({ params, fetch }) => {
	if (!brickModels.some((model) => model.id === params.id)) error(404, 'Brick model not found');
	const [response, inspection] = await Promise.all([
		fetch(`/api/bricks/${params.id}.json`),
		loadShowcaseInspection(params.id, fetch)
	]);
	if (!response.ok || !inspection) error(500, 'Missing brick model data');
	const detail: BrickDetail = await response.json();
	// SvelteKit can replace page data before the outgoing 3D scene is released.
	// Resolve this route's gallery once, while its model is still available.
	const { element, editorial } = detail;
	const media = element.media?.map((item) =>
		item.kind === 'image'
			? {
					...item,
					src: url(item.src),
					srcset: sources(item.src, 1600),
					sizes: '(min-width: 2300px) 50vw, 100vw',
					thumbnail: item.thumbnail && url(item.thumbnail)
				}
			: item
	);
	return {
		...detail,
		inspection,
		element: { ...element, media },
		editorial: {
			headline: editorial.headline,
			panorama: editorial.panorama && picture(editorial.panorama, true),
			paragraphs: editorial.paragraphs,
			articles: editorial.features.map(({ id, headline, image, text }): MediaGridItem => ({
				id,
				headline,
				media: { kind: 'image', image: picture(image) },
				content: { body: text, format: 'text' }
			})),
			included: { ...editorial.included, image: picture(editorial.included.image) }
		}
	};
};
