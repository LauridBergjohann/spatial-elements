<script lang="ts">
	import { onMount } from 'svelte';
	import Play from '@lucide/svelte/icons/play';
	import type { medium } from './media';
	let { clip }: { clip: Extract<ReturnType<typeof medium>, { kind: 'video' }> } = $props();
	let video: HTMLVideoElement;
	let ready = $state(false);
	let started = $state(false);
	onMount(() => {
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		let visible = false;
		let pausedByUser = false;
		let automatic = false;

		function stop() {
			// A native pause while still in view belongs to the viewer.
			if (!video.paused) {
				automatic = true;
				video.pause();
			}
		}
		function sync() {
			if (!visible || document.hidden) {
				stop();
				return;
			}
			if (!motion.matches && !pausedByUser && video.paused) {
				void video.play().catch(() => {
					/* Keep the explicit play action if autoplay is blocked. */
				});
			}
		}
		function onPause() {
			if (!automatic) pausedByUser = true;
			automatic = false;
		}
		function onPlay() {
			started = true;
			pausedByUser = false;
		}
		function onMotionChange() {
			if (motion.matches) stop();
			else sync();
		}
		video.muted = true;
		started = !video.paused;
		ready = true;
		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries.at(-1);
				visible = !!entry?.isIntersecting && entry.intersectionRatio >= 0.25;
				sync();
			},
			{ threshold: [0, 0.25] }
		);
		video.addEventListener('play', onPlay);
		video.addEventListener('pause', onPause);
		document.addEventListener('visibilitychange', sync);
		motion.addEventListener('change', onMotionChange);
		observer.observe(video);
		return () => {
			observer.disconnect();
			video.removeEventListener('play', onPlay);
			video.removeEventListener('pause', onPause);
			document.removeEventListener('visibilitychange', sync);
			motion.removeEventListener('change', onMotionChange);
		};
	});
	function start() {
		video.controls = true;
		video.focus({ preventScroll: true });
		void video.play().catch(() => {
			started = true;
		});
	}
</script>

<figure style:max-width={(21 * clip.width) / clip.height + 'rem'}>
	<figcaption>
		Video demo <span>
			· {clip.seconds.toFixed(1)} s{clip.simulated ? ' · Simulated input' : ''}
		</span>
	</figcaption>
	<div>
		<!-- Silent screen capture. The adjacent explanation describes the same actions. -->
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
			bind:this={video}
			controls={!ready || started}
			preload="none"
			muted
			loop
			playsinline
			width={clip.width}
			height={clip.height}
			poster={clip.poster}
			src={clip.src}
			aria-label={clip.label}
		>
			<a href={clip.src}>Open recording</a>
		</video>
		{#if ready && !started}
			<button type="button" aria-label={'Play video demo — ' + clip.label} onclick={start}>
				<span><Play size={26} fill="currentColor" aria-hidden="true" /></span>
			</button>
		{/if}
	</div>
</figure>

<style>
	figure {
		margin: 0;
	}
	figcaption {
		font-size: 0.875rem;
		line-height: 1.6;
		font-weight: 650;
		color: var(--ps-ink);
		margin-bottom: 0.55rem;
	}
	figcaption span {
		font-weight: 400;
		color: var(--ps-body);
	}
	div {
		position: relative;
	}
	video {
		display: block;
		width: 100%;
		height: auto;
		object-fit: contain;
		background: #15191b;
		border-radius: var(--ps-radius);
	}
	button {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		cursor: pointer;
		border-radius: var(--ps-radius);
	}
	button span {
		display: grid;
		place-items: center;
		width: 3.6rem;
		height: 3.6rem;
		border-radius: 50%;
		background: #102530e8;
		border: 2px solid #fff;
		color: white;
		box-shadow: 0 2px 10px #0004;
	}
	button:hover span,
	button:focus-visible span {
		background: #005e70;
	}
</style>
