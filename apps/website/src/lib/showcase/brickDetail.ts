import { brickView } from './brickView';
import { brickModels, brickElements, brickItems } from './bricks';
import catalog from './brick-references.json';
import { brickEditorial } from './brickEditorial';

/** JSON boundary for a single build. Large binary resources stay addressable by URL. */
export function brickDetail(id: string) {
	const model = brickModels.find((item) => item.id === id);
	const element = brickElements.find((item) => item.id === id);
	if (!model || !element) return;
	return {
		element,
		slug: model.slug,
		steps: model.steps,
		assemblyView: brickView(id, 45, 30),
		designer: model.designer,
		age: model.age,
		bricks: model.bricks,
		editorial: brickEditorial[id],
		relatedIntroduction: 'Try combining this build with one of our other designs.',
		related: model.related.flatMap((slug) =>
			brickItems.filter((item) => item.id === brickModels.find((other) => other.slug === slug)?.id)
		),
		collections: model.collections.map(({ title, introduction, cardSize = 'm', ids }) => ({
			title,
			introduction,
			cardSize,
			list: ids.map((key) => {
				const { id, title, src, href } = catalog[key as keyof typeof catalog];
				return { id, title, eyebrow: id, href, image: { src, alt: title } };
			})
		})),
		inventory: `/assets/inspection/${id}.json`,
		downloads: {
			pdf: '/assets/assembly/' + id.replace('brick-police-', 'police-car-') + '.pdf',
			csv: '/assets/assembly/' + id + '.csv',
			xml: '/assets/assembly/' + id + '.xml'
		}
	};
}
export type BrickDetail = NonNullable<ReturnType<typeof brickDetail>>;
