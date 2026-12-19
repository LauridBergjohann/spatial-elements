import { resolve } from '$app/paths';
import type { MenuItem } from '@page-sections/core';
import { showcaseSegments } from './showcase/segments';
import { documents } from './catalog';
const groups = [
	['Foundations', 'foundations', 'layers'],
	['Content pages', 'sections', 'panels'],
	['Detail pages', 'detail-pages', 'blocks'],
	['Appearance and interaction', 'interaction', 'palette'],
	['Advanced', 'advanced', 'settings'],
	['Reference', 'reference', 'book'],
	['Examples', 'examples', 'code']
];
const navigationTree: MenuItem[] = [
	{
		id: 'features',
		label: 'Features',
		href: '/features/',
		icon: 'layers',
		children: [
			{
				id: 'feature-foundations',
				label: 'Foundations',
				href: '/features/foundations/',
				icon: 'layers'
			},
			{
				id: 'feature-content-pages',
				label: 'Content pages',
				href: '/features/content-pages/',
				icon: 'panels'
			},
			{
				id: 'feature-detail-pages',
				label: 'Detail pages',
				href: '/features/detail-pages/',
				icon: 'blocks'
			}
		]
	},
	{
		id: 'showcase',
		label: 'Showcase',
		icon: 'gallery-horizontal-end',
		href: '/showcase/',
		children: [
			...showcaseSegments.map((segment) => ({
				id: segment.id,
				label: segment.title,
				icon: {
					consumer: 'keyboard',
					workbench: 'wrench',
					industrial: 'robot-arm',
					exclusive: 'gem'
				}[segment.id],
				href: '/showcase/' + segment.id + '/'
			})),
			{ id: 'playground', label: 'Playground', icon: 'blocks', href: '/showcase/playground/' }
		]
	},
	{ id: 'start', label: 'Getting started', icon: 'rocket', href: '/getting-started/' },
	{
		id: 'docs',
		label: 'Documentation',
		icon: 'book-text',
		href: '/docs/',
		children: groups.map(([label, slug, icon]) => ({
			id: slug,
			label,
			icon,
			href: '/docs/' + slug + '/',
			children: documents
				.filter((d) => d.group === label)
				.map((d) => ({ id: d.href, label: d.title, href: d.href }))
		}))
	},
	{ id: 'about', label: 'About', icon: 'info', href: '/about/' }
];
const flatten = (items: MenuItem[]): MenuItem[] =>
	items.flatMap((item) => [item, ...flatten(item.children ?? [])]);
export function getNavigationTree(url: Pick<URL, 'href' | 'pathname'>): MenuItem[] {
	const mapped = (items: MenuItem[]): MenuItem[] =>
		items.map((item) => ({
			...item,
			href: new URL(resolve('/') + item.href.slice(1), url.href).pathname,
			children: item.children ? mapped(item.children) : undefined
		}));
	return mapped(navigationTree);
}
export function readingNeighbors(url: Pick<URL, 'href' | 'pathname'>) {
	const readingOrder = flatten(
		getNavigationTree(url).filter((item) => item.id === 'start' || item.id === 'docs')
	);
	const index = readingOrder.findIndex((item) => item.href === url.pathname);
	return index < 0 ? {} : { previous: readingOrder[index - 1], next: readingOrder[index + 1] };
}
