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
			'See how a product stays in view across pages, how controls adapt to the screen and how people can explore with the devices they have.'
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

function topic(
	title: string,
	paragraphs: string[],
	media: MediaId,
	demo: string,
	hint: string,
	docs: string
) {
	return { title, paragraphs, media, demo, hint, docs: '/docs/' + docs };
}

export const features = {
	'shared-stage': topic(
		'Continuous 3D scenes',
		[
			'The desk stays in view as you open the mouse’s product page. The camera moves closer without losing the setting.',
			'Pages can share a single 3D stage behind normal HTML. This keeps the object in view while the headline, article and actions change. A direct visit starts at the destination view. A continuous move needs a matching product and setting on both pages.'
		],
		'room-flight',
		desk,
		'Open the M750 mouse, then use Back.',
		'foundations/page-shell/#persistent-layout'
	),
	'adaptive-layout': topic(
		'Responsive and ultrawide layouts',
		[
			'On a phone, the model sits above its explanation. Portrait tablets can stack them too. On a landscape desktop, they can sit side by side.',
			'Seven layout sizes follow the Page Sections grid. With at least 2,300 pixels of width and 512 pixels of usable height, the detail page can give the article its own scrolling pane. Read the dimensions or follow a build while the product fills the space alongside it.'
		],
		'layout',
		station,
		'Resize the window and scroll through the workstation features.',
		'detail-pages/responsive-layout/#ultrawide'
	),
	'material-surfaces': topic(
		'Glass and frosted panels',
		[
			'Look at the watch dial behind the price. Frosted blurs the markings so the figures stay easy to read. Glass shows more of the dial, with a subtle bend and sheen along the edge.',
			'Choose a finish for panels and controls in light and dark themes. Glass uses the image behind the panel to create the distortion. Solid gives text an opaque background. The standard theme starts with Frosted. This site uses Glass for the watch.'
		],
		'surfaces',
		'/showcase/exclusive/chronograph/',
		'Move the watch behind a panel edge and switch themes.',
		'reference/types/#stage-panel-theme'
	),
	'part-outlines': topic(
		'Outlines and hidden parts',
		[
			'The drawer disappears behind the worktop, but its outline continues across it. The edge adjusts for contrast on light and dark surfaces. A quieter, broken line marks the hidden stretch.',
			'Point to a component or focus its row for a temporary preview. Select it to add a tint and keep the highlight as you turn the model. The list also reaches parts that are completely out of sight.'
		],
		'outlines',
		station + '#components',
		'Search for Drawer unit and select its row.',
		'detail-pages/spatial-sections/#inspection'
	),
	'native-navigation': topic(
		'Native links and keyboard navigation',
		[
			'Compare two products in separate tabs. Card titles and the active product link in a carousel are ordinary browser links. Right-click a link for the context menu, or use Ctrl-click or Command-click.',
			'Tab moves focus between links and buttons. Enter follows a link. With a carousel selector focused, the left and right arrows change the selection. Browser Back returns to the collection. Free rotation on a model has its own pointer controls.'
		],
		'links',
		solutions,
		'Press Tab to reach a product link and open it in a new tab.',
		'advanced/navigation/#shared-elements'
	),
	'input-ownership': topic(
		'Mouse, touch and trackpad',
		[
			'Drag to turn a product. In a hero or card, a horizontal swipe starts a turn and a vertical swipe scrolls the page. On a detail page, start on the model to rotate or outside its interaction area to scroll.',
			'In a detail view, hold Ctrl or Command and turn the mouse wheel to zoom toward the pointer. A two-finger pinch on a touchscreen targets the midpoint. Compatible trackpads can pinch to zoom and scroll horizontally through a carousel. Once zoomed in, drag with the right mouse button or two fingers to pan. Ordinary vertical scrolling still moves the page.'
		],
		'gestures',
		tool,
		'Zoom in on the ratchet head, then pan along the handle.',
		'detail-pages/media/#gesture-ownership'
	),
	'device-motion': topic(
		'Device orientation',
		[
			'A small tilt of the phone changes the viewing angle. The movement reveals depth and suggests that you can turn the object yourself.',
			'Cards and carousels can respond automatically after calibration. This site also enables tilt for scenes and product views. A compatible sensor, a secure connection and permission from the browser are needed. Some devices ask you to tap before sharing motion data. Motion can pause while scrolling and respects reduced motion preferences.'
		],
		'tilt',
		'/showcase/',
		'On a phone with motion access, hold still and then tilt gently.',
		'interaction/orientation/#automatic-access'
	),
	'space-mouse': topic(
		'SpaceMouse navigation',
		[
			'A SpaceMouse is a desktop controller with a cap you push, pull and twist. Move and rotate through a 3D product view along six axes while your other hand uses the mouse to select parts.',
			'The optional control is available in supported detail viewers. It needs a compatible 3Dconnexion device, its running driver service and permission to connect locally. The hero and cards use their own simpler controls.'
		],
		'controller',
		station,
		'With the driver running, enable SpaceMouse in the viewer.',
		'interaction/help/#detail-page-interaction-help'
	),
	'accessible-baseline': topic(
		'Accessibility and progressive enhancement',
		[
			'Text, links and downloads start as HTML. With JavaScript and WebGPU, you can also turn models, pick parts and follow interactive builds. Keyboard focus makes links and controls discoverable. Reduced motion limits automatic effects.',
			'With JavaScript but no WebGPU, posters replace models. The hero still shrinks and you can switch product images. Without JavaScript, the hero scrolls away with the page. Card links, scrollable carousel images, product information and PDF links remain available.',
			'These screenshots show two recorded views of the workstation. Switching views leaves your browser settings unchanged.'
		],
		'baseline',
		station + '#assembly-instructions',
		'Find the assembly manual, even with JavaScript disabled.',
		'detail-pages/accessibility/#posters'
	),

	'room-hero': topic(
		'Spatial hero',
		[
			'See the height of a shelf beside a worktable on the same factory floor. Moving the pointer or tilting a supported phone gently shifts the camera. Drag to turn the whole arrangement.',
			'The default hero fills the screen. A shorter one leaves the next section in sight. The industrial hall uses two thirds of the viewport up to 720 pixels. The arrangement can adapt to a portrait screen. A poster shows the scene while it loads or when live 3D is unavailable.'
		],
		'desk',
		hall,
		'Turn the view to compare the shelf and workstation.',
		'sections/hero/#height'
	),
	'model-hints': topic(
		'Discover interactive products',
		[
			'A brief scan can trace the products when a room first opens. Point to a product or focus its link to see an accent outline, then select it to open the product page.',
			'The scan is optional and off by default. The showcase enables it and offers a replay button. Scrolling or a reduced motion preference can prevent the opening animation.'
		],
		'scan',
		desk,
		'Replay the scan and point to the keyboard.',
		'sections/hero/#highlight'
	),
	'compact-hero': topic(
		'Compact scroll header',
		[
			'Scroll down and the camera settles as the scene contracts into a narrow header. A glimpse of the room reminds you which collection you are reading. Select the compact header to return to the top.',
			'The compact header is optional. Its default height matches the 66-pixel menu. With JavaScript, the poster can shrink too. Without it, the full image scrolls away with the article.'
		],
		'compact-header',
		hall,
		'Scroll past the hall, then select the compact scene.',
		'sections/hero/#fallback'
	),
	'comparison-rail': topic(
		'Interactive product carousel',
		[
			'Bring one product to the centre to compare its features and main action with its neighbours. The perspective shifts as the page scrolls. The centred product can show key specifications and a direct link to the supplier. A quick drag sends the row gliding before it slows to a stop.',
			'Drag with the mouse, swipe, scroll sideways on a trackpad or use the arrows and dots. With a dot focused, use the arrow keys. Right-click the active product link to open a separate tab. Select a neighbour to centre it. Open the active model link or its title for details.',
			'The first item is the default. You can choose a starting position or name a specific product. Both industrial examples start on the second item. Without live 3D, scroll the image strip and follow product links. The animated controls and changing summary need the interactive view.'
		],
		'comparison-rail',
		solutions,
		'Focus the second dot and press the right arrow.',
		'sections/carousel/#selection'
	),
	'product-grid': topic(
		'Spatial product cards',
		[
			'Scan several rows of products at once. A card responds gently as the pointer approaches or a phone tilts. Drag to turn just that product before deciding whether to open it.',
			'Start with a Page Sections CardGrid and keep its column layout, copy and links. Switch to SpatialCardGridSection and supply a stage, model data and posters. Unlike a carousel with one detailed summary, this puts many previews in reach. Images and real links still work without scripts or WebGPU.'
		],
		'cards',
		hall + '#item-products',
		'Turn the aluminium profile and open its title.',
		'sections/card-grid/#settings'
	),
	'scene-cards': topic(
		'Scene cards',
		[
			'A scene card gives you a window into a whole room. Move across the desk to see how the mouse, keyboard and monitor sit together. A product card would turn just one object.',
			'The card and the collection can share the same scene. A poster, optionally matched to the light or dark theme, keeps the room visible before the live preview appears. The link still opens the collection without 3D. A new page starts from its own camera angle.'
		],
		'scenes',
		'/showcase/',
		'Move over the Consumer card, then open the room.',
		'sections/hero/#reusable-scenes'
	),
	'room-flight': topic(
		'From collection to detail',
		[
			'Select the mouse and the camera approaches it as the other products fade. The desk, lighting and contact shadow stay in place. Back widens the view to the room again.',
			'A live camera move needs the same object and placement, compatible levels of model detail and matching surroundings and lighting. When you look up from below, the table or floor can fade to reveal the underside.',
			'A visible grid card or carousel item can hand over its product from its own frame. A direct link starts at the product. If there is no suitable source, or motion is reduced, the full flight can be skipped.'
		],
		'room-flight',
		desk,
		'Open the M750 mouse, then use Back.',
		'advanced/transitions/#hero-and-compact-destinations'
	),

	'media-switch': topic(
		'Media rail and views',
		[
			'Switch from a live product to a photograph, a dimensioned drawing or a video in the same space. Select the model thumbnail to return to 3D.',
			'Each view can fit its subject independently. A drawing can show every measurement while a room photo fills the frame. The camera controls step aside during playback or inspection of a still. Scrolling into a guided 3D section can bring the model back.'
		],
		'rail-switch',
		station,
		'Choose Front elevation, then return to the model.',
		'detail-pages/media/#a-shared-fit-separate-media-lifetimes'
	),
	'focus-zoom': topic(
		'Zoom and adaptive controls',
		[
			'Move in on the ratchet head and the panels glide toward the edges. The controls fade, leaving the mechanism in view. Turn the tool or pan across it while the miniature view keeps you oriented.',
			'The page can frame a feature for you as you scroll. Zooming further yourself clears the surrounding interface. Zoom out or select the minimap to restore the wider view and controls.'
		],
		'adaptive-minimap',
		tool,
		'Pinch or hold Ctrl or Command and scroll over the head.',
		'reference/detail-layout/#zoom-and-fullscreen'
	),
	'adaptive-minimap': topic(
		'Interactive minimap',
		[
			'The model preview can sit in the media rail, dock in the scroll header or become a map when you zoom. A sharp window with an accent border marks your view. The rest blurs and the window corners round to meet the map edge.',
			'Hover can enlarge the preview. Pointer movement or an enabled motion sensor can shift its perspective. Select the map to return to the full view.',
			'Position depends on the layout. In ultrawide assembly and inspection the rail can disappear until zoom calls up the map. A header may show the finished product while the map follows a partial build.'
		],
		'states',
		tool,
		'Scroll down, zoom in, then select the minimap.',
		'reference/detail-layout/#docking-while-reading'
	),
	'guided-features': topic(
		'Guided product features',
		[
			'As you read about the locking button and spinning sleeve, the ratchet turns to show each one. The camera moves closer by just the amount each explanation needs.',
			'Pair a position on the model with text, a photo or a video. Panels can alternate sides between features. An optional line runs from the heading to a precise spot, such as a button or a connector on a controller.'
		],
		'guided-features',
		tool + '#zyklop-kugelarretierung',
		'Scroll from the locking button to the spinning sleeve.',
		'detail-pages/spatial-sections/#features'
	),
	'guided-build': topic(
		'Interactive assembly instructions',
		[
			'Start with the finished car. Choose Start interactive build, use Previous and Next or move the slider to a particular step. Each step can show directions, pictures and quantities.',
			'With part focus on, earlier pieces fade to grey and new pieces keep their colours. Point to or select a tray entry to locate even a hidden piece. Switch focus off to see the original finishes. One more step after the last instruction returns to the complete overview.'
		],
		'guided-build',
		build,
		'Start the interactive build and select a piece in the tray.',
		'detail-pages/spatial-sections/#assembly'
	),
	'build-return': topic(
		'Leave and resume a build',
		[
			'At step 22 the police car is only partly built. Scroll forward into the parts list or back toward the introduction. A straight line sweeps across the model, revealing the finished car from bottom to top or top to bottom as you scroll.',
			'Return to the instructions and the sweep reverses, leaving you at step 22. The section remembers your place while the page stays open. Reloading starts a fresh visit. Ordinary text after a final build section can leave the build in view.'
		],
		'build-return',
		build,
		'Choose step 22, scroll to Parts list and return.',
		'detail-pages/spatial-sections/#assembly'
	),
	'part-history': topic(
		'Find a part’s assembly step',
		[
			'When did the left door go in? At step 22, pointing to the fitted door shows its name and step 19. Select the door to move the slider back to that step and highlight the exact piece.',
			'This also works from the completed overview when the part is linked to its installation step. Picking one piece on the model can distinguish identical parts grouped together in the tray.'
		],
		'part-history',
		build,
		'Move to step 22 and select the left door.',
		'detail-pages/spatial-sections/#assembly'
	),
	'linked-inventory': topic(
		'Parts and connections',
		[
			'Point to a tool to find its row. Hover over the row or focus its control to preview the tool in the case. Select either one to keep it marked until you clear or change the selection.',
			'Filter by name or function and sort by a column heading. A row can list the quantity and size of a group of identical pieces. Select a row to reveal the relevant section if it is partly off screen. The model lets you pick an individual one. Use the list to reach parts hidden behind others.'
		],
		'linked-inventory',
		kit,
		'Find the Zyklop Speed ratchet in Set contents.',
		'detail-pages/spatial-sections/#inspection'
	),
	'section-fullscreen': topic(
		'Fullscreen exploration',
		[
			'Open Fullscreen from an active parts list or build step. The surrounding page recedes while the model and the current task stay together. The build keeps its slider and step buttons. Inspection keeps the filter and selection.',
			'Portrait layouts can stack the panel and model. On ultrawide screens, the panel leaves the reading pane and stands on its own. Return to Detail view to continue in the article.'
		],
		'fullscreen',
		kit,
		'Filter the set, open Fullscreen and return to Detail view.',
		'interaction/help/#detail-page-view-switch'
	)
};
export type FeatureId = keyof typeof features;
export const highlights = {
	'room-flight': [
		'Seamless page transitions',
		'Select the mouse on a desk and follow it into a close-up. Go back and the keyboard and monitor come into view again.'
	],
	'focus-zoom': [
		'Zoom and minimap',
		'Zoom in and the surrounding panels move aside. A miniature view shows where you are on the product. Select it to return to the full view.'
	],
	'material-surfaces': [
		'Glass and frosted panels',
		'See how much of the dial shows through the panel. Glass bends the markings at the edge, while Frosted softens the space behind the text.'
	],
	'comparison-rail': [
		'Interactive product carousel',
		'Move from a shelving unit to a workstation. The summary and the main action follow the selected product.'
	],
	'build-return': [
		'Assembly progress',
		'Leave a half-built car to check the full parts list. Return to the instructions and continue at the same step.'
	],
	'accessible-baseline': [
		'Progressive enhancement',
		'Start with readable instructions and a PDF download. Add a live build on supported devices. The two screenshots compare recorded views with and without JavaScript.'
	]
};
export const order = {
	overview: [
		'room-flight',
		'focus-zoom',
		'material-surfaces',
		'comparison-rail',
		'build-return',
		'accessible-baseline'
	],
	foundations: [
		'shared-stage',
		'adaptive-layout',
		'material-surfaces',
		'part-outlines',
		'native-navigation',
		'input-ownership',
		'device-motion',
		'space-mouse',
		'accessible-baseline'
	],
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
	...(key === 'overview'
		? []
		: order[key].map((id) => ({
				title: features[id].title,
				href: featurePath(id),
				group: 'Features',
				description: features[id].paragraphs[0]
			})))
]);
