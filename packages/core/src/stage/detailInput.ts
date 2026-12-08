/** Detail wheel ownership is independent of hit testing and input hardware. */
export function detailWheelOwner(event: Pick<WheelEvent, 'ctrlKey'> & Partial<Pick<WheelEvent, 'metaKey'>>) {
	return event.ctrlKey || event.metaKey ? 'zoom' : 'scroll';
}

/** Forward only when native scrolling would stay inside a panel/fullscreen root. */
export function forwardDetailWheel(event: WheelEvent, fullscreen: boolean) {
	let nested = false;
	let node = event.target instanceof Element ? event.target : null;
	while (node && node !== document.body && node !== document.documentElement) {
		const style = getComputedStyle(node);
		if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
			nested = true;
			break;
		}
		node = node.parentElement;
	}
	if (!fullscreen && !nested) return false;
	event.preventDefault();
	const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
	window.scrollBy({ top: event.deltaY * scale, left: 0, behavior: 'instant' });
	return true;
}
