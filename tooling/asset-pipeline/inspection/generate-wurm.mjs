import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (file) => fs.readFile(path.join(root, file), 'utf8').then(JSON.parse);
const measured = await read('tooling/asset-pipeline/inspection/wurm-measurements.json');
const assets = await read('apps/website/src/lib/showcase/geometry-assets.json');
const housingDepths = await read('tooling/asset-pipeline/inspection/wurm-region-depths.json');
const output = path.join(root, 'apps/website/static/assets/inspection');
await fs.mkdir(output, { recursive: true });
const { asv101Inspection, asv101InspectionView, asv101Connections } =
	await import('../../../apps/website/src/lib/showcase/asv101Inspection.ts');
await fs.writeFile(
	path.join(output, 'wurm-asv101.json'),
	JSON.stringify(
		{
			id: 'wurm-asv101',
			title: 'Connections',
			anchor: 'connections',
			view: asv101InspectionView,
			introduction:
				'Explore the capacity-controller connections. The two control outputs belong to one functional group.',
			rows: asv101Connections.map((row) => ({
				...row,
				detail: `${row.detail} / ${row.terminals}`,
				targetIds: asv101Inspection.items.find((item) => item.id === row.id).targetIds
			})),
			definition: asv101Inspection,
			source: {
				url: 'https://infocenter.wurm.de/Content/Download/17404',
				label: 'ASV101 product information (PDF)'
			},
			provenance: {
				document: 'ASV101 V1.0.0, 2018-01, pp.3-4',
				note: 'Existing three pilot entries and four regions preserved. Added verified supply terminals 3-4.'
			}
		},
		null,
		2
	) + '\n'
);

const configurations = {
	'wurm-atv230': {
		document: 14490,
		revision: 'ATV230 Vx.x, 2017-04, pp.3-4',
		rows: [
			['supply', 'Power supply', '1-2', 'Module power input.', [[2, 3]]],
			['ac-valve', 'AC valve output', '3-4', 'Alternating-current valve connection.', [[4, 5]]],
			[
				'dc-valve',
				'DC valve output',
				'5-6',
				'Direct-current valve connection; alternative to the AC output.',
				[[6, 7]]
			],
			[
				'control',
				'Control input',
				'7-8',
				'Control signal from the refrigeration field module.',
				[[0, 1]]
			]
		]
	},
	'wurm-fkl003': {
		document: 17362,
		revision: 'FKL003 V3.60, 2018-01, pp.3-4',
		rows: [
			['supply', 'Power supply', '98-99', 'Module supply.', [[31, 32]]],
			[
				'bus',
				'CAN field bus',
				'BUS In / BUS Out / 1-4',
				'Three connections to the same field bus.',
				[[21, 22, 23, 24], [33], [34]]
			],
			[
				'analogue-input',
				'Analogue input',
				'44-47',
				'Pressure or humidity signal input and reference.',
				[[0, 1, 2, 3]]
			],
			[
				'analogue-output',
				'Analogue outputs',
				'41-43',
				'Continuous and pulse-width-modulated control outputs.',
				[[4, 5, 6]]
			],
			[
				'digital-input',
				'Digital inputs',
				'35-39',
				'Control inputs with their supply and reference.',
				[[7, 8, 9, 10, 11]]
			],
			[
				'temperature',
				'Temperature sensors',
				'21-29',
				'Temperature probe connections for the refrigerated units.',
				[[12, 13, 14, 15, 16, 17, 18, 19, 20]]
			],
			['load-feed', 'Output supply', '14', 'Common supply for the switched loads.', [[25]]],
			['fan', 'Fan', '15', 'Fan relay output.', [[26]]],
			['defrost-two', 'Defrost: second evaporator', '16', 'Second defrost relay output.', [[27]]],
			['defrost-one', 'Defrost: first evaporator', '17', 'First defrost relay output.', [[28]]],
			['eev', 'Expansion valve', '18', 'Semiconductor valve output.', [[29]]],
			['lighting', 'Lighting', '19', 'Cabinet lighting relay output.', [[30]]],
			[
				'display-two',
				'Second display / ECA',
				'DSP2 / ECA',
				'Display or ECA970 heater interface.',
				[[35]]
			],
			['display-one', 'First display', 'DSP1', 'External display interface.', [[36]]]
		]
	},
	'wurm-fkp003': {
		document: 37311,
		revision: 'FKP003 V3.7.0, 2023-05 download (diagram footer 2022-09), pp.3-4',
		rows: [
			['supply', 'Power supply', '11-12', 'Module supply.', [[22, 23]]],
			['bus', 'CAN field bus', '1-4', 'Communication with the master module.', [[18, 19, 20, 21]]],
			[
				'digital-input',
				'Digital inputs',
				'35-39',
				'Control inputs with their supply and reference.',
				[[0, 1, 2, 3, 4]]
			],
			['analogue-input', 'Analogue input', '33-34', 'Sensor signal input.', [[5, 6]]],
			[
				'superheat',
				'Superheat sensor',
				'31-32',
				'Temperature input for expansion-valve control.',
				[[7, 8]]
			],
			[
				'analogue-output',
				'Analogue outputs',
				'26-29',
				'Continuous and pulse-width-modulated control outputs.',
				[[9, 10, 11, 12]]
			],
			[
				'temperature',
				'Temperature sensors',
				'21-25',
				'Cold-location and evaporator temperature inputs.',
				[[13, 14, 15, 16, 17]]
			],
			['lighting', 'Lighting', '13-14', 'Cabinet lighting relay.', [[24, 25]]],
			['fan', 'Fan', '15-16', 'Fan relay.', [[26, 27]]],
			['defrost', 'Defrost', '17-18', 'Defrost relay.', [[28, 29]]],
			['eev', 'Expansion valve', '19', 'Semiconductor valve output.', [[30]]],
			['display', 'External display', 'DSP', 'Connection for the remote display.', [[31]]]
		]
	},
	'wurm-multigate3': {
		document: 36180,
		revision:
			'MULTIGATE3-SL V1.1.2, 2023-01, pp.3-4; same connector arrangement and METEOLINK fascia as model',
		rows: [
			['supply', 'Power supply', '18-19', 'Gateway supply.', [[24, 25]]],
			['day-input', 'Day operation input', '11-12', 'Day/night input.', [[17, 18]]],
			['alarm-one', 'Alarm / output 1', '13-15', 'First change-over output.', [[19, 20, 21]]],
			['output-four', 'Universal output 4', '16-17', 'Normally-open output.', [[22, 23]]],
			['alarm-two', 'Alarm / output 2', '21-23', 'Second change-over output.', [[26, 27, 28]]],
			['service-input', 'Service input', '58-59', 'Service or universal input.', [[0, 1]]],
			[
				'unused-terminal',
				'Unassigned terminal',
				'57',
				'Do not connect, as marked in the diagram.',
				[[2]]
			],
			['alarm-three', 'Alarm / output 3', '54-56', 'Third change-over output.', [[3, 4, 5]]],
			[
				'rs485',
				'Reserved RS485',
				'51-53',
				'Prepared interface; without function in this document revision.',
				[[6, 7, 8]]
			],
			['usb-device', 'USB device', 'Type B', 'Connection to FRIGODATA XP.', [[9]]],
			['usb-host', 'USB host', 'Type A', 'Firmware-update interface.', [[10]]],
			['lan', 'Ethernet', 'LAN 1', 'Network connection.', [[29]]],
			[
				'reserved-rj45',
				'Reserved network socket',
				'Unlabelled RJ45',
				'No LAN 2 function specified in this revision.',
				[[30]]
			],
			[
				'bus-one',
				'CAN communication bus 1',
				'26-29 / C-BUS 1',
				'Screw terminals and two modular sockets for the same CAN bus.',
				[[31, 32, 33, 34], [35], [36]]
			],
			[
				'bus-two',
				'CAN communication bus 2',
				'30-33 / C-BUS 2',
				'Screw terminals and two modular sockets for the second CAN bus.',
				[[11, 12, 13, 14], [15], [16]]
			]
		]
	}
};

