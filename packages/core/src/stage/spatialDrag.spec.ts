import { afterEach, expect, it, vi } from 'vitest';
import { spatialDrag } from './spatialDrag.js';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function drag() {
	vi.useFakeTimers();
	vi.stubGlobal('window', new EventTarget());
	const el = Object.assign(new EventTarget(), {
		hasPointerCapture: () => false,
		setAttribute: vi.fn(),
		removeAttribute: vi.fn()
	}) as unknown as HTMLElement;
	const turns: number[] = [];
	const handler = spatialDrag(el, {
		start: () => 'rotate',
		move(dx, _dy, _mode, coasting) {
			if (coasting) turns.push(dx);
			return 0.01;
		}
	});
	const send = (target: EventTarget, name: string, x: number, timeStamp: number) => {
		const event = Object.assign(new Event(name), {
			clientX: x,
			clientY: 10,
			pointerId: 1,
			isPrimary: true,
			pointerType: 'mouse'
		});
		Object.defineProperty(event, 'timeStamp', { value: timeStamp });
		target.dispatchEvent(event);
	};
	const start = () => send(el, 'pointerdown', 0, 0);
	start();
	send(window, 'pointermove', 12, 16);
	const release = (time = 20, type = 'pointerup') => send(window, type, 12, time);
	const tick = (reduced = false) => {
		vi.advanceTimersByTime(16);
		handler.advance(performance.now(), reduced);
	};
	return { start, release, tick, turns, handler };
}

it('coasts in the release direction, decelerates, then becomes idle', () => {
	const { release, tick, turns, handler } = drag();
	release();
	for (let i = 0; i < 100; i++) tick();
	expect(turns.length).toBeGreaterThan(10);
	expect(turns.length).toBeLessThan(100);
	for (let i = 1; i < turns.length; i++) {
		expect(turns[i]).toBeGreaterThan(0);
		expect(turns[i]).toBeLessThan(turns[i - 1]);
	}
	handler.dispose();
});

it.each(['hold', 'cancel', 'new drag', 'reduced motion'])('does not coast after %s', (reason) => {
	const { release, start, tick, turns, handler } = drag();
	release(reason === 'hold' ? 140 : 20, reason === 'cancel' ? 'pointercancel' : 'pointerup');
	if (reason === 'new drag') start();
	tick(reason === 'reduced motion');
	tick();
	expect(turns).toEqual([]);
	handler.dispose();
});
