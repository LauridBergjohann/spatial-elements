<script lang="ts">
	const screens = [
		['xs', 'Smartphone', 390, 844],
		['m', 'Tablet', 1024, 768],
		['xl', 'Laptop', 1650, 1040],
		['3xl', 'Ultrawide', 2400, 1040]
	] as const;
</script>

<div class="screens">
	{#each screens as [size, title, width, height]}
		<figure>
			<div class="device" data-size={size}>
				<img
					src={'/assets/features/keyboard-' + size + '.webp'}
					{width}
					{height}
					alt={'ERGO K860 product page on a ' + title.toLowerCase() + ' display'}
					loading="lazy"
				/>
			</div>
			<figcaption>
				<strong>{size.toUpperCase()}</strong>{title}<small>{width} × {height}</small>
			</figcaption>
		</figure>
	{/each}
</div>

<style>
	.screens {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1rem;
		margin: 1.4rem 0 1.6rem;
	}
	figure {
		margin: 0;
		padding: 1rem 0.7rem;
		border-radius: var(--ps-radius);
		background: var(--ps-section-muted);
		border: 1px solid var(--ps-border, #909ba855);
		text-align: center;
		container-type: inline-size;
	}
	.device {
		height: 82cqw;
		display: grid;
		place-items: center;
		align-content: center;
		margin: 0.45rem auto 1rem;
	}
	img {
		display: block;
		width: 100%;
		height: auto;
		box-sizing: border-box;
		border-radius: 4px;
		box-shadow: 0 3px 6px #0002;
		border: clamp(2px, 1.25cqw, 5px) solid #242b31;
		outline: 1px solid #96a4ad;
	}
	[data-size='xs'] img {
		width: 39%;
		border-radius: 5cqw;
	}
	[data-size='m'] img {
		border-radius: 4cqw;
		width: 95%;
		border-width: 2cqw;
	}
	[data-size='xl'] img {
		width: 88%;
		border-radius: 1.8cqw 1.8cqw 0 0;
	}
	[data-size='xl']::after,
	[data-size='3xl']::after {
		content: '';
		display: block;
		width: 100%;
		height: 2.5cqw;
		background: linear-gradient(90deg, #83939c, #c3ccd2 30%, #919ca5);
		border-radius: 0 0 4cqw 4cqw;
	}
	[data-size='3xl']::after {
		width: 38%;
		height: 16cqw;
		clip-path: polygon(36% 0, 64% 0, 68% 84%, 100% 89%, 100% 100%, 0 100%, 0 89%, 32% 84%);
	}
	figcaption {
		display: grid;
		gap: 0.22rem;
		font-weight: 550;
	}
	strong {
		font-size: 1.18rem;
		color: var(--ps-accent);
	}
	small {
		font-weight: 400;
	}
	@container ps-content (max-width:850px) {
		.screens {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.65rem;
		}
	}
</style>
