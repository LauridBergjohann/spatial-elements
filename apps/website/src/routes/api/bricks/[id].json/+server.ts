import { json, error } from '@sveltejs/kit';
import { brickModels } from '#lib/showcase/bricks.ts';
import { brickDetail } from '#lib/showcase/brickDetail.ts';
import type { RequestHandler } from './$types';

export const prerender = true;
export const entries = () => brickModels.map(({ id }) => ({ id }));
export const GET: RequestHandler = ({ params }) => {
	const detail = brickDetail(params.id);
	if (!detail) error(404, 'Brick model not found');
	return json(detail);
};
