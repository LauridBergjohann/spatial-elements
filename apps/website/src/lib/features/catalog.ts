import type { MediaId } from './media';

export const pages = {
	overview: {
		title: 'Features',
		introduction:
			'Explore products as part of a web page. Follow a familiar object as the view changes, from a room to a single detail. Start with readable text, links and images, then add live 3D where the browser supports it.'
	},
	foundations: {
		title: 'Foundations',
		introduction:
			'Spatial Elements brings live 3D into ordinary web pages. Visitors can explore a product with familiar controls, follow links and keep their bearings as the view changes.'
	},
	'content-pages': {
		title: 'Content pages',
		introduction:
			'Combine ordinary Page Sections with spatial sections in any order. A Spatial Object represents one product, such as a mouse. A Spatial Scene brings several objects together on a desk, with a shared camera, lighting and surroundings.'
	},
	'detail-pages': {
		title: 'Detail pages',
		introduction:
			'Keep the product beside its specifications and actions. As you read, the same model can explain a feature, guide a build or help you identify a spare part.'
	}
};
export type FeaturePageId = keyof typeof pages;
export const pagePath = (key: FeaturePageId) =>
	key === 'overview' ? '/features/' : '/features/' + key + '/';

const desk = '/showcase/consumer/',
	hall = '/showcase/industrial/',
	station = hall + 'item-workstation/',
	car = '/showcase/playground/brick-police-maxi/',
	build = car + '#assembly-instructions',
	tool = '/showcase/workbench/zyklop-speed/',
	kit = '/showcase/workbench/kraftform-kompakt/#set-contents',
	solutions = hall + '#example-products';

function topic(title: string, paragraphs: string[], media: MediaId, demo: string, docs: string) {
	return { title, paragraphs, media, demo, docs: '/docs/' + docs };
}

