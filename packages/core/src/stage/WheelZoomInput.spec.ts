import { expect, test } from 'vitest';
import { WheelZoomInput } from './WheelZoomInput.js';

const sample = { ctrlKey: true, metaKey: false, deltaY: -2, deltaMode: 0 };
const control = (type: string, ctrlKey: boolean) => Object.assign(new Event(type), { ctrlKey });

test('WebKit pinch consumes incremental log scale once and stops on touch, end, blur and teardown', () => {
	const input = new WheelZoomInput(), target = new EventTarget();
	let total = 0;
	const disconnect = input.connect(target, (delta, x, y) => {
		expect([x, y]).toEqual([150, 210]);
		total += delta;
		return true;
	});
	const send = (type: string, scale = 1) => target.dispatchEvent(
		Object.assign(new Event(type, { cancelable: true }), { scale, clientX: 150, clientY: 210 })
	);
	expect(send('gesturestart')).toBe(false);
	for (const scale of [1.12, 1.12, 0, NaN, 1.25]) send('gesturechange', scale);
	expect(total).toBeCloseTo(-100 * Math.log(1.25));
	send('gesturechange', 1);
	expect(total).toBeCloseTo(0);
	for (const cancel of ['gestureend', 'touchstart', 'blur']) {
		send('gesturestart');
		send(cancel);
		expect(input.nativePinchActive).toBe(false);
		expect(send('gesturechange', 2)).toBe(true);
	}
	disconnect();
	expect(send('gesturestart')).toBe(true);
});

test('pinch works without keydown; physical Ctrl and Command retain wheel gain', () => {
	const input = new WheelZoomInput(), target = new EventTarget();
	const disconnect = input.connect(target);
	expect(input.isPinch(sample, 0)).toBe(true);
	target.dispatchEvent(control('keydown', true));
	expect(input.isPinch(sample, 10)).toBe(false);
	target.dispatchEvent(control('keyup', false));
	expect(input.isPinch(sample, 20)).toBe(true);
	expect(input.isPinch({ ...sample, ctrlKey: false, metaKey: true }, 30)).toBe(false);
	expect(input.isPinch({ ...sample, metaKey: true }, 40)).toBe(false);
	expect(input.isPinch({ ...sample, ctrlKey: false }, 50)).toBe(false);
	disconnect();
});

test('coarse and non-pixel wheels use conservative gain when keydown was missed', () => {
	const input = new WheelZoomInput();
	expect(input.isPinch({ ...sample, deltaY: -120 }, 0)).toBe(false);
	expect(input.isPinch(sample, 30)).toBe(false); // Same wheel burst.
	expect(input.isPinch(sample, 500)).toBe(true); // New precision gesture.
	expect(input.isPinch({ ...sample, deltaY: -60 }, 530)).toBe(true); // No gain jump.
	expect(input.isPinch({ ...sample, deltaMode: 1 }, 550)).toBe(false);
	expect(input.isPinch({ ...sample, deltaMode: 2 }, 570)).toBe(false);
});

test('pointer state recovers missed keydown, blur clears it and disposal removes listeners', () => {
	const input = new WheelZoomInput(), target = new EventTarget();
	const disconnect = input.connect(target);
	target.dispatchEvent(control('pointermove', true));
	expect(input.isPinch(sample, 0)).toBe(false);
	target.dispatchEvent(new Event('blur'));
	expect(input.isPinch(sample, 10)).toBe(true);
	target.dispatchEvent(control('pointerdown', true));
	expect(input.isPinch(sample, 20)).toBe(false);
	disconnect();
	target.dispatchEvent(control('keydown', true));
	expect(input.isPinch(sample, 30)).toBe(true);
});
