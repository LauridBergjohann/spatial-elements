/** A pending flight has first choice of this particular Kit navigation.
 * A reservation is not a guarantee of animation if the destination falls back. */
export type SpatialNavigationKind = 'hero' | 'portal' | 'html' | 'return';
type Navigation = { complete: Promise<unknown> };

// BeforeNavigate is a copy of OnNavigate. Both share complete, including on popstate.
const reservations = new WeakMap<Promise<unknown>, SpatialNavigationKind>();

export function reserveNavigation({ complete }: Navigation, kind: SpatialNavigationKind) {
	reservations.set(complete, kind);
	const release = () => reservations.delete(complete);
	void complete.then(release, release);
}

export function spatialNavigationKind({ complete }: Navigation) {
	return reservations.get(complete);
}
