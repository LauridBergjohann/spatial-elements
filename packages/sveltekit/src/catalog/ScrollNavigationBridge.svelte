<script lang="ts">
	import { readCatalogLinkContext, readCatalogViewContext } from '@spatial-elements/core/catalog/catalogViewLink';
	import {
		EarlyNavigationCoordinator,
		type EarlyNavigationCancelReason,
		type EarlyNavigationHandle
	} from '@spatial-elements/core/catalog/EarlyNavigationCoordinator';
	import {
		afterNavigate,
		beforeNavigate,
		disableScrollHandling,
		goto,
		onNavigate,
		preloadData,
		pushState,
		replaceState
	} from '$app/navigation';
	import { navigating, page } from '$app/state';
	import type { BeforeNavigate, OnNavigate } from '$app/navigation';
	import { getContext, onDestroy, onMount, tick } from 'svelte';
	import { on } from 'svelte/events';
	import { CATALOG_ENDPOINTS, type CatalogEndpointRegistry } from '@spatial-elements/core/catalog/CatalogEndpointRegistry';
	import {
		CATALOG_SECTIONS,
		type CatalogSections,
		type CatalogSectionSnapshot
	} from '@spatial-elements/core/catalog/CatalogSections';
	import type {
		ScrollRestoreTarget,
		VirtualScrollController
	} from '@spatial-elements/core/stage/VirtualScrollController';
	import { subscribeStageScrollFrame, syncStageScrollToNative } from '@spatial-elements/core/stage/scrollFrame';
	import { resolveCatalogIntent } from '@spatial-elements/core/catalog/catalogRecipes';
	import { catalogTransitionViewportChanged, readCatalogTransitionViewport } from '@spatial-elements/core/catalog/catalogTransitionViewport';

	interface EntryState {
		id: string;
		focus?: string;
	}

	interface Props {
		getStage: () => HTMLElement;
		controller?: VirtualScrollController;
		onStart?: (navigation?: BeforeNavigate, anchor?: HTMLAnchorElement) => void;
		/** Starts only a source-only transition whose destination is already known. */
		onEarlyStart?: (source: URL, target: URL, clickTime: number) => EarlyNavigationHandle | undefined;
		/** Secure ownership synchronously. An already moving model may need one paint opportunity. */
		onCapture?: (navigation: OnNavigate, anchor?: HTMLAnchorElement) => Promise<void> | undefined;
		onInterrupt?: () => void;
		/** Cancel only a still-owned visual handoff after route commit; retain destination binding. */
		onInterruptCommitted?: (reason: EarlyNavigationCancelReason) => boolean;
		onSupersede?: (destination: URL) => void;
		onRestored?: (navigation: OnNavigate) => void | Promise<void>;
		handlesNavigation?: (navigation: OnNavigate) => boolean;
	}

	let { getStage, controller, onStart, onEarlyStart, onCapture, onInterrupt, onInterruptCommitted, onSupersede, onRestored, handlesNavigation }: Props =
		$props();
	const endpoints = getContext<CatalogEndpointRegistry | undefined>(CATALOG_ENDPOINTS);
	const sections = getContext<CatalogSections | undefined>(CATALOG_SECTIONS);
	const disconnectSections = sections?.connect({
		read: () => (page.state as { catalogSections?: CatalogSectionSnapshot }).catalogSections,
		write: (snapshot: CatalogSectionSnapshot) => {
			// Selection modifies only the current Kit entry; URL, scroll and unrelated state survive.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			replaceState(window.location.href, { ...page.state, catalogSections: snapshot });
		}
	});
	onDestroy(() => disconnectSections?.());
	let generation = 0;
	let pendingNavigation = false;
	let focusRevision = 0;
	// Keep the real focus for Tab order, history and assistive technology.
	// Browsers can turn :focus-visible on retroactively for a screenshot shortcut.
	let modality: 'keyboard' | 'pointer' | undefined;
	let quietTarget: HTMLElement | undefined;
	function clearQuietFocus() {
		quietTarget?.removeAttribute('data-spatial-quiet-focus');
		quietTarget = undefined;
	}
	function quietFocus(target: HTMLElement) {
		clearQuietFocus();
		quietTarget = target;
		target.setAttribute('data-spatial-quiet-focus', '');
	}
	let earlyReplayComplete: Promise<void> | undefined;
	// Kit invokes beforeNavigate after the click dispatch has finished. The DOM
	// event's composedPath is empty by then, so remember its original anchor now.
	const earlyAnchors = new WeakMap<Event, HTMLAnchorElement>();
	const earlyNavigation = new EarlyNavigationCoordinator({
		preload: async (destination, signal) => {
			// Give the just-submitted frame a paint opportunity before route
			// resolution and module loading compete for the same main thread.
			await new Promise<void>((resolve) => setTimeout(resolve, 0));
			signal.throwIfAborted();
			let timer: ReturnType<typeof setTimeout> | undefined;
			let abort: (() => void) | undefined;
			try {
				return await Promise.race([
					preloadData(destination),
					new Promise<never>((_resolve, reject) => {
						abort = () => reject(new Error('Early navigation interrupted'));
						if (signal.aborted) abort();
						else signal.addEventListener('abort', abort, { once: true });
						timer = setTimeout(() => reject(new Error('Early navigation preload deadline')), 15_000);
					})
				]);
			} finally {
				if (timer !== undefined) clearTimeout(timer);
				if (abort) signal.removeEventListener('abort', abort);
			}
		},
		// The absolute destination already includes Kit's configured base path.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		navigate: async (destination) => {
			const url = new URL(destination);
			if (url.origin !== location.origin && (url.protocol === 'https:' || url.protocol === 'http:')) {
				location.assign(url.href);
				return;
			}
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(destination);
		}
	});
	// This imperative history cache must not subscribe effects to per-frame position writes.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const entryPositions = new Map<string, { x: number; y: number }>();
	let active:
		| {
				controller: VirtualScrollController;
				token: object;
				complete?: Promise<void>;
				committed: boolean;
				interrupted: boolean;
		  }
		| undefined;
	let initial = $state<{ target: ScrollRestoreTarget; url: string }>();

	function entryState(): EntryState | undefined {
		return (page.state as { catalogScroll?: EntryState }).catalogScroll;
	}

	function newEntry(): EntryState {
		return { id: crypto.randomUUID() };
	}

	function ensureEntry() {
		// An empty relative URL drops the current fragment when resolved by Kit.
		// Preserve the browser's full URL while adding metadata to this history entry.
		if (!entryState()) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			replaceState(window.location.href, { ...page.state, catalogScroll: newEntry() });
		}
	}

	function rememberPosition() {
		const id = entryState()?.id;
		if (!id || !controller?.active) return;
		entryPositions.set(id, controller.readPositions().native);
		if (entryPositions.size > 100) entryPositions.delete(entryPositions.keys().next().value!);
	}

	function stopActive(destination?: URL, reason: EarlyNavigationCancelReason = 'superseded') {
		generation += 1;
		earlyNavigation.cancel(reason);
		earlyReplayComplete = undefined;
		if (active) {
			active.controller.endNavigation(active.token);
		}
		active = undefined;
		pendingNavigation = false;
		if (destination && onSupersede) {
			try {
				onSupersede(destination);
			} catch {
				interruptVisuals();
			}
		} else interruptVisuals();
	}

	function supportsEarlyStart(anchor: HTMLAnchorElement | undefined, target: URL, source: URL): boolean {
		if (!onEarlyStart || target.origin !== source.origin ||
			(target.pathname === source.pathname && target.search === source.search)) return false;
		// An author can declare a complete Dock endpoint. Arbitrary hashes still
		// need destination DOM, including short pages where native scrolling clamps.
		if (target.hash && target.hash !== '#overview' &&
			readCatalogLinkContext(anchor, target).targetPresentation !== 'dock') return false;
		return anchor instanceof HTMLAnchorElement && !anchor.closest(
			'[data-sveltekit-keepfocus], [data-sveltekit-noscroll], [data-sveltekit-replacestate], [data-sveltekit-reload]'
		);
	}

	// An eligible source can start moving in the activation task. Claim the
	// click only after the stage accepts the live source. Kit still owns the
	// one real navigation (including guards, errors and history) after preload.
	$effect(() => {
		if (!controller?.active || !page.url.searchParams.has('stagedNavigation')) return;
		return on(getStage(), 'click', (event) => {
			if (event.defaultPrevented || !event.cancelable || event.button !== 0 ||
				event.ctrlKey || event.shiftKey || event.altKey || event.metaKey ||
				pendingNavigation || navigating.to || active) return;
			const link = earlyAnchors.get(event);
			if (!link?.matches('a.primary-link[href], a.spatial-element-target[href], a[data-catalog-view][href]') ||
				link.matches('[role="button"], [download], [target], [rel~="external"], [data-scene-source], [data-hero-link]')) return;
			const target = new URL(link.href), source = new URL(page.url.href);
			if (!supportsEarlyStart(link, target, source)) return;
			let handle: EarlyNavigationHandle | undefined;
			try { handle = onEarlyStart?.(source, target, event.timeStamp); }
			catch { interruptVisuals(); }
			if (!handle) return;
			event.preventDefault();
			initial = undefined;
			rememberPosition();
			pendingNavigation = true;
			const epoch = ++generation;
			void earlyNavigation.start(target.href, handle).finally(() => {
				if (epoch === generation && !active) pendingNavigation = false;
			});
		});
	});

	function interruptInput(reason: EarlyNavigationCancelReason) {
		const binding = active;
		if (binding?.committed) {
			// goto may already be complete while its real source is still held for
			// destination binding/reveal. Do not invalidate that binding generation:
			// there is no successor navigation which could finish the current page.
			if (binding.interrupted || !onInterruptCommitted?.(reason)) return;
			binding.interrupted = true;
			focusRevision += 1;
			binding.controller.endNavigation(binding.token);
			return;
		}
		if (earlyNavigation.pending) stopActive(undefined, reason);
	}

	function interruptVisuals() {
		try {
			onInterrupt?.();
		} catch {
			// Visual cleanup must not prevent ordinary navigation.
		}
	}

	function focusDestination(navigation: OnNavigate) {
		const visible = (element?: HTMLElement | null) => {
			if (!element || element.closest('[inert], [aria-hidden="true"]')) return false;
			const rect = element.getBoundingClientRect();
			const style = getComputedStyle(element);
			return (
				rect.width > 0 &&
				rect.height > 0 &&
				rect.bottom > 0 &&
				rect.top < innerHeight &&
				style.visibility !== 'hidden'
			);
		};
		const intent =
			navigation.from && navigation.to
				? resolveCatalogIntent(navigation.from.url, navigation.to.url, navigation.type, endpoints?.navigation)
				: undefined;
		const card =
			intent?.direction === 'detail-to-list'
				? endpoints?.resolve({
						...intent.identity,
						slot: endpoints.getContentSlot(intent.identity) ?? 'catalog.card',
						role: 'container'
					})
				: undefined;
		const key = navigation.type === 'popstate' ? entryState()?.focus : undefined;
		const focused = key
			? (document.querySelector<HTMLElement>(`[data-catalog-focus-key="${CSS.escape(key)}"]`) ??
				document.getElementById(key))
			: undefined;
		const heading = Array.from(document.querySelectorAll<HTMLElement>('h1')).find(
			(element) => !element.closest('[inert], [aria-hidden="true"]')
		);
		let section: HTMLElement | null = null;
		if (navigation.type !== 'popstate' && navigation.to?.url.hash) {
			try {
				section = document.getElementById(decodeURIComponent(navigation.to.url.hash.slice(1)));
			} catch {
				/* Malformed fragments use the normal heading fallback. */
			}
		}
		const target =
			focused ??
			(navigation.type !== 'popstate' && visible(card) ? card : undefined) ??
			(visible(section)
				? (section?.querySelector<HTMLElement>('h1, h2, h3') ?? section)
				: undefined) ??
			heading ??
			document.querySelector<HTMLElement>('main');
		if (!target) return;
		const originalTabIndex = target.getAttribute('tabindex');
		const restoreTabIndex = () => target.removeAttribute('tabindex');
		if (originalTabIndex === null) {
			target.setAttribute('tabindex', '-1');
			// Removing tabindex while focused makes Chrome move focus back to body.
			target.addEventListener('blur', restoreTabIndex, { once: true });
		}
		// Restoring focus is not a fresh request to speculate on the spatialElement just left.
		target.setAttribute('data-catalog-restoring-focus', '');
		if (modality !== 'keyboard') quietFocus(target);
		try {
			target.focus({ preventScroll: true });
		} finally {
			target.removeAttribute('data-catalog-restoring-focus');
			if (quietTarget === target && document.activeElement !== target) clearQuietFocus();
		}
		if (originalTabIndex === null && document.activeElement !== target) {
			target.removeEventListener('blur', restoreTabIndex);
			restoreTabIndex();
		}
	}

	beforeNavigate((navigation) => {
		if (endpoints) endpoints.navigation.historyDelta = navigation.type === 'popstate' ? navigation.delta ?? 0 : 0;
		// A history entry can carry shallow metadata while restoring another page.
		// Kit calls these hooks for that full popstate navigation; keep its capture.
		if (navigation.shallow && navigation.type !== 'popstate') return;
		// The single permitted replay continues the existing visual ownership.
		// It must not run stopActive, onSupersede, or the generic feedback again.
		if (navigation.to && earlyNavigation.acceptReplay(navigation.to.url.href)) {
			earlyReplayComplete = navigation.complete;
			return;
		}
		// Once Kit has navigated during GPU startup, the initial scroll snapshot
		// is obsolete, even if Back takes us to the very same URL before init ends.
		initial = undefined;
		if (!pendingNavigation) rememberPosition();
		stopActive(navigation.to?.url, navigation.type === 'popstate' ? 'history' : navigation.willUnload ? 'leave' : 'superseded');
		pendingNavigation = true;
		const anchor = navigation.type === 'link' ? earlyAnchors.get(navigation.event) : undefined;
		if (controller?.active && !navigation.willUnload && navigation.to && navigation.from &&
			navigation.from.url.pathname !== navigation.to.url.pathname &&
			navigation.from.url.origin === navigation.to.url.origin) onStart?.(navigation, anchor);
		const epoch = generation;
		void navigation.complete
			.catch(() => {})
			.finally(() => {
				if (epoch === generation && !active) {
					pendingNavigation = false;
					interruptVisuals();
				}
			});
	});
	onDestroy(() => stopActive(undefined, 'destroyed'));
	onMount(() => {
		const rememberAnchor = (event: MouseEvent) => {
			const anchor = event.composedPath().find((node) => node instanceof HTMLAnchorElement);
			if (anchor instanceof HTMLAnchorElement) earlyAnchors.set(event, anchor);
		};
		const interrupt = () => interruptInput('interaction');
		const keydown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') interrupt();
			if (event.metaKey || event.ctrlKey || event.altKey) return;
			if (!['Tab', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
			modality = 'keyboard';
			clearQuietFocus();
		};
		const pointerdown = () => { modality = 'pointer'; };
		const focus = (event: FocusEvent) => {
			const target = event.target;
			if (quietTarget && target !== quietTarget) clearQuietFocus();
			if (modality === 'pointer' && target instanceof HTMLElement && target !== quietTarget &&
				target.closest('.catalog .ps-card'))
				quietFocus(target);
		};
		const blur = (event: FocusEvent) => {
			// OS screenshot tools temporarily take focus out of the entire window.
			if (event.target === quietTarget && document.hasFocus()) clearQuietFocus();
		};
		let viewport = readCatalogTransitionViewport();
		const resize = () => {
			const current = readCatalogTransitionViewport();
			const changed = catalogTransitionViewportChanged(viewport, current);
			viewport = current;
			if (changed) interruptInput('resize');
		};
		window.addEventListener('keydown', keydown, true);
		window.addEventListener('pointerdown', pointerdown, true);
		document.addEventListener('focusin', focus, true);
		document.addEventListener('focusout', blur, true);
		window.addEventListener('wheel', interrupt, { passive: true });
		window.addEventListener('touchmove', interrupt, { passive: true });
		window.addEventListener('resize', resize);
		document.addEventListener('click', rememberAnchor, true);
		return () => {
			window.removeEventListener('keydown', keydown, true);
			window.removeEventListener('pointerdown', pointerdown, true);
			document.removeEventListener('focusin', focus, true);
			document.removeEventListener('focusout', blur, true);
			clearQuietFocus();
			window.removeEventListener('wheel', interrupt);
			window.removeEventListener('touchmove', interrupt);
			window.removeEventListener('resize', resize);
			document.removeEventListener('click', rememberAnchor, true);
		};
	});

	$effect(() => {
		const complete = navigating.complete;
		if (complete && earlyReplayComplete && complete !== earlyReplayComplete && earlyNavigation.pending) {
			stopActive(navigating.to?.url);
			pendingNavigation = true;
		}
		// Kit skips beforeNavigate while another navigation is already in progress.
		// The public completion identity still changes when that operation is superseded.
		if (!complete || !active?.complete || complete === active.complete) return;
		stopActive(navigating.to?.url);
		pendingNavigation = true;
		if (controller?.active && navigating.to && navigating.from &&
			navigating.from.url.pathname !== navigating.to.url.pathname &&
			navigating.from.url.origin === navigating.to.url.origin) onStart?.();
		const epoch = generation;
		void complete
			.catch(() => {})
			.finally(() => {
				if (epoch === generation && !active) pendingNavigation = false;
			});
	});

	onNavigate((navigation) => {
		if (navigation.shallow && navigation.type !== 'popstate') return;
		const destination = navigation.to;
		if (!destination) return;
		const owner = controller;
		const handled = handlesNavigation
			? handlesNavigation(navigation)
			: navigation.from?.url.origin === destination.url.origin;
		if (!owner?.active || !handled) return;
		const anchor = navigation.type === 'link' ? earlyAnchors.get(navigation.event) : undefined;
		const viewContext = anchor
			? readCatalogLinkContext(anchor, destination.url)
			: navigation.type === 'popstate' ? {} : readCatalogViewContext(destination.url);
		const target: ScrollRestoreTarget =
			navigation.type === 'popstate' && destination.scroll
				? { ...destination.scroll }
				: { hash: destination.url.hash };
		const token = {};
		const epoch = ++generation;
		owner.beginNavigation(token);
		const binding: NonNullable<typeof active> = {
			controller: owner, token, complete: navigation.complete,
			committed: false, interrupted: false
		};
		active = binding;
		let firstPaint: Promise<void> | undefined;
		try {
			firstPaint = onCapture?.(navigation, anchor);
		} catch {
			if (epoch !== generation) return;
			interruptVisuals();
		}
		if (epoch !== generation || !owner.active) return;
		disableScrollHandling();

		// Do not return this promise: SvelteKit must commit before it can complete.
		void navigation.complete
			.then(async () => {
				binding.committed = true;
				await tick();
				// Kit queues fragment focus/history work after committing the page. Its
				// scroll correction must finish before our sole destination restoration.
				// A microtask/tick alone runs before that queued task (Kit 2.69.2).
				if (destination.url.hash) await new Promise<void>((resolve) => setTimeout(resolve, 0));
				if (epoch !== generation || !owner.active) return;
				if (!binding.interrupted) sections?.restore();
				let requestedSection = viewContext.targetSection;
				if (destination.url.hash) {
					try {
						requestedSection = decodeURIComponent(destination.url.hash.slice(1));
					} catch {
						requestedSection = undefined;
					}
				}
				if (!binding.interrupted && navigation.type !== 'popstate' && requestedSection && viewContext.spatialElementId)
					sections?.selectForView(requestedSection, viewContext.spatialElementId);
				await tick();
				if (epoch !== generation || !owner.active) return;
				owner.measureExtentNow();
				// An interrupted popstate may corrupt Kit's intermediate scroll snapshot.
				// Our bounded cache belongs to public page.state entry IDs, never URLs.
				const saved =
					navigation.type === 'popstate' ? entryPositions.get(entryState()?.id ?? '') : undefined;
				const restored = binding.interrupted ? undefined : owner.restoreTarget(saved ?? target, token);
				if (!restored && !binding.interrupted) syncStageScrollToNative();
				ensureEntry();
				const revision = focusRevision;
				if (!binding.interrupted) endpoints?.restoreFocus(entryState()?.focus);
				const origin = sections?.getOrigin();
				if (!binding.interrupted) endpoints?.restoreOrigin(origin);
				await onRestored?.(navigation);
				if (!binding.interrupted && restored && epoch === generation && owner.active && revision === focusRevision) {
					focusDestination(navigation);
				}
			})
			.catch(() => {
				// Canceled navigations have no destination to restore.
			})
			.finally(() => {
				owner.endNavigation(token);
				if (active?.token === token) active = undefined;
				if (epoch === generation) {
					pendingNavigation = false;
					rememberPosition();
				}
			});
		return firstPaint;
	});

	afterNavigate((navigation) => {
		if (navigation.type !== 'enter' || !navigation.to) return;
		const entry = performance.getEntriesByType('navigation')[0] as
			PerformanceNavigationTiming | undefined;
		const restoreHistory = entry?.type === 'reload' || entry?.type === 'back_forward';
		initial = {
			target:
				restoreHistory && navigation.to.scroll
					? { ...navigation.to.scroll }
					: { hash: navigation.to.url.hash },
			url: navigation.to.url.href
		};
	});

	$effect(() => {
		const owner = controller;
		if (!owner?.active) return;
		const previousWriter = owner.writeHash;
		owner.writeHash = (url, replace) => {
			// The controller supplies the absolute current URL with only its fragment changed.
			// It already includes the application base path; route resolution would apply it again.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			if (replace) replaceState(url, { ...page.state, catalogScroll: entryState() ?? newEntry() });
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			else pushState(url, { ...page.state, catalogScroll: newEntry() });
		};
		const saveFocus = (event: FocusEvent) => {
			focusRevision += 1;
			if (active || pendingNavigation || !(event.target instanceof HTMLElement)) return;
			const focus = event.target.dataset.catalogFocusKey || event.target.id;
			if (!focus) return;
			// Preserve the current fragment and already resolved application base path.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			replaceState(window.location.href, {
				...page.state,
				catalogScroll: { ...(entryState() ?? newEntry()), focus }
			});
		};
		const stopFrames = subscribeStageScrollFrame(() => {
			if (!active && !pendingNavigation) rememberPosition();
		});
		document.addEventListener('focusin', saveFocus);
		return () => {
			stopFrames();
			owner.writeHash = previousWriter;
			document.removeEventListener('focusin', saveFocus);
		};
	});

	$effect(() => {
		const owner = controller;
		const start = initial;
		if (!owner?.active || !start) return;
		initial = undefined;
		const token = {};
		const epoch = generation;
		owner.beginNavigation(token);
		active = { controller: owner, token, committed: true, interrupted: false };
		void tick()
			.then(() => {
				if (epoch !== generation || !owner.active || location.href !== start.url) return;
				owner.measureExtentNow();
				owner.restoreTarget(start.target, token);
				ensureEntry();
			})
			.finally(() => {
				owner.endNavigation(token);
				if (active?.token === token) active = undefined;
				if (epoch === generation) rememberPosition();
			});
	});
</script>

<style>
	:global([data-spatial-quiet-focus]:focus),
	:global(.ps-card [data-spatial-quiet-focus]:focus::after) {
		outline: none !important;
	}
</style>
