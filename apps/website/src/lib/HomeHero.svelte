<script lang="ts">
	import { onMount } from 'svelte';
	import { Section, PrimaryButton, SecondaryButton } from '@page-sections/svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import Maximize from '@lucide/svelte/icons/maximize';

	let trailer: HTMLVideoElement;
	let enhanced = $state(false);
	let paused = $state(true);
	let fullscreen = $state(false);
	let wantsPlayback = true;

	function play() {
		trailer.play().catch(() => {
			// Autoplay can be blocked even for silent clips in power-saving mode.
			paused = trailer.paused;
		});
	}

	function togglePlayback() {
		wantsPlayback = trailer.paused;
		if (wantsPlayback) play();
		else trailer.pause();
	}

	onMount(() => {
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		enhanced = true;
		wantsPlayback = !motion.matches;
		let visible = false;
		function sync() {
			if (visible && wantsPlayback && !document.hidden) play();
			else trailer.pause();
		}
		function motionChanged() {
			wantsPlayback = !motion.matches;
			sync();
		}
		const observer = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			sync();
		});
		observer.observe(trailer);
		document.addEventListener('visibilitychange', sync);
		motion.addEventListener('change', motionChanged);
		return () => {
			observer.disconnect();
			document.removeEventListener('visibilitychange', sync);
			motion.removeEventListener('change', motionChanged);
		};
	});
</script>

<Section
	section={{ id: 'welcome', title: 'Spatial Elements', spacing: 'none', headingLevel: 1 }}
	inset={false}
>
	<div class="welcome">
		<div class="intro">
			<div class="eyebrow">Spatial Elements</div>
			<h1>Give your content <span>another dimension.</span></h1>
			<p>Interactive 3D experiences for modern websites.</p>
			<div class="actions">
				<PrimaryButton href="/showcase/">
					Explore the Showcase <ArrowRight size={19} aria-hidden="true" />
				</PrimaryButton>
				<SecondaryButton href="/features/">Features</SecondaryButton>
			</div>
		</div>
		<div class="film">
			<video
				bind:this={trailer}
				bind:paused
				aria-label="Spatial Elements trailer showing a collection, interactive tools and a workstation in light and dark mode"
				src="/assets/website/spatial-elements-teaser.mp4"
				poster="/assets/website/spatial-elements-teaser.webp"
				width="1280"
				height="720"
				muted
				loop
				playsinline
				preload="metadata"
				controls={!enhanced || fullscreen}
				onfullscreenchange={() => (fullscreen = document.fullscreenElement === trailer)}
			></video>
			{#if enhanced}
				<div class="controls">
					<button
						type="button"
						aria-label={paused ? 'Play trailer' : 'Pause trailer'}
						onclick={togglePlayback}
					>
						{#if paused}<Play size={17} />{:else}<Pause size={17} />{/if}
					</button>
					{#if document.fullscreenEnabled}
						<button
							type="button"
							aria-label="Watch trailer in fullscreen"
							onclick={() => trailer.requestFullscreen()}
						>
							<Maximize size={17} />
						</button>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</Section>

<style>
	.welcome {
		container: welcome / inline-size;
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		color: #f5fffc;
		background: radial-gradient(ellipse at 32% 120%, #0c4038, transparent 62%), #041417;
		border-radius: var(--ps-radius);
		overflow: hidden;
	}
	.intro {
		box-sizing: border-box;
		width: 40%;
		padding: 3.6cqw 1cqw 3.6cqw 3.6cqw;
	}
	.eyebrow {
		color: #81e7cd;
		font-size: clamp(0.8rem, 1cqw, 1rem);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		font-weight: 650;
	}
	h1 {
		margin: 0.3em 0;
		font-size: clamp(2.5rem, 4.35cqw, 4.5rem);
		line-height: 1.02;
		letter-spacing: -0.05em;
		font-weight: 800;
		color: inherit;
		text-wrap: balance;
	}
	h1 span {
		color: #74efd1;
	}
	p {
		margin: 0 0 1.5em;
		color: #d4e4e3;
		max-width: 31ch;
		font-size: clamp(1.05rem, 1.48cqw, 1.5rem);
		line-height: 1.4;
		text-wrap: balance;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		--ps-accent: #74efd1;
		--ps-on-accent: #04221d;
		--ps-ink: white;
	}
	.actions :global([data-variant='secondary']) {
		--ps-accent: white;
		--ps-section-standard: #ffffff0b;
		--ps-selection: #ffffff21;
		border-color: #ffffff65;
	}
	.film {
		position: relative;
		width: 60%;
	}
	video {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16/9;
		background: #031315;
	}
	.controls {
		position: absolute;
		bottom: 0.75rem;
		right: 0.75rem;
		display: flex;
		gap: 0.4rem;
	}
	button {
		display: grid;
		place-items: center;
		cursor: pointer;
		width: 40px;
		height: 40px;
		background: #051819b8;
		border: 1px solid #ffffff47;
		color: white;
		border-radius: 50%;
	}
	button:hover,
	button:focus-visible {
		background: #0b302d;
		color: #74efd1;
	}
	@container welcome (max-width: 62rem) {
		.intro,
		.film {
			width: 100%;
		}
		.intro {
			text-align: center;
			padding: clamp(2rem, 6cqw, 4rem) 1rem;
		}
		h1 {
			font-size: clamp(2rem, 7.3cqw, 4rem);
			max-width: 18ch;
			margin-inline: auto;
		}
		p {
			max-width: none;
			margin-inline: auto;
		}
		.actions {
			justify-content: center;
		}
	}
	@container welcome (max-width: 26rem) {
		.actions {
			gap: 0.5rem;
		}
		.actions :global(.ps-button) {
			padding: 0.6rem 0.8rem;
			font-size: 0.9rem;
		}
		.controls {
			right: 0.4rem;
			bottom: 0.4rem;
		}
		button {
			width: 34px;
			height: 34px;
		}
	}
</style>
