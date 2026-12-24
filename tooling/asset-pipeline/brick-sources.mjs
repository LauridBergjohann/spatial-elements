import fs from 'node:fs';
import path from 'node:path';

export const builds = [
	['brick-police-micro', 'small-police-pickup-truck', 'Small Police Pickup Truck', -Math.PI / 2],
	['brick-police-medi', 'police-pickup-truck', 'Police Pickup Truck', -Math.PI / 2],
	['brick-police-maxi', 'big-police-pickup-truck', 'Big Police Pickup Truck', -Math.PI / 2],
	['brick-volcano-atv', 'volcano-all-terrain-vehicle', 'All Terrain Vehicle', 0],
	['brick-firestation', 'firestation-with-heliport', 'Fire Station with Heliport', Math.PI],
	['brick-volcano-truck', 'volcano-explorer-truck', 'Mobile Operations Center', 0]
].map(([id, slug, title, yaw]) => ({ id, slug, title, yaw }));

// Studio's CSV includes a trailing weight summary and quoted names with commas.
export function readParts(id) {
	const text = fs.readFileSync(
		new URL('../../apps/website/static/assets/assembly/' + id + '.csv', import.meta.url),
		'utf8'
	);
	return text
		.split(/\r?\n/)
		.slice(1)
		.map((line) => line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/))
		.filter((fields) => fields[2]?.endsWith('.dat'))
		.map(([number, , part, name, color, code, colorName, , count]) => ({
			id: part.toLowerCase() + ':' + code,
			number,
			color,
			colorName,
			count: Number(count),
			label: name.replace(/^"|"$/g, '').replaceAll('""', '"').trim()
		}));
}

export function sourceFile(input, slug, extension) {
	const directory = path.resolve(input, slug);
	const file = fs.readdirSync(directory).find((file) => file.endsWith('.' + extension));
	return file && path.join(directory, file);
}
