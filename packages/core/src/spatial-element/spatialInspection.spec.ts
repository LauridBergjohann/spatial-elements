import { expect, test } from 'vitest';
import {
	SpatialInspectionSession,
	indexInspection,
	type SpatialInspectionDefinition
} from './spatialInspection.js';
export const definition: SpatialInspectionDefinition = {
	frameRevision: 'test-1',
	items: [
		{ id: 'outputs', targetIds: ['a', 'b'] },
		{ id: 'input', targetIds: ['c'] }
	],
	targets: ['a', 'b', 'c'].map((id, i) => ({
		id,
		region: { center: [i, 0, 0.7], size: [0.2, 0.2, 0.1] }
	}))
};
test('many targets resolve one item, hover never replaces selection, and stale sessions cannot act', () => {
	const s = new SpatialInspectionSession(definition);
	s.selectItem('outputs');
	expect(s.state.selectedItemId).toBeUndefined();
	s.setAvailability(true, true);
	s.selectTarget('a');
	expect(s.state.modelSelectionRevision).toBe(1);
	expect(s.state.selectedItemId).toBe('outputs');
	s.hoverTarget('c');
	expect(s.state).toMatchObject({
		selectedItemId: 'outputs',
		hoveredItemId: 'input',
		hoveredTargetId: 'c'
	});
	s.selectTarget('b');
	expect(s.state.modelSelectionRevision).toBe(2);
	s.selectTarget('b');
	expect(s.state.modelSelectionRevision).toBe(3);
	expect(s.state.selectedItemId).toBe('outputs');
	s.setHoveredItem('input');
	expect(s.state.modelSelectionRevision).toBe(3);
	expect(s.index.items.get('outputs')!.targetIds).toEqual(['a', 'b']);
	s.setAvailability(false, false);
	expect(s.state.hoveredItemId).toBeUndefined();
	s.selectItem('input');
	s.hoverTarget('a');
	expect(s.state.selectedItemId).toBe('outputs');
	s.setAvailability(true, true);
	expect(s.state).toMatchObject({ selectedItemId: 'outputs', hoveredItemId: undefined });
	s.selectItem();
	expect(s.state.selectedItemId).toBeUndefined();
	s.dispose();
	s.setAvailability(true, true);
	expect(s.selectTarget('c')).toBe(false);
});
test('invalid identities and conflicting, missing or unassigned targets fail explicitly', () => {
	const check = (change: (d: SpatialInspectionDefinition) => void) => {
		const d = structuredClone(definition);
		change(d);
		expect(() => indexInspection(d)).toThrow('SpatialInspectionSection');
	};
	check((d) => {
		d.items = [...d.items, d.items[0]];
	});
	check((d) => {
		d.targets = [...d.targets, d.targets[0]];
	});
	check((d) => {
		d.items = [{ id: 'one', targetIds: ['missing'] }];
	});
	check((d) => {
		d.items = [{ id: 'one', targetIds: ['a', 'a', 'b', 'c'] }];
	});
	check((d) => {
		d.items = [{ id: 'one', targetIds: ['a', 'b'] }];
	});
	check((d) => {
		d.items = [{ id: 'one', targetIds: [] }];
	});
	check((d) => {
		d.targets = [{ id: 'a', region: { center: [0, 0, NaN], size: [1, 1, 1] } }];
	});
	check((d) => {
		d.frameRevision = '';
	});
});
