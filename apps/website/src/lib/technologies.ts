/** Technology cards shared with the Page Sections website, with this project's links. */
export const technologies = [
	{
		id: 'page-sections',
		title: 'Page Sections',
		description: 'Layouts and interface components',
		href: 'https://page-sections.bergjohann.com/'
	},
	{
		id: 'threejs',
		title: 'three.js',
		description: '3D rendering with WebGPU',
		href: 'https://threejs.org/',
		monochrome: true
	},
	{
		id: 'npm',
		title: 'npm',
		description: 'Install Spatial Elements',
		href: 'https://www.npmjs.com/package/@spatial-elements/sveltekit'
	},
	{
		id: 'github',
		title: 'GitHub',
		description: 'Explore the source code',
		href: 'https://github.com/LauridBergjohann/spatial-elements',
		monochrome: true
	},
	{
		id: 'vercel',
		title: 'Vercel',
		description: 'Website hosting',
		href: 'https://vercel.com/',
		monochrome: true
	},
	{
		id: 'svelte',
		title: 'Svelte',
		description: 'Component framework',
		href: 'https://svelte.dev/'
	},
	{
		id: 'bergjohann',
		title: 'Laurid Bergjohann',
		description: 'Creator of Spatial Elements',
		href: 'https://bergjohann.com/'
	},
	{
		id: 'vscode',
		title: 'VS Code',
		description: 'Code editor',
		href: 'https://code.visualstudio.com/'
	},
	{
		id: 'codex',
		title: 'Codex',
		description: 'AI-assisted development',
		href: 'https://chatgpt.com/codex',
		monochrome: true
	}
].map(({ monochrome, ...item }) => ({
	...item,
	icon: item.id,
	image: {
		src: `/technology/${item.id}.svg`,
		srcDark: monochrome ? `/technology/${item.id}-dark.svg` : undefined,
		alt: '',
		width: 128,
		height: 128
	}
}));
