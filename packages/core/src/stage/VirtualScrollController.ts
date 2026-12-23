import {
	STAGE_SCROLL_PRIORITY,
	getStageVisualScrollPosition,
	markStageScrollInput,
	subscribeStageScrollFrame,
	syncStageScrollToNative,
	type StageScrollFrame
} from './scrollFrame.js';
import {
	STAGE_ANCHOR_NAVIGATION_END_EVENT,
	STAGE_ANCHOR_NAVIGATION_EVENT,
	STAGE_ANCHOR_SCROLL_DURATION_MS,
	easeStageAnchorScroll
} from './scrollAnimation.js';

const ACTIVE_CLASS = 'stage-virtual-scroll-active';
const FOCUS_VIEWPORT_MARGIN = 24;
const SCROLL_INTERRUPTION_KEYS = new Set([
	'ArrowDown',
	'ArrowUp',
	'End',
	'Home',
	'PageDown',
	'PageUp',
	' '
]);

export type ScrollRestoreTarget = { x: number; y: number } | { hash: string };

export interface ScrollPositions {
	native: { x: number; y: number };
	visual: { x: number; y: number };
}

/**
 * Keeps native scrolling as the input and scrollbar source while moving the
 * complete visible DOM from the same animation frame consumed by the stage.
 */
export class VirtualScrollController {
	private stopScrollFrames?: () => void;
	private resizeObserver?: ResizeObserver;
	private measureFrame = 0;
	private hashFrame = 0;
	private anchorScrollFrame = 0;
	private anchorNavigationTargetId?: string;
	private scrollY = 0;
	private started = false;
	private navigation?: { token: object; interrupted: boolean };
	private historyHashUrl?: string;
	private pointerFocusTarget?: Element;
	private hiddenPosition?: { href: string; y: number; focus: Element | null };
	private resumeFrame = 0;
	private pointerFocusTimer?: ReturnType<typeof setTimeout>;
	/** The navigation bridge supplies SvelteKit's public history writers. */
	writeHash?: (url: URL, replace: boolean) => void;

	constructor(
		private readonly container: HTMLElement,
		private readonly content: HTMLElement,
		private readonly spacer: HTMLElement
	) {}

	get active() {
		return this.started;
	}

	readPositions(): ScrollPositions {
		const visual = getStageVisualScrollPosition();
		return {
			native: { x: window.scrollX, y: window.scrollY },
			visual: { x: visual.scrollX, y: visual.scrollY }
		};
	}

	beginNavigation(token: object) {
		this.hiddenPosition = undefined;
		this.cancelAnchorScroll();
		if (this.hashFrame) cancelAnimationFrame(this.hashFrame);
		this.hashFrame = 0;
		this.navigation = { token, interrupted: false };
	}

	measureExtentNow() {
		if (!this.started) return;
		if (this.measureFrame) cancelAnimationFrame(this.measureFrame);
		this.measureFrame = 0;
		this.measureDocumentHeight();
		return Number.parseFloat(this.spacer.style.height);
	}

	restoreTarget(target: ScrollRestoreTarget, token: object) {
		if (!this.started || this.navigation?.token !== token || this.navigation.interrupted) return;
		let position: { x: number; y: number };
		if ('hash' in target) {
			const element = this.getHashTarget(target.hash);
			position = { x: 0, y: element ? this.getElementScrollTop(element) : 0 };
		} else {
			position = target;
		}
		window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
		syncStageScrollToNative();
		return this.readPositions();
	}

	endNavigation(token: object) {
		if (this.navigation?.token === token) this.navigation = undefined;
	}

