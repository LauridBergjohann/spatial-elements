import './partHighlight.css';

/** Only the narrow selection marker needs a contrast-adjusted colour. The
 * backing tint is the original accent over the local frosted panel. */
export function partHighlight(element: HTMLElement) {
	const host = element.closest('[data-ps-theme]') ?? document.documentElement;
	const stage = element.closest('[data-stage-state]') ?? document.querySelector('.stage');
	// Leave the CSS accent in place on fallback pages. Only enhanced views
	// already use Three's colour math for their matching 3D highlight.
	let disposed = false;
	let marker: Promise<typeof import('./partMarker')> | undefined;
	function update() {
		if (stage?.getAttribute('data-stage-state') !== 'enhanced') return;
		marker ??= import('./partMarker');
		void marker.then(({ updateMarker }) => {
			if (!disposed) updateMarker(element, host);
		});
	}
	const observer = new MutationObserver(update);
	observer.observe(host, { attributes: true, attributeFilter: ['data-ps-theme'] });
	if (stage) observer.observe(stage, { attributes: true, attributeFilter: ['data-stage-state'] });
	update();
	return {
		destroy() {
			disposed = true;
			observer.disconnect();
		}
	};
}
