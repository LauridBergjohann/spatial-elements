import { error } from '@sveltejs/kit';
import { brickModels, brickElements } from '#lib/showcase/bricks.ts';
import { loadShowcaseInspection } from '#lib/showcase/inspectionData.ts';
import type { PageLoad } from './$types';
export const entries = () => brickModels.map((model) => ({ id: model.id }));
export const load: PageLoad = async ({ params, fetch }) => {
	const model = brickModels.find((model) => model.id === params.id);
	const element = brickElements.find((element) => element.id === params.id);
	if (!model || !element) error(404, 'Brick model not found');
	return { model, element, inspection: await loadShowcaseInspection(params.id, fetch) };
};