// Arrays address the visually reviewed screw/connector measurements, not render mesh ordering.
for (const [id, config] of Object.entries(configurations)) {
	const pair = assets.find((a) => a.spatialElementId === id).pair;
	const points = measured[id];
	const targets = [];
	const rows = config.rows.map(([key, label, detail, description, groups]) => ({
		id: key,
		label,
		detail,
		description,
		targetIds: groups.map((indices, index) => {
			const targetId = `${key}-${index + 1}`;
			const positions = indices.map((i) => points[i].hit.point);
			const topFacing = points[indices[0]].view === 'top';
			const connector =
				(id === 'wurm-fkl003' && indices[0] >= 33) ||
				(id === 'wurm-fkp003' && indices[0] === 31) ||
				(id === 'wurm-multigate3' && [9, 10, 15, 16, 29, 30, 35, 36].includes(indices[0]));
			const min = [0, 1, 2].map((axis) => Math.min(...positions.map((p) => p[axis])));
			const max = [0, 1, 2].map((axis) => Math.max(...positions.map((p) => p[axis])));
			const center = min.map((v, axis) => (v + max[axis]) / 2);
			center[topFacing ? 1 : 2] = max[topFacing ? 1 : 2] + 0.0013;
			if (topFacing) center[2] += 0.0013;
			if (!topFacing) {
				const housing = housingDepths[id][targetId];
				assert.equal(
					housing.highSha256,
					pair.high.revision,
					'Re-measure changed terminal housings'
				);
				center[2] = housing.front + 0.0005;
			}
			const size = topFacing
				? [0.01, 0.0006, 0.006]
				: [max[0] - min[0] + (connector ? 0.01 : 0.0045), connector ? 0.008 : 0.006, 0.0006];
			targets.push({ id: targetId, region: { center, size } });
			return targetId;
		})
	}));
	await fs.writeFile(
		path.join(output, id + '.json'),
		JSON.stringify(
			{
				id,
				title: 'Connections',
				anchor: 'connections',
				view: { azimuth: 0, elevation: id === 'wurm-fkl003' ? 15 : 0, zoom: 1.05 },
				introduction:
					'Explore the documented connections. Select a row or point to a marked connector.',
				rows,
				definition: {
					frameRevision: pair.revision,
					items: rows.map(({ id, targetIds }) => ({ id, targetIds })),
					targets
				},
				source: {
					url: 'https://infocenter.wurm.de/Content/Download/' + config.document,
					label: 'Manufacturer connection diagram (PDF)'
				},
				provenance: {
					document: config.revision,
					pages: [3, 4],
					highSha256: pair.high.revision,
					lowSha256: pair.low.revision,
					measurementFile: 'tooling/asset-pipeline/inspection/wurm-measurements.json',
					coverage:
						'Connector positions checked against the actual canonical model. Buttons, address selectors, termination switches and LEDs are not connections. Regions follow the displayed terminal groups; electrical installation requires the manufacturer instructions.'
				}
			},
			null,
			2
		) + '\n'
	);
}
