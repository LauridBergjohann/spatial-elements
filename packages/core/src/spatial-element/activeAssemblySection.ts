/** Controls and menu ownership remain bounded to the instruction section. */
export function resolveActiveAssemblySection(
	bounds: readonly { id: string; top: number; bottom: number; assembly: boolean }[],
	focus: number, scrollY: number, maxY: number, overviewEnd: number
) {
	if (scrollY <= Math.max(1, overviewEnd)) return undefined;
	// A short final section can be fully visible without ever crossing the focus.
	const candidate = maxY > 0 && scrollY >= maxY - 1
		? bounds.at(-1) : bounds.find(bound => bound.top <= focus && bound.bottom > focus);
	return candidate?.assembly ? candidate.id : undefined;
}

/** Scroll-owned presentation, independent of which section can accept input.
 * Reach the selected build near the section centre. Like its camera pose, the
 * final spatial section holds through trailing ordinary content. */
export function resolveAssemblyPresentation(
	bounds: readonly { id: string; top: number; bottom: number; assembly: boolean; spatial?: boolean }[],
	focus: number, scrollY: number, maxY: number, overviewEnd: number, readingHeight: number
): { id: string; progress: number; side: 'enter' | 'exit' } | undefined {
	const clamp = (n: number) => Math.max(0, Math.min(1, n));
	const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
	for (let index = 0; index < bounds.length; index++) {
		const bound = bounds[index];
		if (!bound.assembly) continue;
		const boundary = bound.top + scrollY - focus;
		const start = Math.max(1, overviewEnd, boundary - readingHeight * 0.3);
		const last = !bounds.slice(index + 1).some(next => next.spatial || next.assembly);
		const end = last ? Infinity : Math.min(maxY, bound.bottom + scrollY - focus);
		if (scrollY <= start || scrollY >= end) continue;
		const centre = Math.min(maxY, (bound.top + bound.bottom) / 2 + scrollY - focus, start + (end - start) * 0.65);
		const enterEnd = Math.min(centre, Math.max(start + 1, boundary + readingHeight * 0.15));
		const exitStart = last ? Infinity : Math.max(centre, end - readingHeight * 0.25);
		const progress = Math.min(ease((scrollY - start) / Math.max(1, enterEnd - start)),
			last ? 1 : ease((end - scrollY) / Math.max(1, end - exitStart)));
		return { id: bound.id, progress, side: scrollY <= centre ? 'enter' : 'exit' };
	}
	return undefined;
}
