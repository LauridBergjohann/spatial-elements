import assert from 'node:assert/strict';

const normalize = (name) => name.trim().replaceAll('\\', '/').toLowerCase();
/** Count only instantiated model references; stop at real library part boundaries. */
export function brickInventory(text, modelId, replacements = {}) {
	const models = new Map();
	let current;
	for (const line of text.split(/\r?\n/)) {
		const file = line.match(/^0 FILE (.+)$/);
		if (file) {
			current = { name: normalize(file[1]), refs: [], step: 0 };
			assert.ok(!models.has(current.name), 'Duplicate embedded model');
			models.set(current.name, current);
		} else if (line.startsWith('0 FlexibleBrick: ')) {
			current.part = normalize(line.slice(17));
		} else if (line === '0 STEP') {
			current.step++;
		} else if (/^1\s/.test(line)) {
			assert.ok(current, 'Expected MPD FILE declaration');
			const fields = line.trim().split(/\s+/);
			current.refs.push({
				step: current.step,
				reference: normalize(fields.slice(14).join(' ')),
				color: Number(fields[1])
			});
		}
	}
	const instances = [];
	function visit(name, inherited, route, ancestors) {
		assert.ok(!ancestors.includes(name), 'Cyclic embedded model: ' + name);
		const model = models.get(name);
		return model.refs.map((ref, index) => {
			const color = ref.color === 16 ? inherited : ref.color;
			assert.ok(Number.isInteger(color) && color >= 0, 'Unresolved LDraw color');
			const address = [...route, index];
			const sub = models.get(ref.reference);
			if (sub && !sub.part)
				return { ...ref, children: visit(ref.reference, color, address, [...ancestors, name]) };
			const original = sub?.part ?? ref.reference;
			const instance = {
				id: `${modelId}:${address.join('.')}`,
				original,
				rendered: sub ? ref.reference : (replacements[original] ?? original),
				color,
				itemId: `${original}:${color}`
			};
			instances.push(instance);
			return { ...ref, instance };
		});
	}
	const tree = visit(models.keys().next().value, 16, [], []);
	// Studio numbers each sub-build before its attachment to the parent.
	// Repeated copies in one step share instructions (e.g. all four wheels).
	function sequence(nodes) {
		const steps = [];
		for (const group of Map.groupBy(nodes, (node) => node.step).values()) {
			const additions = [];
			const submodels = Map.groupBy(
				group.filter((node) => node.children),
				(node) => node.reference
			);
			for (const copies of submodels.values()) {
				const parts = copies.map((copy) => sequence(copy.children));
				for (let i = 0; i < parts[0].length; i++) steps.push(parts.flatMap((copy) => copy[i]));
			}
			for (const node of group) if (node.instance) additions.push(node.instance.id);
			if (additions.length) steps.push(additions);
		}
		return steps;
	}
	return { instances, tree, steps: sequence(tree) };
}

/** LDrawLoader retains reference groups in file order. Verify each boundary, never infer from materials. */
export function bindBrickInstances(group, tree) {
	const children = group.children.filter((child) => child.isGroup);
	assert.equal(children.length, tree.length, 'Loader/reference tree mismatch');
	children.forEach((child, index) => {
		const entry = tree[index];
		assert.equal(normalize(child.userData.fileName), entry.instance?.rendered ?? entry.reference);
		if (entry.instance) child.userData.inspectionInstance = entry.instance.id;
		else bindBrickInstances(child, entry.children);
	});
}

export function ldrawColors(text) {
	return new Map(
		[...text.matchAll(/^0\s+!COLOUR\s+(\S+)\s+CODE\s+(\d+)\s+VALUE\s+(#[\da-f]+).*$/gim)].map(
			(match) => [Number(match[2]), { name: match[1].replaceAll('_', ' '), hex: match[3] }]
		)
	);
}
