/** Let native controls, composite widgets and modal surfaces handle their own keys. */
export function arrowShortcut(event: KeyboardEvent, vertical = false): -1 | 0 | 1 {
	if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return 0;
	const direction = event.key === 'ArrowRight' || (vertical && event.key === 'ArrowDown') ? 1 :
		event.key === 'ArrowLeft' || (vertical && event.key === 'ArrowUp') ? -1 : 0;
	if (!direction) return 0;
	const target = event.target;
	if (target instanceof Element && target.closest(
		'input,textarea,select,video,audio,[contenteditable],[role="slider"],[role="tablist"],[role="menu"],[role="dialog"],dialog,[popover]'
	)) return 0;
	return direction;
}
