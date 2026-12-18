import { contrastAccent } from '@spatial-elements/core/stage/highlightContrast';
import { Color } from 'three';

export function updateMarker(element: HTMLElement, host: Element) {
	const dark = host.getAttribute('data-ps-theme') === 'dark';
	const accent = new Color(
		getComputedStyle(element).getPropertyValue('--spatial-element-accent').trim() || '#007d67'
	);
	const background = new Color(dark ? '#20272f' : '#f6f7f8')
		.convertLinearToSRGB()
		.lerp(accent.clone().convertLinearToSRGB(), dark ? 0.18 : 0.16)
		.convertSRGBToLinear();
	element.style.setProperty(
		'--part-marker',
		'#' + contrastAccent(accent, background).getHexString()
	);
}