	start() {
		if (this.started) return;
		this.started = true;

		// Preserve the in-flow height before the content becomes viewport-fixed.
		this.measureDocumentHeight();
		this.container.classList.add(ACTIVE_CLASS);
		this.applyPosition(window.scrollX, window.scrollY);
		this.measureDocumentHeight();

		this.stopScrollFrames = subscribeStageScrollFrame(
			this.handleScrollFrame,
			STAGE_SCROLL_PRIORITY.virtualDocument
		);
		window.addEventListener('resize', this.handleResize, { passive: true });
		// Panel content is moved into the CSS3D renderer after enhancement. Listen
		// on the stable stage container so anchors and focus keep working there too.
		this.container.addEventListener('click', this.handleAnchorClick);
		this.container.addEventListener('focusin', this.handleFocusIn);
		window.addEventListener('visibilitychange', this.handleVisibility);
		window.addEventListener('hashchange', this.handleHashChange);
		window.addEventListener('popstate', this.handlePopState);
		window.addEventListener('wheel', this.handleUserInput, { passive: true });
		window.addEventListener('touchstart', this.handleUserInput, { passive: true });
		window.addEventListener('pointerdown', this.handleUserInput, { passive: true });
		window.addEventListener('pointerdown', this.handlePointerFocusStart, true);
		window.addEventListener('click', this.handlePointerFocusEnd, true);
		window.addEventListener('pointercancel', this.handlePointerFocusEnd, true);
		window.addEventListener('keydown', this.handleScrollInterruptionKey);

		if ('ResizeObserver' in window) {
			this.resizeObserver = new ResizeObserver(this.scheduleMeasurement);
			this.resizeObserver.observe(this.content);
		}

		void document.fonts?.ready.then(() => this.scheduleMeasurement());
		if (window.location.hash) this.scheduleHashNavigation();
	}

	destroy() {
		if (!this.started) return;
		this.started = false;
		this.stopScrollFrames?.();
		this.stopScrollFrames = undefined;
		window.removeEventListener('resize', this.handleResize);
		this.container.removeEventListener('click', this.handleAnchorClick);
		this.container.removeEventListener('focusin', this.handleFocusIn);
		window.removeEventListener('visibilitychange', this.handleVisibility);
		if (this.resumeFrame) cancelAnimationFrame(this.resumeFrame);
		this.hiddenPosition = undefined;
		window.removeEventListener('hashchange', this.handleHashChange);
		window.removeEventListener('popstate', this.handlePopState);
		window.removeEventListener('wheel', this.handleUserInput);
		window.removeEventListener('touchstart', this.handleUserInput);
		window.removeEventListener('pointerdown', this.handleUserInput);
		window.removeEventListener('pointerdown', this.handlePointerFocusStart, true);
		window.removeEventListener('click', this.handlePointerFocusEnd, true);
		window.removeEventListener('pointercancel', this.handlePointerFocusEnd, true);
		window.removeEventListener('keydown', this.handleScrollInterruptionKey);
		this.resizeObserver?.disconnect();
		this.resizeObserver = undefined;
		if (this.measureFrame) cancelAnimationFrame(this.measureFrame);
		if (this.hashFrame) cancelAnimationFrame(this.hashFrame);
		this.historyHashUrl = undefined;
		this.navigation = undefined;
		this.pointerFocusTarget = undefined;
		clearTimeout(this.pointerFocusTimer);
		this.pointerFocusTimer = undefined;
		this.cancelAnchorScroll();
		this.measureFrame = 0;
		this.hashFrame = 0;
		this.content.style.removeProperty('transform');
		this.spacer.style.removeProperty('height');
		this.container.classList.remove(ACTIVE_CLASS);
	}

	private readonly handleScrollFrame = (frame: StageScrollFrame) => {
		this.applyPosition(frame.scrollX, frame.scrollY);
	};

	private readonly handleResize = () => {
		this.scheduleMeasurement();
	};

