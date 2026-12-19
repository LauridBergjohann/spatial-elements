type Category = 'foundations' | 'content-pages' | 'detail-pages';
const desk = '/showcase/consumer/',
	hall = '/showcase/industrial/',
	station = hall + 'item-workstation/',
	car = '/showcase/playground/brick-police-maxi/',
	tool = '/showcase/workbench/zyklop-speed/';
const topic =
	(category: Category) =>
	(
		title: string,
		benefit: string,
		media: string,
		demo: string,
		action: string,
		hint: string,
		docs: string
	) => ({ category, title, benefit, media, demo, action, hint, docs: '/docs/' + docs });
const foundation = topic('foundations'),
	content = topic('content-pages'),
	detail = topic('detail-pages');

export const features = {
	'shared-stage': foundation(
		'One stage across pages',
		'A shared 3D stage keeps the room in view as a product opens.',
		'room-flight',
		desk,
		'Explore the desk',
		'Open the mouse, then go back.',
		'foundations/page-shell/#persistent-layout'
	),
	'native-navigation': foundation(
		'Familiar links',
		'Open a product in a separate tab and keep your place in the collection.',
		'comparison-rail',
		hall,
		'Browse the profiles',
		'Ctrl-click or Command-click the profile title.',
		'advanced/navigation/#shared-elements'
	),
	'accessible-baseline': foundation(
		'The instructions stay within reach.',
		'These captures show the same workstation with and without JavaScript. You can still read the instructions and download the PDF when the 3D controls are unavailable.',
		'baseline',
		station + '#assembly-instructions',
		'Open the workstation',
		'Disable JavaScript and reload to try the fallback.',
		'detail-pages/accessibility/#posters'
	),
	'adaptive-layout': foundation(
		'More room to explore.',
		'On a phone, the model sits above its description. An ultrawide display gives the reading pane its own space beside the model.',
		'layout',
		station,
		'Explore the workstation',
		'Resize the window and scroll through the features.',
		'detail-pages/responsive-layout/#ultrawide'
	),
	'material-surfaces': foundation(
		'Glass or frosted?',
		'Glass lets you see the watch through the panel. Frosted softens the light and edges behind the text, making the figures easier to read.',
		'surfaces',
		'/showcase/exclusive/chronograph/',
		'View the watch',
		'Drag the divider to compare both finishes. The live watch uses glass.',
		'reference/types/#stage-panel-theme'
	),
	'input-ownership': foundation(
		'Touch and scroll',
		'The gesture’s starting point lets the page distinguish a turn of the model from a scroll.',
		'adaptive-minimap',
		tool,
		'Try the ratchet',
		'Drag on the tool, then swipe outside it.',
		'detail-pages/media/#gesture-ownership'
	),
	'device-motion': foundation(
		'A change of perspective',
		'On supported devices, tilting the screen shifts the view of a scene.',
		'content-pages',
		desk,
		'Try the desk',
		'Use a phone with motion access enabled on a secure connection.',
		'interaction/orientation/#hardware-acceptance-pass'
	),
	'space-mouse': foundation(
		'SpaceMouse navigation',
		'A compatible 3D controller lets you move around a product while keeping the pointer free.',
		'wide',
		station,
		'Inspect the workstation',
		'Connect a supported device and enable SpaceMouse in the viewer.',
		'interaction/help/#detail-page-interaction-help'
	),
	'part-outlines': foundation(
		'See what’s hidden.',
		'The outline follows the drawer under the worktop. A lighter, broken line traces the part that the top conceals.',
		'outlines',
		station + '#components',
		'Inspect the drawer',
		'Search for Drawer unit and select its row.',
		'detail-pages/spatial-sections/#inspection'
	),

	'room-hero': content(
		'Products in a room',
		'Compare the height of the table and shelving on the same factory floor.',
		'comparison-rail',
		hall,
		'Enter the hall',
		'Drag across the room to turn the view.',
		'sections/hero/#ground'
	),
	'model-hints': content(
		'Find a product',
		'An outline shows which object you are about to open.',
		'room-flight',
		desk,
		'Explore the desk',
		'Point to the mouse or keyboard.',
		'sections/hero/#highlight'
	),
	'compact-hero': content(
		'A smaller scene while reading',
		'The hero shrinks as you scroll, leaving more room for the article.',
		'content-pages',
		desk,
		'Read about the desk',
		'Scroll down past the opening scene.',
		'sections/hero/#composition'
	),
	'scene-cards': content(
		'Preview a collection',
		'Look around a room before opening its collection.',
		'content-pages',
		'/showcase/',
		'See the rooms',
		'Move over the Consumer scene or drag horizontally.',
		'sections/hero/#reusable-scenes'
	),
	'product-grid': content(
		'Turn a product in place',
		'Inspect a profile from another side without leaving the grid.',
		'comparison-rail',
		hall,
		'See the product grid',
		'Drag the profile in its card.',
		'sections/card-grid/#settings'
	),
	'comparison-rail': content(
		'Compare without leaving the page.',
		'Move between products with the arrow keys. The summary follows the selected model so you can compare the options in one place.',
		'comparison-rail',
		hall + '#example-products',
		'Try Sample Solutions',
		'Focus a navigation dot and press the left or right arrow.',
		'sections/carousel/#selection'
	),
	'room-flight': content(
		'From desk to detail and back.',
		'Follow a product from the room to its own page.',
		'room-flight',
		desk,
		'Explore the desk',
		'Open the M750 mouse, then use Back.',
		'advanced/transitions/#hero-and-compact-destinations'
	),

	'media-switch': detail(
		'Switch views',
		'Move from the model to a photo and back in the same space.',
		'rail',
		tool,
		'See product photos',
		'Choose a thumbnail in the media rail.',
		'detail-pages/media/#a-shared-fit-separate-media-lifetimes'
	),
	'focus-zoom': detail(
		'Make room for details.',
		'Zoom towards the ratchet head. The information panels move aside so you can study the mechanism up close.',
		'adaptive-minimap',
		tool,
		'Zoom into the ratchet',
		'Pinch or hold Ctrl and scroll over the head.',
		'reference/detail-layout/#zoom-and-fullscreen'
	),
	'adaptive-minimap': detail(
		'Zoom in. Keep your bearings.',
		'A small view of the whole tool shows where you are. Select it to return to the full product.',
		'adaptive-minimap',
		tool,
		'Try the ratchet',
		'Pinch or hold Ctrl and scroll, then select the minimap.',
		'reference/detail-layout/#docking-while-reading'
	),
	'guided-features': detail(
		'Features in context.',
		'As you read, the camera moves from the locking button to the spinning sleeve. A line connects each explanation to its place on the tool.',
		'guided-features',
		tool + '#zyklop-kugelarretierung',
		'Follow the features',
		'Scroll from the first feature to the next.',
		'detail-pages/spatial-sections/#features'
	),
	'guided-build': detail(
		'Built step by step.',
		'Move through the instructions with Next or the slider. Select a piece in the parts tray to see where it fits.',
		'guided-build',
		car + '#assembly-instructions',
		'Build the car',
		'Start the interactive build and select a part.',
		'detail-pages/spatial-sections/#assembly'
	),
	'build-return': detail(
		'Pick up where you left off.',
		'Check a piece against the finished car without losing your place. Return to the instructions and the same step is waiting.',
		'build-return',
		car + '#assembly-instructions',
		'Try the build',
		'Choose step 22, scroll to Parts list, then scroll back.',
		'detail-pages/spatial-sections/#assembly'
	),
	'part-history': detail(
		'When did this part go in?',
		'At step 22, point to the left door. The label shows when it was fitted. Select the door to jump back to step 19.',
		'part-history',
		car + '#assembly-instructions',
		'Try the model',
		'Start the build, move to step 22 and select the left door.',
		'detail-pages/spatial-sections/#assembly'
	),
	'linked-inventory': detail(
		'From list to part.',
		'Point to the ratchet to find its row. Select the row to keep the tool highlighted while you look around the set.',
		'linked-inventory',
		'/showcase/workbench/kraftform-kompakt/#set-contents',
		'Inspect the set',
		'Find Zyklop Speed ratchet in Set contents.',
		'detail-pages/spatial-sections/#inspection'
	),
	'section-fullscreen': detail(
		'Focus on a single section',
		'Keep the parts and controls together while the rest of the page steps aside.',
		'guided-build',
		car + '#assembly-instructions',
		'Open the instructions',
		'Choose Fullscreen in the assembly view.',
		'interaction/help/#detail-page-view-switch'
	)
};
export type FeatureId = keyof typeof features;
export const directories: Record<'foundations' | 'content-pages', FeatureId[]> = {
	foundations: [
		'shared-stage',
		'native-navigation',
		'accessible-baseline',
		'adaptive-layout',
		'material-surfaces',
		'input-ownership',
		'device-motion',
		'space-mouse',
		'part-outlines'
	],
	'content-pages': [
		'room-hero',
		'model-hints',
		'compact-hero',
		'scene-cards',
		'product-grid',
		'comparison-rail',
		'room-flight'
	]
};
