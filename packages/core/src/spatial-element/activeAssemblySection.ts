/** Unlike a camera pose, a partial build must never persist into ordinary content. */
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