	private readonly handleHashChange = (event: HashChangeEvent) => {
		const restoredByHistory = event.newURL === this.historyHashUrl;
		this.historyHashUrl = undefined;
		if (!restoredByHistory) this.scheduleHashNavigation();
	};
	private readonly handlePopState = () => {
		if (!this.writeHash) return;
		// History restoration wins over a fragment, including SvelteKit shallow entries.
		if (this.hashFrame) cancelAnimationFrame(this.hashFrame);
		this.hashFrame = 0;
		this.historyHashUrl = window.location.href;
		// Kit's shallow fragment entries do not run the route restoration hook.
		// Assembly destinations must still reacquire their bounded reading region.
		if (this.container.querySelector('[data-spatial-assembly-section]') && window.location.hash) {
			this.scheduleHashNavigation();
		}
	};
	// Refocusing the current tab can reveal its old focused element before
	// the fixed stage has a chance to measure. Never override navigation,
	// deliberate scrolling or a different history entry.
	private readonly handleVisibility = () => {
		if (this.resumeFrame) cancelAnimationFrame(this.resumeFrame);
		this.resumeFrame = 0;
		if (document.hidden) {
			this.hiddenPosition = !this.navigation && !this.anchorScrollFrame && window.scrollY > 0
				? { href: window.location.href, y: window.scrollY, focus: document.activeElement } : undefined;
			return;
		}
		if (!this.hiddenPosition) return;
		this.resumeFrame = requestAnimationFrame(() => {
			this.resumeFrame = 0;
			const saved = this.hiddenPosition;
			this.hiddenPosition = undefined;
			if (!saved || this.navigation || saved.href !== window.location.href || window.scrollY !== 0) return;
			this.measureExtentNow();
			window.scrollTo({ top: saved.y, behavior: 'instant' });
			syncStageScrollToNative();
		});
	};
	private readonly handleUserInput = () => {
		this.hiddenPosition = undefined;
		this.cancelAnchorScroll();
		if (this.navigation) this.navigation.interrupted = true;
	};
	private readonly handleScrollInterruptionKey = (event: KeyboardEvent) => {
		this.pointerFocusTarget = undefined;
		clearTimeout(this.pointerFocusTimer);
		this.pointerFocusTimer = undefined;
		if (SCROLL_INTERRUPTION_KEYS.has(event.key)) this.handleUserInput();
	};

	private readonly handlePointerFocusStart = (event: Event) => {
		clearTimeout(this.pointerFocusTimer);
		this.pointerFocusTimer = undefined;
		this.pointerFocusTarget = event.target instanceof Element && this.container.contains(event.target)
			? event.target : undefined;
	};

	private readonly handlePointerFocusEnd = () => {
		const target = this.pointerFocusTarget;
		// Click handlers may explicitly focus their activated link. Keep the
		// pointer association for the entire dispatch task: browsers can run
		// microtasks between capture and delegated bubble listeners.
		clearTimeout(this.pointerFocusTimer);
		this.pointerFocusTimer = setTimeout(() => {
			this.pointerFocusTimer = undefined;
			if (this.pointerFocusTarget === target) this.pointerFocusTarget = undefined;
		}, 0);
	};

	private readonly cancelAnchorScroll = () => {
		if (this.anchorScrollFrame) cancelAnimationFrame(this.anchorScrollFrame);
		this.anchorScrollFrame = 0;
		this.completeAnchorNavigation(true);
	};

	private completeAnchorNavigation(cancelled = false) {
		const targetId = this.anchorNavigationTargetId;
		if (!targetId) return;
		this.anchorNavigationTargetId = undefined;
		window.dispatchEvent(
			new CustomEvent(STAGE_ANCHOR_NAVIGATION_END_EVENT, { detail: { targetId, cancelled } })
		);
	}

	private readonly scheduleMeasurement = () => {
		if (!this.started || this.measureFrame) return;
		this.measureFrame = requestAnimationFrame(() => {
			this.measureFrame = 0;
			this.measureDocumentHeight();
		});
	};

