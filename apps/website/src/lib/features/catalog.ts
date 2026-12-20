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
			'A content page brings a collection of products or stories together. Use it for a portfolio, a campaign landing page or a product list where visitors can compare options before opening a detail page.'
	},
	'detail-pages': {
		title: 'Detail pages',
		introduction:
			'A detail page starts with an interactive overview of one product. The article below combines text, images and video with 3D views that show how a feature works, how to assemble the product or where to find a replacement part.'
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

const demo = (href: string, label: string) => ({ href, label, kind: 'demo' as const });
const doc = (path: string, label: string) => ({
	href: '/docs/' + path,
	label,
	kind: 'doc' as const
});
type Example = ReturnType<typeof demo>;
type Reference = ReturnType<typeof doc>;
function topic(
	title: string,
	paragraphs: string[],
	media: MediaId,
	...links: [Example, ...(Example | Reference)[]]
) {
	return { title, paragraphs, media, links };
}

export const features = {
	'shared-stage': topic(
		'One journey across multiple pages',
		[
			'Following a product from a collection to a close-up can be disorienting when every link changes the setting. Spatial Elements keeps a shared 3D scene in place while each page brings the next decision into focus.',
			'A shopper can recognise the same tool case on the workbench, turn it to inspect a socket and go back to compare the rest of the range. Each page still has its own address, so a colleague can open the product directly.'
		],
		'journey',
		demo('/showcase/', 'Start in the showcase'),
		demo('/showcase/workbench/', 'Visit the workbench'),
		doc('foundations/page-shell/#persistent-layout', 'Keep a scene across pages')
	),
	'adaptive-layout': topic(
		'Made for every screen',
		[
			'A product page has to leave room for both the object and the information that helps someone choose it. Across seven layout sizes, the model can sit above the article on a phone, share the screen on a laptop or stay in view beside an independently scrolling article on an ultrawide display.',
			'The controls adapt too. A phone can use its motion sensor to reveal depth. At a design workstation, a SpaceMouse can move the camera while the other hand selects parts.'
		],
		'layout',
		demo(desk + 'logitech-ergo-k860/', 'Try the keyboard example'),
		doc('detail-pages/responsive-layout/#ultrawide', 'Plan an ultrawide product page')
	),
	lighting: topic(
		'Light and dark, right into the scene',
		[
			'A bright workshop behind a dark page can still fill the screen with glare. Spatial Elements lets a theme carry through from HTML text and panels to the lighting, surfaces and surroundings of the 3D scene.',
			'For a catalogue that people use in daylight and after dark, both views can keep the product easy to read. A task light can pick out the worktop as the rest of the hall grows dim.'
		],
		'lighting',
		demo(station, 'Switch themes at the workstation'),
		doc('reference/types/#stage-panel-theme', 'Explore the panel theme options'),
		doc('interaction/themes/#define-two-palettes', 'Define light and dark palettes')
	),
	'material-surfaces': topic(
		'Materials down to the finest detail',
		[
			'A panel over a moving product has two jobs. It needs to keep the text legible and leave enough of the scene visible to make sense of what lies behind it.',
			'Frosted panels soften busy details. Glass adds reflections and bends the view along the edge through refraction. Designers can set these finishes through the theme, or choose a solid surface for a denser interface.'
		],
		'surfaces',
		demo('/showcase/exclusive/chronograph/', 'Explore the watch in glass panels'),
		doc('reference/types/#stage-panel-theme', 'Compare panel material settings'),
		doc('interaction/themes/#compare-themes', 'Compare complete themes')
	),
	'mouse-hover': topic(
		'Mouse hover',
		[
			'A small shift in perspective can tell a visitor that a product is interactive before they click. On a collection page, the camera follows the pointer gently and an outline identifies the product that a click will open.'
		],
		'hover',
		demo(desk, 'Move over the home office desk'),
		doc('sections/hero/#highlight', 'Set up hover highlights')
	),
	'device-motion': topic(
		'Device orientation',
		[
			'Touchscreens have no pointer hovering over the page. A slight tilt can give the same sense of depth by showing objects moving against their surroundings. This works particularly well in a room where products sit at different distances.',
			'The effect needs a motion sensor, a secure connection and browser permission. It respects reduced motion preferences.'
		],
		'tilt',
		demo(desk, 'Tilt your phone over the desk'),
		doc('interaction/orientation/#automatic-access', 'Learn when motion sensors are available')
	),
	touchscreen: topic(
		'Touchscreen',
		[
			'To examine a small detail, spread two fingers around it. The midpoint between them anchors the zoom, so the part you picked stays in reach. Move both fingers together to pan across a larger assembly.',
			'On product cards and in the hero, a horizontal swipe starts a turn. A vertical swipe keeps scrolling the page.'
		],
		'gestures',
		demo(tool, 'Pinch to zoom on the ratchet'),
		doc('detail-pages/media/#gesture-ownership', 'Handle touch gestures and page scrolling')
	),
	trackpad: topic(
		'Multitouch trackpad',
		[
			'On a laptop, place the pointer over the detail you want to inspect and spread two fingers on a compatible trackpad. Pinch them together to pull back. You can move between reading and inspecting without changing tools or zooming the entire page.'
		],
		'trackpad',
		demo(tool, 'Zoom with a trackpad on the ratchet'),
		doc('detail-pages/media/#gesture-ownership', 'See how zoom and scrolling work together')
	),
	'mouse-keyboard': topic(
		'Mouse and keyboard',
		[
			'The wheel normally scrolls the article. Hold Ctrl or Command while turning it to zoom toward the pointer instead. This lets you inspect a fitting precisely while keeping the surrounding instructions close at hand. Drag to rotate, or use the right button to pan once zoomed in.'
		],
		'wheel',
		demo(tool, 'Try Ctrl + wheel on the ratchet'),
		doc('detail-pages/media/#gesture-ownership', 'See which gestures control the model')
	),
	'space-mouse': topic(
		'SpaceMouse',
		[
			'A 3Dconnexion SpaceMouse is a controller for moving through 3D space. Its spring-loaded cap senses pushes, pulls and twists along six axes. One hand can guide the view while the other selects a component with a regular mouse.',
			'In a supported detail view, move the cap to approach a joint or pull back to see the whole assembly. Connecting requires a compatible device, its running driver service and permission to connect locally.'
		],
		'controller',
		demo(station, 'Navigate the workstation in 3D'),
		doc('interaction/help/#detail-page-interaction-help', 'Add help for 3D controls')
	),
	'accessible-baseline': topic(
		'Progressive enhancement',
		[
			'Progressive enhancement starts with a working HTML page. Product information, images, links and downloads are available even if JavaScript never runs. That makes a catalogue useful on older hardware and on restricted browsers.',
			'JavaScript adds controls such as the image gallery. When WebGPU is available, a live model can take the place of the product image. The essential information stays on the page in every case.'
		],
		'baseline',
		demo('/showcase/workbench/winkelschluessel/', 'Open the hex key set'),
		doc('detail-pages/accessibility/#posters', 'Provide a fallback without WebGPU')
	),
	accessibility: topic(
		'Accessibility',
		[
			'A screen reader cannot identify a product from pixels drawn by WebGPU alone. Spatial Elements pairs the scene with named HTML links, buttons and lists so people can reach products and choose parts by keyboard or with assistive technology.',
			'Native links keep familiar browser actions available. Open a product in a new tab to compare it without losing your place in the carousel. Buttons handle actions such as changing the selection.'
		],
		'context',
		demo(solutions, 'Navigate the carousel by keyboard'),
		doc('advanced/navigation/#shared-elements', 'Link products across pages'),
		doc('detail-pages/accessibility/#input', 'Check keyboard and touch access')
	),
	'part-outlines': topic(
		'Outlines and hidden parts',
		[
			'In a crowded assembly, a part may be mostly hidden from the current angle. An outline traces its full shape and uses a quieter line where another surface blocks the view. The contrast adapts as the background changes.',
			'Point to a component or focus its row for a preview. Selecting it adds a tint and keeps it marked while you rotate the model. A parts list can even reach components that are completely out of sight.'
		],
		'part-outlines',
		demo(car + '#parts-list', 'Find the tow hitch on the police car'),
		doc('detail-pages/spatial-sections/#inspection', 'Connect a parts list to the model')
	),

	composition: topic(
		'Page Sections',
		[
			'Every section from Page Sections works on a Spatial Content Page. A section is a building block with a specific job. A heading introduces a range, an image and text explain what sets it apart, and a comparison lets readers judge two finishes side by side.',
			'Mix these blocks with interactive 3D sections in the same layout. They share the page’s spacing, typography and theme.'
		],
		'section-layouts',
		demo('https://page-sections.bergjohann.com/sections/', 'Browse all Page Sections'),
		doc('sections/composition/', 'Compose a content page')
	),
	'hero-interaction': topic(
		'Explore the scene from different angles',
		[
			'Light, shadows and the surrounding space help visitors judge scale and distance. A keyboard in front of a monitor, for example, gives a sense of how much desk space is left.',
			'Move the pointer across the scene or tilt a phone with motion access enabled to see a subtle change in perspective. Drag with a mouse or start a horizontal swipe on a touchscreen to turn the view.'
		],
		'hover',
		demo(desk, 'Look around the home office'),
		demo(hall, 'Explore the industrial hall'),
		doc('sections/hero/#environment', 'Set up lighting and surroundings')
	),
	'model-hints': topic(
		'Discover interactive products',
		[
			'Place individual Spatial Objects in the scene to give each product its own link. Selecting the watch opens its detail page, while the display plinth remains part of the setting.',
			'A brief sweep of light reveals the selectable products when the scene opens. Use the scan button to repeat it. Hovering over a product outlines its shape and shows its name.'
		],
		'scan',
		demo('/showcase/exclusive/', 'Find the watch and fragrance'),
		doc('sections/hero/#highlight', 'Configure product highlights')
	),
	'compact-hero': topic(
		'Compact scroll header',
		[
			'A large scene helps visitors recognise a collection but leaves little room for reading. A compact scroll header shrinks the hero as the article comes into view. It keeps a visual landmark and a shortcut back to the products.',
			'The compact header can use the scene’s poster when live rendering is unavailable. Without JavaScript the poster scrolls away with the page.'
		],
		'compact-header',
		demo(hall, 'Scroll through the industrial collection'),
		doc('sections/hero/#fallback', 'Plan a fallback for the hero')
	),
	'comparison-rail': topic(
		'Spatial Carousel Section',
		[
			'A product carousel gives one option enough space for its key specifications and action while keeping alternatives close by. It works well for a short range of related models where visitors want to compare one decision at a time.',
			'Choose the starting product and let visitors move through the range by dragging, swiping, scrolling sideways or using the arrow keys on a selector. Without live rendering, a scrollable strip of images still links to the products.'
		],
		'comparison-rail',
		demo(solutions, 'Compare industrial solutions'),
		doc('sections/carousel/#selection', 'Configure carousel selection')
	),
	'product-grid': topic(
		'Product cards',
		[
			'Spatial product cards let visitors turn individual products without leaving the catalogue. When several fittings look alike from the front, checking the side or back can rule out the wrong one before opening a page.',
			'The grid keeps the columns, descriptions and links of a Page Sections card grid. Images stand in for live models on browsers without WebGPU.'
		],
		'cards',
		demo(hall + '#item-products', 'Rotate a profile in its card'),
		doc('sections/card-grid/#settings', 'Configure a grid of product cards')
	),
	'scene-cards': topic(
		'Scene cards',
		[
			'A scene card previews an entire collection in its setting. It helps customers choose a category by recognising a task or a place, even if they do not know the product names.',
			'A card can share the room with the collection it links to. Theme-specific posters keep the view consistent while the interactive scene loads.'
		],
		'scenes',
		demo('/showcase/', 'Explore the collection cards'),
		doc('sections/hero/#reusable-scenes', 'Reuse a scene across sections')
	),
	'room-flight': topic(
		'From collection to detail',
		[
			'A continuous camera move connects a product in a collection with its detail page. Visitors can see which item they opened and where to find it again when they go back. This helps when similar products sit close together.',
			'The pages share the product, its placement and its surroundings. A visible card or carousel can also provide the starting view. Direct links and reduced motion preferences can take the visitor straight to the destination.'
		],
		'room-flight',
		demo(desk, 'Open the mouse from the desk'),
		doc('advanced/transitions/#hero-and-compact-destinations', 'Set up transitions from a hero')
	),

	'media-switch': topic(
		'Media rail and views',
		[
			'A 3D view reveals the shape of a tool. A photo shows how it fits in the hand, and a video can explain a moving mechanism. The media rail lets visitors switch between them while keeping the product details and actions in view.',
			'Each view can use its own framing. A photo can fill the available space while a technical drawing keeps every dimension visible.'
		],
		'rail-switch',
		demo(tool, 'Browse the ratchet views'),
		doc(
			'detail-pages/media/#a-shared-fit-separate-media-lifetimes',
			'Fit images and models in one view'
		),
		doc('detail-pages/media/#choose-media', 'Add media to a product')
	),
	properties: topic(
		'Properties panel',
		[
			'The properties panel puts the essentials beside the object. A shopper can check the price, choose a quantity and take the next step. For equipment, the same space can hold key specifications and a link to the manufacturer.',
			'The carousel uses the same panel. A visitor who changes the quantity there can open the product, check the total and adjust the order without starting again.'
		],
		'properties',
		demo('/showcase/workbench/#new-products', 'Choose a quantity in the tool carousel'),
		doc('detail-pages/summaries/#ownership-and-transition-boundaries', 'Share a panel across views')
	),
	'focus-zoom': topic(
		'Zoom and adaptive controls',
		[
			'Controls can obscure the very detail someone wants to inspect. Zooming in moves panels to the edge of the screen and gives the model the space it needs. This makes small mechanisms and markings easier to examine.',
			'Turn the product or pan across it while zoomed in. Zoom out or select the minimap to bring the surrounding information back.'
		],
		'adaptive-minimap',
		demo(tool, 'Zoom in on the ratchet head'),
		doc('reference/detail-layout/#zoom-and-fullscreen', 'Adapt the layout when zooming')
	),
	'adaptive-minimap': topic(
		'Interactive minimap',
		[
			'A close-up can make it hard to tell which part of a larger assembly you are looking at. The minimap keeps the whole model in sight and marks the area you are examining.',
			'As you pan, the frame moves with you. Hover over the minimap to see the model without the frame, or click it to return to the whole product.'
		],
		'watch-map',
		demo('/showcase/exclusive/chronograph/', 'Inspect the crown of the chronograph'),
		doc('reference/detail-layout/#docking-while-reading', 'Place controls while reading')
	),
	docking: topic(
		'Submenu and scroll header',
		[
			'Long product pages can separate a buying decision from the controls needed to act on it. As the overview scrolls away, a compact header brings the product name, quantity, price and main action back into reach.',
			'Spatial Elements builds the submenu automatically from the page content. As it reaches the header, its upper corners straighten and the two join together. Readers can jump to a section or return to the overview from there.'
		],
		'docking',
		demo('/showcase/exclusive/chronograph/', 'Scroll through the chronograph details'),
		doc('reference/detail-layout/#docking-while-reading', 'Explore the docking behaviour')
	),
	'guided-features': topic(
		'Spatial Feature Sections',
		[
			'A guided feature pairs an explanation with a camera position. As readers scroll, the model turns and moves closer to the relevant detail. A small release button is easier to locate when the instructions show it from the angle needed to use it.',
			'A line can point to an exact spot. Add photographs or video beside the model to explain how the mechanism works.'
		],
		'guided-features',
		demo(tool + '#zyklop-kugelarretierung', 'Explore the ratchet locking mechanism'),
		doc('detail-pages/spatial-sections/#features', 'Connect features to camera positions')
	),
	'guided-build': topic(
		'Step by step',
		[
			'Start with the finished product or go straight to the first step. Each step lists the pieces and quantities you need. Select a piece to see where it goes, then turn the model to check its orientation.',
			'Use Previous and Next to work at your own pace. The slider lets you skip ahead or go back to check an earlier step.'
		],
		'guided-build',
		demo(build, 'Build the police car'),
		demo(station + '#assembly-instructions', 'Assemble the workstation'),
		doc('detail-pages/spatial-sections/#assembly', 'Create assembly instructions')
	),
	'part-focus': topic(
		'Focus on new parts',
		[
			'It can be hard to spot a small addition among dozens of similar pieces. Switch on Focus on new parts to soften the pieces already in place while the new ones keep their full colour.',
			'Switch it off to check how the new pieces fit against the finished surfaces. You can compare both views without leaving the current step.'
		],
		'part-focus',
		demo(build, 'Toggle part focus on the police car'),
		doc('detail-pages/spatial-sections/#assembly', 'Set up the assembly controls')
	),
	'build-return': topic(
		'Leave and resume a build',
		[
			'A builder may need to check the parts list halfway through a job. The assembly section remembers the current step while the page stays open, so a detour does not mean finding the step again.',
			'As the reader moves into inspection, a gradual reveal replaces the partial build with the complete product. Returning restores the earlier view. Reloading starts a fresh visit.'
		],
		'build-return',
		demo(build, 'Pause and resume the police car build'),
		doc('detail-pages/spatial-sections/#assembly', 'Organise a build into steps')
	),
	'part-history': topic(
		'Find a part’s assembly step',
		[
			'If a component looks out of place, select it on the assembled model to find the step where it was fitted. This saves searching a long manual and helps distinguish identical pieces installed at different stages.',
			'The same link works from the completed overview. Pointing to a connected part previews its name and step before you leave your current position.'
		],
		'part-history',
		demo(build, 'Trace a brick to its step'),
		doc('detail-pages/spatial-sections/#assembly', 'Assign parts to assembly steps')
	),
	'linked-inventory': topic(
		'From connections to part lists',
		[
			'A tool case needs an inventory, a workstation needs a component list and a controller needs a wiring reference. Each list can show the information that matters for that product, from socket sizes to terminal numbers.',
			'Select a tool in the case to find its name in the list. Start with a row to locate a component or a group of terminals, then turn the model to see how to reach it.'
		],
		'linked-inventory',
		demo(kit, 'Inspect the tool case contents'),
		demo(station + '#components', 'Find a workstation component'),
		demo(hall + 'wurm-fkp003/#connections', 'Locate the FKP003 terminals'),
		doc('detail-pages/spatial-sections/#inspection', 'Set up a linked parts list')
	),
	'section-fullscreen': topic(
		'Fullscreen exploration',
		[
			'Fullscreen gives a build or inspection more room while keeping the relevant controls next to the model. It is useful when comparing a long list with a crowded assembly on a small screen.',
			'The layout can stack the panel below the model in portrait orientation. Returning to the article preserves the current step, filter or selection.'
		],
		'fullscreen',
		demo(kit, 'Open the tool case in fullscreen'),
		doc('interaction/help/#detail-page-view-switch', 'Configure the view switch')
	)
};
export type FeatureId = keyof typeof features;
// Section links follow the visible headings, independently of recording and catalogue keys.
export function headingAnchor(title: string) {
	return title
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}
export const overviewGroup = {
	id: 'product-overview',
	title: 'Product overview',
	introduction:
		'The overview gives visitors a first look at the product. They can turn the 3D model, use the media rail to browse other angles and real-world examples, or check key information and actions in the properties panel.',
	items: ['media-switch', 'properties', 'focus-zoom', 'adaptive-minimap']
} as const;
export const assemblyGroup = {
	id: 'spatial-assembly-section',
	title: 'Spatial Assembly Section',
	introduction:
		'A Spatial Assembly Section shows how an object comes together. The parts list and model change together as you move through the instructions, so you can check each connection before the next piece covers it.',
	items: ['guided-build', 'part-focus', 'part-history', 'build-return']
} as const;
export const inspectionGroup = {
	id: 'spatial-inspection-section',
	title: 'Spatial Inspection Section',
	introduction:
		'A Spatial Inspection Section connects a searchable list to the parts of a 3D model. It helps someone identify an unfamiliar part by sight or locate a known part by name, even when it sits behind another component.',
	items: ['linked-inventory', 'part-outlines', 'section-fullscreen']
} as const;
export const heroGroup = {
	id: 'room-hero',
	title: 'Spatial Hero Section',
	introduction:
		'A Spatial Hero gives visitors a first look at a collection in a shared 3D setting. It can only appear at the beginning of a content page. Use it when seeing products together explains how they fit into a space or work as a set.',
	items: ['hero-interaction', 'model-hints', 'compact-hero']
} as const;
export const cardGroup = {
	id: 'spatial-card-grid',
	title: 'Spatial Card Grid Section',
	introduction:
		'The SpatialCardGridSection adds a third dimension to the CardGridSection from Page Sections. Each card can hold a product to turn in place or a whole scene to explore.',
	items: ['product-grid', 'scene-cards']
} as const;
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
	'content-pages': ['composition', ...heroGroup.items, 'comparison-rail', ...cardGroup.items],
	'detail-pages': [
		...overviewGroup.items,
		'docking',
		'guided-features',
		...assemblyGroup.items,
		...inspectionGroup.items
	]
} satisfies Record<FeaturePageId, FeatureId[]> & { overview: (keyof typeof highlights)[] };
export const chapters = ['foundations', 'content-pages', 'detail-pages'] as const;
export function featurePath(id: FeatureId): string {
	if (id === 'room-flight') return featurePath('shared-stage');
	const chapter = chapters.find((key) => (order[key] as FeatureId[]).includes(id))!;
	return pagePath(chapter) + '#' + headingAnchor(features[id].title);
}
export const featureSearch = (['overview', ...chapters] as const).flatMap((key) => [
	{
		title: pages[key].title,
		href: pagePath(key),
		group: 'Features',
		description: pages[key].introduction
	},
	...(key === 'foundations'
		? groups
		: key === 'content-pages'
			? [heroGroup, cardGroup]
			: key === 'detail-pages'
				? [overviewGroup, assemblyGroup, inspectionGroup]
				: []
	).map((g) => ({
		title: g.title,
		href: pagePath(key) + '#' + headingAnchor(g.title),
		group: 'Features',
		description: g.introduction
	})),
	...(key === 'overview'
		? []
		: order[key].map((id) => ({
				title: features[id].title,
				href: featurePath(id),
				group: 'Features',
				description: features[id].paragraphs[0]
			})))
]);
