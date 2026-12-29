<script lang="ts">
	import { SpatialBackdrop, retainSpatialPage } from '@spatial-elements/sveltekit';

	let data = $state<{ title?: string }>({ title: 'Desk' });
	const current = retainSpatialPage(() => data, 'title');
	let theme = $state('light');
	const jobs = new Map<string, () => void>();

	function prepare(node: HTMLElement, signal: AbortSignal) {
		const name = theme;
		signal.addEventListener('abort', () => (node.dataset.aborted = name));
		return new Promise<void>((resolve, reject) => {
			if (name === 'failed') reject(new Error('Unavailable image'));
			else jobs.set(name, resolve);
		});
	}
</script>

<h1>{current().title}</h1>
<button onclick={() => (data = { title: 'Workshop' })}>Change model</button>
<button onclick={() => (data = {})}>Parent only</button>
<button onclick={() => (theme = 'dark')}>Dark</button>
<button onclick={() => jobs.get('light')?.()}>Late light</button>
<button onclick={() => jobs.get('dark')?.()}>Finish dark</button>
<button onclick={() => (theme = 'failed')}>Failed decode</button>
<div style="position:relative;width:300px;height:200px">
	<SpatialBackdrop
		id="lake"
		{prepare}
		layout={{ resolution: [300, 200], focus: [150, 100], anchor: [0.5, 0.5] }}
	>
		<svg width="300" height="200"><rect width="300" height="200" fill="#435372" /></svg>
	</SpatialBackdrop>
</div>
