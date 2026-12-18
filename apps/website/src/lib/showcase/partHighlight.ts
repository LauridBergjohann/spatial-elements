import { contrastAccent } from '@spatial-elements/core/stage/highlightContrast';
import { Color } from 'three';
import './partHighlight.css';

/** Only the narrow selection marker needs a contrast-adjusted colour. The
 * backing tint is the original accent over the local frosted panel. */
export function partHighlight(element: HTMLElement) {
	const host = element.closest('[data-ps-theme]') ?? document.documentElement;
	function update() {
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
	const observer = new MutationObserver(update);
	observer.observe(host, { attributes: true, attributeFilter: ['data-ps-theme'] });
	update();
	return { destroy: () => observer.disconnect() };
}
