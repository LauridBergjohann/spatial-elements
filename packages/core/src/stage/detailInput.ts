/** Detail wheel ownership is independent of hit testing and input hardware. */
export function detailWheelOwner(event: Pick<WheelEvent, 'ctrlKey'> & Partial<Pick<WheelEvent, 'metaKey'>>) {
	return event.ctrlKey || event.metaKey ? 'zoom' : 'scroll';
}

/** Fullscreen locks the native document; local HTML scrollers still own their wheel. */
export function forwardDetailWheel(event: WheelEvent, fullscreen: boolean) {
	if (!fullscreen) return false;
	let node = event.target instanceof Element ? event.target : null;
	while (node && node !== document.body && node !== document.documentElement) {
		const style = getComputedStyle(node);
		if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
			return false;
		}
		node = node.parentElement;
	}
	event.preventDefault();
	const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
	window.scrollBy({ top: event.deltaY * scale, left: 0, behavior: 'instant' });
	return true;
}