	private readonly handleAnchorClick = (event: MouseEvent) => {
		if (
			this.navigation ||
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		const target =
			event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
		if (!target) return;

		const url = new URL(target.href, window.location.href);
		if (
			!url.hash ||
			url.origin !== window.location.origin ||
			url.pathname !== window.location.pathname ||
			url.search !== window.location.search
		)
			return;

		const element = this.getHashTarget(url.hash);
		if (!element) return;

		event.preventDefault();
		const animated =
			element.hasAttribute('data-spatial-split-section') ||
			target.hasAttribute('data-spatial-element-tab-id') ||
			target.hasAttribute('data-spatial-element-section-navigation');
		this.navigate(element, url, animated, target.hasAttribute('data-spatial-element-tab-id') ||
			target.hasAttribute('data-spatial-element-section-navigation'));
	};

	/** Use the same reading line as anchor navigation. A step change can
	 * resize the panel. Measure it after layout, without a new history entry. */
	revealSection(id: string, onlyIfClipped: boolean) {
		if (!this.started || this.navigation || this.anchorNavigationTargetId) return;
		const section = this.getHashTarget('#' + encodeURIComponent(id));
		if (!section?.hasAttribute('data-spatial-split-section')) return;
		const view = this.getScrollViewport(section);
		const rect = section.getBoundingClientRect();
		// In flow layouts the docked header reserves scroll margin on the
		// section itself. The 3XL reading pane sets scroll padding instead.
		const top = Math.max(view.top, Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0);
		if (onlyIfClipped && rect.top >= top - 1 && rect.bottom <= view.bottom + 1) return;
		if (Math.abs(this.getElementScrollTop(section) - this.scrollY) <= 1) return;
		this.scrollElementIntoView(section, false, true);
	}

	/** Explicit section actions use the same reading line and history as the tab bar. */
	navigateToSection(id: string) {
		if (!this.started || this.navigation) return false;
		const url = new URL(window.location.href);
		url.hash = encodeURIComponent(id);
		const element = this.getHashTarget(url.hash);
		if (!element?.hasAttribute('data-spatial-split-section')) return false;
		this.navigate(element, url, true);
		return true;
	}

	private navigate(element: HTMLElement, url: URL, animated: boolean, submenu = false) {
		const navigationHash =
			animated && element.hasAttribute('data-stage-scroll-top') ? '' : url.hash;
		// Section tabs change the reading position within the current page entry.
		const replaceHash = submenu || animated && !this.container.querySelector('[data-spatial-assembly-section]');
		if (window.location.hash !== navigationHash) {
			if (this.writeHash) {
				url.hash = navigationHash;
				this.writeHash(url, replaceHash);
			} else if (animated) {
				url.hash = navigationHash;
				if (replaceHash) history.replaceState(history.state, '', url);
				else history.pushState(history.state, '', url);
			} else {
				window.location.hash = navigationHash;
			}
		}
		this.scrollElementIntoView(element, false, animated);
	}

	private scheduleHashNavigation() {
		if (!this.started || this.hashFrame || this.navigation) return;
		this.hashFrame = requestAnimationFrame(() => {
			this.hashFrame = 0;
			const element = this.getHashTarget(window.location.hash);
			if (element) {
				this.scrollElementIntoView(element, false, element.hasAttribute('data-spatial-element-tab-target'));
			}
		});
	}

	private getHashTarget(hash: string) {
		if (!hash || hash === '#') return null;
		try {
			return this.container.querySelector<HTMLElement>(
				`#${CSS.escape(decodeURIComponent(hash.slice(1)))}`
			);
		} catch {
			return null;
		}
	}

	private readonly handleFocusIn = (event: FocusEvent) => {
		if (this.container.hasAttribute('data-stage-fullscreen')) return;
		if (this.navigation || !(event.target instanceof HTMLElement)) return;
		if (this.hiddenPosition?.focus === event.target) return;
		// A pointer has already reached this visible control. Recentering it on
		// focus would move the document before navigation captures its history
		// position, even when the caller used focus({ preventScroll: true }).
		if (this.pointerFocusTarget && (event.target.contains(this.pointerFocusTarget) ||
			this.pointerFocusTarget.contains(event.target))) return;
		// Corner controls are already clamped into the viewport. Their 10px inset
		// must not trigger document scrolling when focused before a fullscreen click.
		if (event.target.closest('[data-stage-corner-control]')) return;
		// Fixed media, pane chrome and portaled docks cannot be revealed by
		// document scrolling, even if an authored hit area crosses a viewport edge.
		if (event.target.closest('[data-stage-fixed-region], [data-stage-fixed-overlay]')) return;
		const rect = event.target.getBoundingClientRect();
		const viewport = this.getScrollViewport(event.target);
		if (
			rect.top >= viewport.top + FOCUS_VIEWPORT_MARGIN &&
			rect.bottom <= viewport.bottom - FOCUS_VIEWPORT_MARGIN
		)
			return;

		// Native fragment navigation can focus an entire section. Centering a
		// target taller than the reading area would hide its heading and first controls.
		this.scrollElementIntoView(event.target, rect.height < viewport.bottom - viewport.top);
	};

	private getElementScrollTop(element: HTMLElement, center = false) {
		const rect = element.getBoundingClientRect();
		const style = window.getComputedStyle(element);
		const scrollMarginTop = Number.parseFloat(style.scrollMarginTop) || 0;
		const documentTop = rect.top + this.scrollY;
		const viewport = this.getScrollViewport(element);
		if (element.hasAttribute('data-spatial-split-section')) {
			const focus = Number.parseFloat(style.getPropertyValue('--spatial-split-focus-y'));
			if (element.hasAttribute('data-spatial-inspection-section') && element.dataset.composition === 'split' && Number.isFinite(focus)) {
				return Math.max(0, documentTop - Math.max(viewport.top, focus - rect.height / 2));
			}
			return Math.max(0, documentTop + rect.height / 2 - (Number.isFinite(focus)
				? focus : (Math.max(viewport.top, scrollMarginTop) + viewport.bottom) / 2));
		}
		return Math.max(
			element.hasAttribute('data-stage-scroll-top')
				? 0
				: center
					? documentTop - viewport.top - (viewport.bottom - viewport.top - rect.height) * 0.5
					: documentTop - viewport.top - scrollMarginTop,
			0
		);
	}

	/** Paint clipping never changes document coordinates. A pane only declares
	 * the fixed obstructions which anchors and focused content must clear. */
	private getScrollViewport(element: HTMLElement) {
		const region = element.closest<HTMLElement>('[data-stage-scroll-viewport]');
		const style = region ? window.getComputedStyle(region) : undefined;
		const top = Math.min(window.innerHeight, Math.max(0, Number.parseFloat(style?.scrollPaddingTop ?? '') || 0));
		const bottomInset = Math.max(0, Number.parseFloat(style?.scrollPaddingBottom ?? '') || 0);
		return { top, bottom: Math.max(top, window.innerHeight - bottomInset) };
	}

	private scrollElementIntoView(element: HTMLElement, center = false, animated = false) {
		// Split poses and authored anchors share the centre of the reading region.
		const split = element.hasAttribute('data-spatial-split-section');
		const requestedY = this.getElementScrollTop(element, center || split);
		const targetY = animated ? Math.min(requestedY, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)) : requestedY;

		this.cancelAnchorScroll();
		if (animated) {
			this.anchorNavigationTargetId = element.id;
			window.dispatchEvent(
				new CustomEvent(STAGE_ANCHOR_NAVIGATION_EVENT, {
					detail: { targetId: element.id, targetY }
				})
			);
		}
		if (!animated || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			markStageScrollInput(animated ? 'navigation' : 'programmatic');
			window.scrollTo({ top: targetY, behavior: 'instant' });
			this.completeAnchorNavigation();
			return;
		}

		const startY = this.scrollY;
		const distance = targetY - startY;
		if (Math.abs(distance) < 0.5) {
			markStageScrollInput('navigation');
			window.scrollTo({ top: targetY, behavior: 'instant' });
			this.completeAnchorNavigation();
			return;
		}

		let startTime: number | undefined;
		const animate = (time: number) => {
			if (!this.started) return;
			startTime ??= time;
			const progress = Math.min((time - startTime) / STAGE_ANCHOR_SCROLL_DURATION_MS, 1);
			const scrollTop = startY + distance * easeStageAnchorScroll(progress);
			markStageScrollInput('navigation');
			window.scrollTo({ top: progress === 1 ? targetY : scrollTop, behavior: 'instant' });

			if (progress < 1) {
				this.anchorScrollFrame = requestAnimationFrame(animate);
			} else {
				this.anchorScrollFrame = 0;
				this.completeAnchorNavigation();
			}
		};

		this.anchorScrollFrame = requestAnimationFrame(animate);
	}

	private applyPosition(scrollX: number, scrollY: number) {
		this.scrollY = scrollY;
		this.content.style.transform = `translate3d(${-scrollX}px, ${-scrollY}px, 0)`;
	}

	private measureDocumentHeight() {
		const rect = this.content.getBoundingClientRect();
		// In split layout the pane defines the flow height. Its pinned siblings
		// translate with scrollY and can otherwise keep the old scroll extent
		// alive when resizing from a taller layout near the end of the page.
		const overflow = this.content.scrollHeight;
		const useFlow = overflow > Math.ceil(rect.height) && this.content.querySelector('[data-spatial-detail-pane]');
		const height = Math.max(useFlow ? rect.height : Math.max(overflow, rect.height), window.innerHeight);
		this.spacer.style.height = `${Math.ceil(height)}px`;
	}
}
