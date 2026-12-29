<script lang="ts">
	import { SpatialSurface, type SpatialListItem } from '@spatial-elements/sveltekit';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	let { items }: { items: SpatialListItem[] } = $props();
	let index = $state(0);
	const item = $derived(items[index]);
</script>

<SpatialSurface
	id="desk-products"
	target={{ material: 'Dusk' }}
	region={[0.14, 0.235, 0.72, 0.59]}
	resolution={[840, 280]}
	minWidth={214}
	interactive
>
	<div class="display">
		<a href={item.href}>
			<img src={item.fallbackImage} alt="" />
			<span>
				<small>On the desk · {index + 1} / {items.length}</small>
				<strong aria-live="polite">{item.title}</strong>
				<span class="open">View product <ArrowUpRight size={35} /></span>
			</span>
		</a>
		<button
			type="button"
			aria-label="Next desk product"
			onclick={() => (index = (index + 1) % items.length)}
		>
			<ArrowRight size={52} />
		</button>
	</div>
</SpatialSurface>

<style>
	.display {
		display: flex;
		align-items: center;
		height: 100%;
		gap: 18px;
		padding: 18px 26px 18px 18px;
		box-sizing: border-box;
		border: 2px solid #fff4;
		border-radius: 30px;
		background: #141931f5;
		color: #f5f5ff;
		box-shadow: 0 14px 40px #19112866;
	}
	a {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 34px;
		text-decoration: none;
		color: inherit;
		line-height: 1.1;
	}
	img {
		width: 264px;
		height: 240px;
		object-fit: contain;
		border-radius: 18px;
		background: #f2f2f7;
	}
	small {
		font-size: 30px;
		color: #b6bedb;
	}
	strong {
		display: block;
		font-size: 46px;
		margin-block: 14px 22px;
	}
	.open {
		display: flex;
		gap: 8px;
		align-items: center;
		font-size: 32px;
		color: #85f1d8;
	}
	button {
		display: grid;
		place-items: center;
		background: #ffffff19;
		color: inherit;
		width: 110px;
		height: 110px;
		border: 2px solid #fff6;
		border-radius: 50%;
		cursor: pointer;
	}
	button:hover {
		background: #85f1d8;
		color: #141931;
	}
	a:hover .open {
		text-decoration: underline;
	}
	:is(a, button):focus-visible {
		outline: 7px solid #85f1d8;
		outline-offset: 4px;
	}
</style>
