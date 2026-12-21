import guide from '../../../../../../AGENTS.md?raw';
export const prerender = true;
export function GET() {
	return new Response(guide, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
