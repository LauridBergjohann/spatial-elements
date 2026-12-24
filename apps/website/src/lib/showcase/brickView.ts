/** Keep the garage doors and the tractor visible in every initial view. */
export function brickView(id: string, azimuth = 35, elevation = 25) {
	const offset = id === 'brick-firestation' ? 90 : id === 'brick-volcano-truck' ? 30 : 0;
	return { azimuth: azimuth + offset, elevation };
}
