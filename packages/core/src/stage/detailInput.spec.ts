import { afterEach, expect, test, vi } from 'vitest';
import { detailWheelOwner, forwardDetailWheel } from './detailInput.js';

afterEach(() => vi.unstubAllGlobals());
test.each([[false, false], [true, false], [false, true], [true, true]])('Ctrl/Command determine wheel ownership (%s, %s)', (ctrlKey, metaKey) => {
	expect(detailWheelOwner({ ctrlKey, metaKey })).toBe(ctrlKey || metaKey ? 'zoom' : 'scroll');
});
test.each([[0, 3], [1, 48], [2, 2400]])('fullscreen forwards deltaMode %s once to the real document', (deltaMode, top) => {
	vi.stubGlobal('Element', class {});
	vi.stubGlobal('window', { innerHeight: 800, scrollBy: vi.fn() });
	const event = { target: null, deltaMode, deltaY: 3, preventDefault: vi.fn() } as unknown as WheelEvent;
	expect(forwardDetailWheel(event, true)).toBe(true);
	expect(event.preventDefault).toHaveBeenCalledOnce();
	expect(window.scrollBy).toHaveBeenCalledExactlyOnceWith({ top, left: 0, behavior: 'instant' });
});
test('ordinary surfaces keep native scrolling; nested panel scroll cannot consume it', () => {
	class Element { parentElement = null; scrollHeight = 500; clientHeight = 100; }
	vi.stubGlobal('Element', Element);
	vi.stubGlobal('document', { body: {}, documentElement: {} });
	vi.stubGlobal('window', { scrollBy: vi.fn() });
	vi.stubGlobal('getComputedStyle', () => ({ overflowY: 'auto' }));
	const event = { target: null, deltaMode: 0, deltaY: 40, preventDefault: vi.fn() } as unknown as WheelEvent;
	expect(forwardDetailWheel(event, false)).toBe(false);
	expect(event.preventDefault).not.toHaveBeenCalled();
	expect(forwardDetailWheel({ ...event, target: new Element() } as unknown as WheelEvent, false)).toBe(true);
	expect(window.scrollBy).toHaveBeenCalledOnce();
});
