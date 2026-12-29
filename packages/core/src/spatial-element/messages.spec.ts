import { expect, test } from 'vitest';
import { defaultSpatialMessages, resolveSpatialMessages } from './messages.js';

test('partial locale overrides retain English defaults, including explicit undefined', () => {
	const result = resolveSpatialMessages({ controls: { help: '3D-Steuerung', closeHelp: undefined }, interactionHelp: { rotate: 'Drehen' } });
	expect(result.controls).toEqual({ help: '3D-Steuerung', overview: 'To overview', closeHelp: 'Close help', detailView: 'Detail view', fullscreen: 'Fullscreen', stepFocus: 'Focus on new parts', fullMaterial: 'Full Material' });
	expect(result.interactionHelp.rotate).toBe('Drehen');
	expect(result.interactionHelp.mouseRotate).toBe(defaultSpatialMessages.interactionHelp.mouseRotate);
	expect(result.interactionHelp.mouseNavigationHint).toBe('Alternatively, use a {spacemouse} to navigate.');
	expect(defaultSpatialMessages.controls.help).toBe('3D controls');
	result.interactionHelp.zoom = 'Changed';
	expect(resolveSpatialMessages().interactionHelp.zoom).toBe('Zoom');
});

test('view switch tooltips can be localized independently', () => {
	expect(resolveSpatialMessages({ controls: { detailView: 'Detailansicht', fullscreen: 'Vollbild' } }).controls)
		.toEqual({ help: '3D controls', overview: 'To overview', closeHelp: 'Close help', detailView: 'Detailansicht', fullscreen: 'Vollbild', stepFocus: 'Focus on new parts', fullMaterial: 'Full Material' });
});

test('localizes assembly, media, carousel and hero copy independently', () => {
	const m = resolveSpatialMessages({
		assembly: { stepValue: '{step} von {total}' }, navigation: { media: 'Medien' },
		carousel: { select: '{title} auswählen' }, hero: { scroll: 'Weiter' }
	});
	expect(m.assembly.stepValue).toBe('{step} von {total}');
	expect(m.navigation.media).toBe('Medien');
	expect(m.carousel.select).toBe('{title} auswählen');
	expect(m.hero.scroll).toBe('Weiter');
	expect(m.hero.highlight).toBe('Highlight interactive models');
	expect(m.assembly.next).toBe('Next');
});
