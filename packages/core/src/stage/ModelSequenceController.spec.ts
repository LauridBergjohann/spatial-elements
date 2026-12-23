import { AssemblyFocus } from './AssemblyFocus.js';
import { describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { prepareMinimapModel, disposeMinimapModelMaterials } from './minimap/MinimapModel.js';
import {
	ModelSequenceController,
	restoreModelSequenceVisibility
} from './ModelSequenceController.js';

function model(steps = 3) {
	const root = new Group();
	for (let step = 1; step <= steps; step++) {
		const node = new Group();
		node.userData.spatialSequenceStep = step;
		root.add(node);
	}
	return root;
}
describe('instance model sequences', () => {
	it('wipes the focus finish even on the last step, restoring it after a failed complete capture', () => {
		const root = model(), focus = new AssemblyFocus(), sequence = new ModelSequenceController();
		sequence.configure('car', { steps: 3 });
		sequence.sync([{root, step: 3, blend: 0.6}]);
		expect(sequence.transition(root)).toBeUndefined();
		focus.update(3, 0, false, false);
		expect(sequence.transition(root, focus.active)).toEqual({progress: 0.6});
		const weights: number[] = [];
		expect(() => focus.withEndpoint(true, () => {
			weights.push(focus.amount(root.children[0]));
			throw Error('interrupted draw');
		})).toThrow('interrupted draw');
		focus.withEndpoint(false, () => weights.push(...root.children.map(n => focus.amount(n))));
		expect(weights).toEqual([0, 1, 1, 0]);
	});
	it('completes only retained build steps on the way back to the table', () => {
		const root = model(4), preview = model(4);
		root.children[2].visible = false;
		const sequence = new ModelSequenceController();
		sequence.configure('car', { steps: 4 });
		sequence.applyStep(1);
		sequence.sync([root, preview]);
		const apply = sequence.retainSteps([root])!;
		sequence.reset();
		apply(0);
		expect(root.children.map(n => n.visible)).toEqual([true, false, false, false]);
		expect(preview.children.every(n => n.visible)).toBe(true);
		apply(0.5);
		expect(root.children.map(n => n.visible)).toEqual([true, true, false, false]);
		apply(1);
		expect(root.children.map(n => n.visible)).toEqual([true, true, false, true]);
	});

	it('renders endpoints without changing materials and restores visibility after a failed draw', () => {
		const root = model(), material = new MeshBasicMaterial({ opacity: 0.8, transparent: true });
		const geometry = new BoxGeometry();
		for (const part of root.children) part.add(new Mesh(geometry, material));
		root.children[2].visible = false;
		const sequence = new ModelSequenceController(); sequence.configure('brick', { steps: 3 });
		const sync = (blend: number) => sequence.sync([{ root, step: 1, blend }]);
		for (const progress of [0, 0.25, 0.75, 0.5]) {
			sync(progress);
			expect(root.children.map(n => n.visible)).toEqual([true, true, false]);
			for (const part of root.children) expect((part.children[0] as Mesh).material).toBe(material);
			expect(material.opacity).toBe(0.8);
		}
		expect(sequence.transition(root)).toEqual({ progress: 0.5 });
		expect(() => sequence.withEndpoint([root], false, () => {
			expect(root.children.map(n => n.visible)).toEqual([true, false, false]);
			sequence.withEndpoint([root], true, () => expect(root.children.map(n => n.visible)).toEqual([true, true, false]));
			expect(root.children[1].visible).toBe(false);
			throw new Error('render failed');
		})).toThrow('render failed');
		expect(root.children.map(n => n.visible)).toEqual([true, true, false]);
		sync(1); expect(sequence.transition(root)).toBeUndefined();
		expect(root.children.map(n => n.visible)).toEqual([true, false, false]);
		const preview = root.clone(true); restoreModelSequenceVisibility(preview);
		expect(preview.children.map(n => n.visible)).toEqual([true, true, false]);
		const materials = prepareMinimapModel(preview);
		sequence.sync([{ root, step: 1, blend: 1 }, { root: preview, step: 1, blend: 0.5 }]);
		materials.forEach(state => state.setOpacity(0.5));
		expect((preview.children[1].children[0] as Mesh<BoxGeometry, MeshBasicMaterial>).material.opacity).toBeCloseTo(0.4);
		sequence.reset();
		expect(root.children.map(n => n.visible)).toEqual([true, true, false]);
		expect(material.opacity).toBe(0.8);
		disposeMinimapModelMaterials(preview); geometry.dispose(); material.dispose();
	});
	it('binds distinct main/preview states, tracks revisions and synchronizes late clones before rendering', () => {
		const source = model(), main = source.clone(true), preview = source.clone(true), blur = source.clone(true);
		source.children[2].visible = main.children[2].visible = preview.children[2].visible = blur.children[2].visible = false;
		const sequence = new ModelSequenceController();
		sequence.configure('brick', { steps: 3 });
		sequence.applyStep(1); // retained before availability
		const roots = (step: number) => [main, { root: preview, step }, { root: blur, step }];
		sequence.sync(roots(3));
		expect(main.children.map(n => n.visible)).toEqual([true, false, false]);
		for (const root of [preview, blur, source]) expect(root.children.map(n => n.visible)).toEqual([true, true, false]);
		sequence.sync(roots(1));
		expect([...sequence.changedRoots]).toEqual([preview, blur]);
		expect(sequence.sync(roots(1))).toBe(false);
		const late = main.clone(true);
		restoreModelSequenceVisibility(late);
		expect(late.children.map(n => n.visible)).toEqual([true, true, false]);
		sequence.sync([...roots(1), late]);
		expect(late.children.map(n => n.visible)).toEqual([true, false, false]);
		sequence.applyStep(3); sequence.sync(roots(3));
		expect(sequence.changedRoots.has(late)).toBe(true); // released instance restored explicitly
		for (const root of [main, preview, blur, late]) expect(root.children.map(n => n.visible)).toEqual([true, true, false]);
	});
	it('keeps Low, late High and minimaps in the same step without changing the source or its frame', () => {
		const source = model(),
			low = source.clone(true),
			high = source.clone(true),
			minimap = low.clone(true);
		const sequence = new ModelSequenceController();
		sequence.configure('a', { steps: 3 });
		expect(sequence.setStep('a', 1)).toBe(false);
		sequence.sync([low]);
		expect(sequence.setStep('a', 1)).toBe(true);
		sequence.sync([low, high, minimap]);
		for (const root of [low, high, minimap])
			expect(root.children.map((n) => n.visible)).toEqual([true, false, false]);
		expect(source.children.every((n) => n.visible)).toBe(true);
		expect(low.position.toArray()).toEqual([0, 0, 0]);
		expect(sequence.sync([low, high, minimap])).toBe(false);
	});
	it('restores visibility on release and rejects commands from the previous element', () => {
		const root = model(),
			sequence = new ModelSequenceController();
		sequence.configure('a', { steps: 3 });
		sequence.sync([root]);
		sequence.setStep('a', 1);
		sequence.sync([root]);
		sequence.configure('b', { steps: 3 });
		expect(root.children.every((n) => n.visible)).toBe(true);
		sequence.sync([root]);
		expect(sequence.setStep('a', 2)).toBe(false);
		expect(sequence.state).toEqual({ step: 3, steps: 3, ready: true });
	});
	it('can rebuild a minimap from a partial instance and subsequently show every authored step', () => {
		const root = model(),
			sequence = new ModelSequenceController();
		sequence.configure('a', { steps: 3 });
		sequence.sync([root]);
		sequence.setStep('a', 1);
		sequence.sync([root]);
		const late = root.clone(true);
		restoreModelSequenceVisibility(late);
		expect(late.children.every((n) => n.visible)).toBe(true);
		sequence.sync([root, late]);
		expect(late.children.map((n) => n.visible)).toEqual([true, false, false]);
		sequence.setStep('a', 3);
		sequence.sync([root, late]);
		expect(late.children.every((n) => n.visible)).toBe(true);
		sequence.reset();
		expect(root.children.every((n) => Object.keys(n.userData).length === 1)).toBe(true);
	});
	it('validates authoring and refuses incomplete or malformed representations', () => {
		const sequence = new ModelSequenceController();
		for (const steps of [0, -1, 1.5, NaN, Infinity])
			expect(() => sequence.configure('a', { steps })).toThrow();
		sequence.configure('a', { steps: 3 });
		sequence.sync([model(2)]);
		expect(sequence.state?.ready).toBe(false);
		const malformed = model();
		malformed.children[0].userData.spatialSequenceStep = '1';
		sequence.sync([malformed]);
		expect(sequence.state?.ready).toBe(false);
	});
	it('clamps native control input, preserves authored hidden nodes and pauses during transfers', () => {
		const changed = vi.fn(),
			sequence = new ModelSequenceController(changed),
			root = model();
		root.children[1].visible = false;
		sequence.configure('a', { steps: 3 });
		sequence.sync([root]);
		expect(sequence.setStep('a', NaN)).toBe(false);
		sequence.setStep('a', -10);
		sequence.sync([root]);
		expect(sequence.state?.step).toBe(1);
		sequence.setStep('a', 99);
		sequence.sync([root]);
		expect(root.children[1].visible).toBe(false);
		sequence.sync([root], false);
		expect(sequence.setStep('a', 1)).toBe(false);
		sequence.reset();
		expect(root.children[1].visible).toBe(false);
		expect(changed).toHaveBeenLastCalledWith(undefined, undefined);
	});
});

it('selects the partial shadow only when the step is actually displayed', () => {
	const root = model(), sequence = new ModelSequenceController();
	sequence.configure('car', { steps: 3 });
	for (const blend of [0, 0.1, 0.9, 1, 0.5, 0]) {
		sequence.sync([{ root, step: 2, blend }]);
		expect(sequence.shadowStep(root, true)).toBeUndefined();
		expect(sequence.shadowStep(root, false)).toBe(blend > 0 ? 2 : undefined);
	}
	sequence.sync([{ root, step: 3, blend: 1 }]);
	expect(sequence.shadowStep(root, false)).toBeUndefined();
});
