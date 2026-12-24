import { afterEach, expect, test, vi } from 'vitest';
import { ZoomFilterPreparation } from './ZoomFilterPreparation.js';

afterEach(() => vi.unstubAllGlobals());

function setup() {
	let frame: FrameRequestCallback | undefined, idle: IdleRequestCallback | undefined;
	const context = { filter: 'none', fillRect: vi.fn(), canvas: {} };
	const createElement = vi.fn(() => ({ getContext: () => context }));
	const close = vi.fn();
	const load = new EventTarget();
	vi.stubGlobal('document', { createElement, hidden: false, readyState: 'complete' });
	vi.stubGlobal('window', {
		addEventListener: load.addEventListener.bind(load),
		removeEventListener: load.removeEventListener.bind(load),
		requestIdleCallback: (callback: IdleRequestCallback) => { idle = callback; return 2; },
		cancelIdleCallback: () => { idle = undefined; }
	});
	vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1; });
	vi.stubGlobal('cancelAnimationFrame', () => { frame = undefined; });
	vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ close })));
	const ready = vi.fn(() => true);
	const preparation = new ZoomFilterPreparation(ready);
	function nextFrame() {
		const callback = frame;
		frame = undefined;
		callback?.(0);
	}
	function nextIdle(time = 8) {
		const callback = idle;
		idle = undefined;
		callback?.({ didTimeout: false, timeRemaining: () => time });
	}
	return { ready, load, preparation, nextFrame, nextIdle, context, createElement, close };
}

test('spreads optional work over idle frames and releases the bitmap once per stage', async () => {
	const f = setup();
	f.preparation.schedule();
	f.nextFrame();
	f.nextIdle(1);
	expect(f.createElement).not.toHaveBeenCalled();
	f.nextFrame();
	f.nextIdle();
	expect(f.context.fillRect).toHaveBeenCalledTimes(1);
	for (let i = 0; i < 32; i++) {
		f.preparation.schedule();
		f.nextFrame();
		f.nextIdle();
	}
	await Promise.resolve();
	expect(f.createElement).toHaveBeenCalledTimes(1);
	expect(f.close).toHaveBeenCalledTimes(1);
});

test('checks readiness again before drawing and cancels both queues on navigation', () => {
	const f = setup();
	f.preparation.schedule();
	f.nextFrame();
	f.ready.mockReturnValue(false);
	f.nextIdle();
	f.ready.mockReturnValue(true);
	f.preparation.schedule();
	f.preparation.cancel();
	f.nextFrame();
	f.nextIdle();
	f.preparation.schedule();
	f.nextFrame();
	f.preparation.cancel();
	f.nextIdle();
	expect(f.createElement).not.toHaveBeenCalled();
});

test('waits for document load without polling and gives up when idle frames stay too short', () => {
	const f = setup();
	Object.assign(document, { readyState: 'interactive' });
	f.preparation.schedule();
	f.nextFrame();
	f.nextIdle();
	expect(f.createElement).not.toHaveBeenCalled();
	Object.assign(document, { readyState: 'complete' });
	f.load.dispatchEvent(new Event('load'));
	f.nextFrame();
	f.nextIdle();
	expect(f.context.fillRect).toHaveBeenCalledTimes(1);
	for (let i = 0; i < 3; i++) {
		f.nextFrame();
		f.nextIdle(1);
	}
	f.nextFrame();
	f.nextIdle();
	expect(f.context.fillRect).toHaveBeenCalledTimes(1);
});
