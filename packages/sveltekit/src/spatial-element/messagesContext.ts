import { getContext, setContext } from 'svelte';
import { resolveSpatialMessages, type SpatialMessagesInput } from '@spatial-elements/core/spatial-element/messages';

const MESSAGES = Symbol('spatial-messages');
export function provideSpatialMessages(read: () => SpatialMessagesInput | undefined) {
	setContext(MESSAGES, read);
}
export function useSpatialMessages() {
	const read = getContext<(() => SpatialMessagesInput | undefined) | undefined>(MESSAGES);
	return () => resolveSpatialMessages(read?.());
}

// Only replace tokens from the template. User text may itself contain braces or $&.
export function messageText(template: string, values: Record<string, string | number>) {
	return template.replace(/\{(\w+)\}/g, (token, key: string) =>
		Object.hasOwn(values, key) ? String(values[key]) : token);
}
