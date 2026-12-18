import { tooltip } from '@page-sections/svelte';

// Preserve the identifying profile and dimensions. Printed patterns and
// connector details are still available in the complete inventory.
export function shortPartName(label: string) {
	const name = label
		.trim()
		.replace(/\s+/g, ' ')
		.replace(/(\d) x (?=\d)/g, '$1 × ');
	if (name.length <= 34) return name;
	const head = name.split(/ with | \(/i)[0];
	return head.length <= 34 ? head : head.slice(0, 34).replace(/\s+\S*$/, '') + '…';
}

/** Keep the full accessible button label. The short popup is mouse only. */
export function mousePartTip(node: HTMLElement, label: string) {
	const tip = tooltip(node, undefined);
	function enter(event: PointerEvent) {
		tip.update(event.pointerType === 'mouse' ? label : undefined);
	}
	const clear = () => tip.update(undefined);
	node.addEventListener('pointerenter', enter, true);
	node.addEventListener('pointerleave', clear);
	node.addEventListener('pointerdown', clear);
	return {
		update(value: string) {
			label = value;
		},
		destroy() {
			node.removeEventListener('pointerenter', enter, true);
			node.removeEventListener('pointerleave', clear);
			node.removeEventListener('pointerdown', clear);
			tip.destroy();
		}
	};
}

/** Three-dimensional hits have no DOM box. Give Page Sections a point
 * anchor in the fixed stage, independent of the scrolling table or tray. */
export function modelPartTip(panel: HTMLElement, label?: string) {
	const anchor = document.createElement('span');
	anchor.style.cssText = 'position:fixed;pointer-events:none;width:1px;height:1px';
	(panel.closest('.stage') ?? document.body).append(anchor);
	const tip = tooltip(anchor, undefined);
	let mouse = false;
	let x = 0,
		y = 0;
	const clear = () => {
		mouse = false;
		tip.update(undefined);
	};
	function move(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || event.buttons) {
			if (mouse) clear();
			return;
		}
		const first = !mouse;
		mouse = true;
		x = event.clientX;
		y = event.clientY;
		if (first && label) show();
	}
	function show() {
		tip.update(undefined);
		if (!mouse || !label) return;
		anchor.style.left = x + 'px';
		anchor.style.top = y - 10 + 'px';
		tip.update(label);
		anchor.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
	}
	window.addEventListener('pointermove', move, true);
	window.addEventListener('pointerdown', clear, true);
	window.addEventListener('blur', clear);
	return {
		update(value?: string) {
			if (value === label) return;
			label = value;
			show();
		},
		destroy() {
			window.removeEventListener('pointermove', move, true);
			window.removeEventListener('pointerdown', clear, true);
			window.removeEventListener('blur', clear);
			tip.destroy();
			anchor.remove();
		}
	};
}
