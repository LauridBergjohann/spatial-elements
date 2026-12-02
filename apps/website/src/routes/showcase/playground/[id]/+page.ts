import { error } from '@sveltejs/kit';
import { brickModels, brickElements } from '#lib/showcase/bricks.ts';
export const entries = () => brickModels.map((model) => ({ id: model.id }));
export function load({ params }: { params: { id: string } }) {
	const model = brickModels.find((model) => model.id === params.id);
	const element = brickElements.find((element) => element.id === params.id);
	if (!model || !element) error(404, 'Brick model not found');
	return { model, element };
}
