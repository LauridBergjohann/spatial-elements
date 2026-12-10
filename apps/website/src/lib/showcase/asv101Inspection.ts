import type { SpatialInspectionDefinition, SpatialSectionView } from '@spatial-elements/sveltekit';

// Verified against ASV101 V1.0.0, 2018-01, diagram p.3:
// https://infocenter.wurm.de/Content/Download/17403
// Coordinates are metres in pair asv101-metres-front-1 (assetToFrame applied).
// High GLB SHA256: 867b688080209a3042959a6869f8eb082e19f75236696ac092656b9cb88ae1cd.
// Measured from connected screw-head geometry (not mesh names or traversal IDs):
// raw top screw centres x=-.01777709,-.01269552,-.00762277,-.00254414,
// .00253743,.00761312,.01269175,.01777332; y=.03767019, max z=.02060254.
// Bottom pair y=-.03767164. Terminal housing max z=.02157242.
// assetToFrame translates by [-.00000105325,.00300000039,-.02948133018].
// The shallow slabs sit just above the terminal housings, with a matching visible/pick area.
export const asv101Inspection: SpatialInspectionDefinition = {
	frameRevision: 'asv101-metres-front-1',
	items: [
		{ id: 'control-outputs', targetIds: ['out1', 'out2'] },
		{ id: 'operation-feedback', targetIds: ['operation-feedback'] },
		{ id: 'control-input', targetIds: ['control-input'] },
		{ id: 'power-supply', targetIds: ['power-supply'] }
	],
	targets: [
		{
			id: 'out1',
			region: { center: [-0.01523736, 0.04067019, -0.00748133], size: [0.0096, 0.006, 0.0006] }
		},
		{
			id: 'out2',
			region: { center: [-0.00508451, 0.04067019, -0.00748133], size: [0.0096, 0.006, 0.0006] }
		},
		{
			id: 'operation-feedback',
			region: { center: [0.01523148, 0.04067019, -0.00748133], size: [0.0096, 0.006, 0.0006] }
		},
		{
			id: 'power-supply',
			region: { center: [0.00507422, 0.04067019, -0.00748133], size: [0.0096, 0.006, 0.0006] }
		},
		{
			id: 'control-input',
			region: { center: [-0.01523442, -0.03467164, -0.00748133], size: [0.0096, 0.006, 0.0006] }
		}
	]
};
export const asv101InspectionView: SpatialSectionView = { azimuth: 0, elevation: 0, zoom: 1.15 };
export const asv101Connections = [
	{
		id: 'power-supply',
		label: 'Power supply',
		detail: '230 V AC',
		terminals: '3-4',
		description: 'Supply for the module and its electronic control outputs.'
	},
	{
		id: 'control-outputs',
		label: 'Control outputs',
		detail: 'Out1 / Out2',
		terminals: '7-8 / 5-6',
		description: "Electronic outputs for controlling the compressor's capacity-regulating valves."
	},
	{
		id: 'operation-feedback',
		label: 'Operation feedback',
		detail: 'Enable signal',
		terminals: '1-2',
		description: 'Compressor operating feedback used to enable the two control outputs.'
	},
	{
		id: 'control-input',
		label: '0–10 V control input',
		detail: 'Analog input',
		terminals: '9-10',
		description: 'Analog input for the capacity-control signal.'
	}
];
