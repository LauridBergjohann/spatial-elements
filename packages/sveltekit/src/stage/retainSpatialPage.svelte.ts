import { untrack } from 'svelte';

/** Call during component setup with the initial page data. Ignore transient
 * parent-only updates on exit, while accepting complete same-route updates. */
export function retainSpatialPage<T>(read: () => T, required: keyof T): () => T {
	let current = $state.raw(untrack(read));
	$effect.pre(() => {
		const next = read();
		if (next?.[required] !== undefined) current = next;
	});
	return () => current;
}