export const features = {
	'shared-stage': topic(
		'One journey across multiple pages',
		[
			'Following a product from a collection to a close-up can be disorienting when every link changes the setting. Spatial Elements keeps a shared 3D scene in place while each page brings the next decision into focus.',
			'A shopper can recognise the same tool case on the workbench, turn it to inspect a socket and go back to compare the rest of the range. Each page still has its own address, so a colleague can open the product directly.'
		],
		'journey',
		'/showcase/',
		'foundations/page-shell/#persistent-layout'
	),
	'adaptive-layout': topic(
		'Made for every screen',
		[
			'A product page has to leave room for both the object and the information that helps someone choose it. Across seven layout sizes, the model can sit above the article on a phone, share the screen on a laptop or stay in view beside an independently scrolling article on an ultrawide display.',
			'The controls adapt too. A phone can use its motion sensor to reveal depth. At a design workstation, a SpaceMouse can move the camera while the other hand selects parts.'
		],
		'layout',
		desk + 'logitech-ergo-k860/',
		'detail-pages/responsive-layout/#ultrawide'
	),
	lighting: topic(
		'Light and dark, right into the scene',
		[
			'A bright workshop behind a dark page can still fill the screen with glare. Spatial Elements lets a theme carry through from HTML text and panels to the lighting, surfaces and surroundings of the 3D scene.',
			'For a catalogue that people use in daylight and after dark, both views can keep the product easy to read. A task light can pick out the worktop as the rest of the hall grows dim.'
		],
		'lighting',
		station,
		'reference/types/#stage-panel-theme'
	),
	'material-surfaces': topic(
		'Materials down to the finest detail',
		[
			'A panel over a moving product has two jobs. It needs to keep the text legible and leave enough of the scene visible to make sense of what lies behind it.',
			'Frosted panels soften busy details. Glass adds reflections and bends the view along the edge through refraction. Designers can set these finishes through the theme, or choose a solid surface for a denser interface.'
		],
		'surfaces',
		'/showcase/exclusive/chronograph/',
		'reference/types/#stage-panel-theme'
	),
	'mouse-hover': topic(
		'Mouse hover',
		[
			'A small shift in perspective can tell a visitor that a product is interactive before they click. On a collection page, the camera follows the pointer gently and an outline identifies the product that a click will open.'
		],
		'hover',
		desk,
		'sections/hero/#highlight'
	),
	'device-motion': topic(
		'Device orientation',
		[
			'Touchscreens have no pointer hovering over the page. A slight tilt can give the same sense of depth by showing objects moving against their surroundings. This works particularly well in a room where products sit at different distances.',
			'The effect needs a motion sensor, a secure connection and browser permission. It respects reduced motion preferences.'
		],
		'tilt',
		desk,
		'interaction/orientation/#automatic-access'
	),
	touchscreen: topic(
		'Touchscreen',
		[
			'To examine a small detail, spread two fingers around it. The midpoint between them anchors the zoom, so the part you picked stays in reach. Move both fingers together to pan across a larger assembly.',
			'On product cards and in the hero, a horizontal swipe starts a turn. A vertical swipe keeps scrolling the page.'
		],
		'gestures',
		tool,
		'detail-pages/media/#gesture-ownership'
	),
	trackpad: topic(
		'Multitouch trackpad',
		[
			'On a laptop, place the pointer over the detail you want to inspect and spread two fingers on a compatible trackpad. Pinch them together to pull back. You can move between reading and inspecting without changing tools or zooming the entire page.'
		],
		'trackpad',
		tool,
		'detail-pages/media/#gesture-ownership'
	),
	'mouse-keyboard': topic(
		'Mouse and keyboard',
		[
			'The wheel normally scrolls the article. Hold Ctrl or Command while turning it to zoom toward the pointer instead. This lets you inspect a fitting precisely while keeping the surrounding instructions close at hand. Drag to rotate, or use the right button to pan once zoomed in.'
		],
		'wheel',
		tool,
		'detail-pages/media/#gesture-ownership'
	),
	'space-mouse': topic(
		'SpaceMouse',
		[
			'A 3Dconnexion SpaceMouse is a controller for moving through 3D space. Its spring-loaded cap senses pushes, pulls and twists along six axes. One hand can guide the view while the other selects a component with a regular mouse.',
			'In a supported detail view, move the cap to approach a joint or pull back to see the whole assembly. Connecting requires a compatible device, its running driver service and permission to connect locally.'
		],
		'controller',
		station,
		'interaction/help/#detail-page-interaction-help'
	),
	'accessible-baseline': topic(
		'Progressive enhancement',
		[
			'Progressive enhancement starts with a working HTML page. Product information, images, links and downloads are available even if JavaScript never runs. That makes a catalogue useful on older hardware and on restricted browsers.',
			'JavaScript adds controls such as the image gallery. When WebGPU is available, a live model can take the place of the product image. The essential information stays on the page in every case.'
		],
		'baseline',
		'/showcase/workbench/winkelschluessel/',
		'detail-pages/accessibility/#posters'
	),
	accessibility: topic(
		'Accessibility',
		[
			'A screen reader cannot identify a product from pixels drawn by WebGPU alone. Spatial Elements pairs the scene with named HTML links, buttons and lists so people can reach products and choose parts by keyboard or with assistive technology.',
			'Native links keep familiar browser actions available. Open a product in a new tab to compare it without losing your place in the carousel. Buttons handle actions such as changing the selection.'
		],
		'context',
		solutions,
		'advanced/navigation/#shared-elements'
	),
	'part-outlines': topic(
		'Outlines and hidden parts',
		[
			'In a crowded assembly, a part may be mostly hidden from the current angle. An outline traces its full shape and uses a quieter line where another surface blocks the view. The contrast adapts as the background changes.',
			'Point to a component or focus its row for a preview. Selecting it adds a tint and keeps it marked while you rotate the model. A parts list can even reach components that are completely out of sight.'
		],
		'outlines',
		station + '#components',
		'detail-pages/spatial-sections/#inspection'
	),

	'room-hero': topic(
		'Spatial hero',
		[
			'A spatial hero is an interactive scene at the top of a collection. Showing products together gives visitors a sense of scale that separate catalogue photos rarely convey. A planner can judge how a shelf fits beside a workstation before opening either product.',
			'The scene can fill the screen or leave the next section in view. Products can move closer together on a narrow phone. A poster holds their place while the scene loads.'
		],
		'desk',
		hall,
		'sections/hero/#height'
	),
	'model-hints': topic(
		'Discover interactive products',
		[
			'A realistic scene can look like a photograph. A brief sweep of light traces the products that visitors can open, helping them find a starting point without a permanent label on every object.',
			'Pointer and keyboard focus then identify individual links. The opening scan is optional and can be skipped when someone scrolls or prefers reduced motion.'
		],
		'scan',
		desk,
		'sections/hero/#highlight'
	),
	'compact-hero': topic(
		'Compact scroll header',
		[
			'A large scene helps visitors recognise a collection but leaves little room for reading. A compact scroll header shrinks the hero as the article comes into view. It keeps a visual landmark and a shortcut back to the products.',
			'The compact header can use the scene’s poster when live rendering is unavailable. Without JavaScript the poster scrolls away with the page.'
		],
		'compact-header',
		hall,
		'sections/hero/#fallback'
	),
	'comparison-rail': topic(
		'Interactive product carousel',
		[
			'A product carousel gives one option enough space for its key specifications and action while keeping alternatives close by. It works well for a short range of related models where visitors want to compare one decision at a time.',
			'Choose the starting product and let visitors move through the range by dragging, swiping, scrolling sideways or using the arrow keys on a selector. Without live rendering, a scrollable strip of images still links to the products.'
		],
		'comparison-rail',
		solutions,
		'sections/carousel/#selection'
	),
	'product-grid': topic(
		'Spatial product cards',
		[
			'Spatial product cards let visitors turn individual products without leaving the catalogue. When several fittings look alike from the front, checking the side or back can rule out the wrong one before opening a page.',
			'The grid keeps the columns, descriptions and links of a Page Sections card grid. Images stand in for live models on browsers without WebGPU.'
		],
		'cards',
		hall + '#item-products',
		'sections/card-grid/#settings'
	),
	'scene-cards': topic(
		'Scene cards',
		[
			'A scene card previews an entire collection in its setting. It helps customers choose a category by recognising a task or a place, even if they do not know the product names.',
			'A card can share the room with the collection it links to. Theme-specific posters keep the view consistent while the interactive scene loads.'
		],
		'scenes',
		'/showcase/',
		'sections/hero/#reusable-scenes'
	),
	'room-flight': topic(
		'From collection to detail',
		[
			'A continuous camera move connects a product in a collection with its detail page. Visitors can see which item they opened and where to find it again when they go back. This helps when similar products sit close together.',
			'The pages share the product, its placement and its surroundings. A visible card or carousel can also provide the starting view. Direct links and reduced motion preferences can take the visitor straight to the destination.'
		],
		'room-flight',
		desk,
		'advanced/transitions/#hero-and-compact-destinations'
	),

	'media-switch': topic(
		'Media rail and views',
		[
			'A 3D view explains shape, a photo shows a finish and a drawing answers precise questions about fit. The media rail puts those views in one place so readers can check a measurement without leaving the product.',
			'Each view can use its own framing. A photo can fill the available space while a technical drawing keeps every dimension visible.'
		],
		'rail-switch',
		station,
		'detail-pages/media/#a-shared-fit-separate-media-lifetimes'
	),
	'focus-zoom': topic(
		'Zoom and adaptive controls',
		[
			'Controls can obscure the very detail someone wants to inspect. Zooming in moves panels to the edge of the screen and gives the model the space it needs. This makes small mechanisms and markings easier to examine.',
			'Turn the product or pan across it while zoomed in. Zoom out or select the minimap to bring the surrounding information back.'
		],
		'adaptive-minimap',
		tool,
		'reference/detail-layout/#zoom-and-fullscreen'
	),
	'adaptive-minimap': topic(
		'Interactive minimap',
		[
			'A close-up can make it hard to tell which part of a larger assembly you are looking at. The minimap shows the whole model and marks the area currently in view. Selecting it restores the full view.',
			'The preview can move from the media rail to the scroll header. In an ultrawide parts list or build it can stay out of the way until you zoom in.'
		],
		'states',
		tool,
		'reference/detail-layout/#docking-while-reading'
	),
	'guided-features': topic(
		'Guided product features',
		[
			'A guided feature pairs an explanation with a camera position. As readers scroll, the model turns and moves closer to the relevant detail. A small release button is easier to locate when the instructions show it from the angle needed to use it.',
			'A line can point to an exact spot. Add photographs or video beside the model to explain how the mechanism works.'
		],
		'guided-features',
		tool + '#zyklop-kugelarretierung',
		'detail-pages/spatial-sections/#features'
	),
	'guided-build': topic(
		'Interactive assembly instructions',
		[
			'Interactive assembly instructions divide a complex product into steps. Each step pairs the required parts and quantities with their position on a model you can rotate. This helps builders check orientation before fitting a piece.',
			'Part focus mutes earlier pieces so the new ones stand out. Builders can select a part, move between steps or return to the completed model and download the manual.'
		],
		'guided-build',
		build,
		'detail-pages/spatial-sections/#assembly'
	),
	'build-return': topic(
		'Leave and resume a build',
		[
			'A builder may need to check the parts list halfway through a job. The assembly section remembers the current step while the page stays open, so a detour does not mean finding the step again.',
			'As the reader moves into inspection, a gradual reveal replaces the partial build with the complete product. Returning restores the earlier view. Reloading starts a fresh visit.'
		],
		'build-return',
		build,
		'detail-pages/spatial-sections/#assembly'
	),
	'part-history': topic(
		'Find a part’s assembly step',
		[
			'If a component looks out of place, select it on the assembled model to find the step where it was fitted. This saves searching a long manual and helps distinguish identical pieces installed at different stages.',
			'The same link works from the completed overview. Pointing to a connected part previews its name and step before you leave your current position.'
		],
		'part-history',
		build,
		'detail-pages/spatial-sections/#assembly'
	),
	'linked-inventory': topic(
		'Parts and connections',
		[
			'An inspection list connects part names and specifications to locations on the model. A technician can identify an unfamiliar connector by pointing to it, or start with a part number and find where it belongs.',
			'Search by name or function, sort by quantity and select a row to keep matching parts highlighted. The model also lets you select an individual component from a group.'
		],
		'linked-inventory',
		kit,
		'detail-pages/spatial-sections/#inspection'
	),
	'section-fullscreen': topic(
		'Fullscreen exploration',
		[
			'Fullscreen gives a build or inspection more room while keeping the relevant controls next to the model. It is useful when comparing a long list with a crowded assembly on a small screen.',
			'The layout can stack the panel below the model in portrait orientation. Returning to the article preserves the current step, filter or selection.'
		],
		'fullscreen',
		kit,
		'interaction/help/#detail-page-view-switch'
	)
};
export type FeatureId = keyof typeof features;
export const groups = [
	{
		id: 'live-interaction',
		title: 'A scene that responds to you',
		introduction:
			'A photograph captures one viewpoint. Rendering the scene live on the visitor’s device lets the camera respond to the smallest movement. A pointer on a desktop or a tilt on a phone can invite someone to explore.',
		items: ['mouse-hover', 'device-motion']
	},
	{
		id: 'input-ownership',
		title: 'Multiple devices, multiple inputs',
		introduction:
			'A technician on the shop floor and a designer at a desk may need the same close-up. Each can use the controls already at hand.',
		items: ['touchscreen', 'trackpad', 'mouse-keyboard', 'space-mouse']
	},
	{
		id: 'made-for-everyone',
		title: 'Made for everyone',
		introduction:
			'People should be able to research a product on an older computer and navigate it with assistive technology. Building the page around accessible content gives people with disabilities more ways to explore it.',
		items: ['accessible-baseline', 'accessibility']
	}
] as const satisfies readonly {
	id: string;
	title: string;
	introduction: string;
	items: readonly FeatureId[];
}[];
export const highlights = {
	'room-flight': [
		'Seamless page transitions',
		'A shared scene connects a collection with a product page, helping visitors recognise an item and find it again when they return.'
	],
	'focus-zoom': [
		'Zoom and minimap',
		'Close inspection needs space. Zooming moves the surrounding panels aside. A miniature view shows where you are on the product. Select it to return to the full view.'
	],
	'material-surfaces': [
		'Glass and frosted panels',
		'Panel finishes balance legibility with a sense of depth. Choose soft diffusion or refracted edges to suit the setting and the amount of text.'
	],
	'comparison-rail': [
		'Interactive product carousel',
		'A carousel keeps related products together and gives each selection room for a summary and a direct link.'
	],
	'build-return': [
		'Assembly progress',
		'Assembly instructions keep your place while you check a parts list, so you can resume a build without searching for the right step.'
	],
	'accessible-baseline': [
		'Progressive enhancement',
		'HTML keeps product details and links available on older devices. Browsers with JavaScript and WebGPU can add an interactive view.'
	]
};
export const foundationTopics = [
	'shared-stage',
	'adaptive-layout',
	'lighting',
	'material-surfaces'
] as const satisfies readonly FeatureId[];
export const order = {
	overview: [
		'room-flight',
		'focus-zoom',
		'material-surfaces',
		'comparison-rail',
		'build-return',
		'accessible-baseline'
	],
	foundations: [...foundationTopics, ...groups.flatMap((group) => [...group.items] as FeatureId[])],
	'content-pages': [
		'room-hero',
		'model-hints',
		'compact-hero',
		'comparison-rail',
		'product-grid',
		'scene-cards',
		'room-flight'
	],
	'detail-pages': [
		'media-switch',
		'focus-zoom',
		'adaptive-minimap',
		'guided-features',
		'guided-build',
		'build-return',
		'part-history',
		'linked-inventory',
		'part-outlines',
		'section-fullscreen'
	]
} satisfies Record<FeaturePageId, FeatureId[]> & { overview: (keyof typeof highlights)[] };
export const chapters = ['foundations', 'content-pages', 'detail-pages'] as const;
export function featurePath(id: FeatureId) {
	const chapter = chapters.find((key) => (order[key] as FeatureId[]).includes(id))!;
	return pagePath(chapter) + '#' + id;
}
export const featureSearch = (['overview', ...chapters] as const).flatMap((key) => [
	{
		title: pages[key].title,
		href: pagePath(key),
		group: 'Features',
		description: pages[key].introduction
	},
	...(key === 'foundations'
		? groups.map((g) => ({
				title: g.title,
				href: pagePath(key) + '#' + g.id,
				group: 'Features',
				description: g.introduction
			}))
		: []),
	...(key === 'overview'
		? []
		: order[key].map((id) => ({
				title: features[id].title,
				href: featurePath(id),
				group: 'Features',
				description: features[id].paragraphs[0]
			})))
]);
