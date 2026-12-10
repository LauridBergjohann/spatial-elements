import { expect, test } from 'vitest';
import { Group } from 'three';
import { ModelSequenceController } from '../stage/ModelSequenceController.js';
import { resolveActiveAssemblySection as active, resolveAssemblyPresentation } from './activeAssemblySection.js';

const bounds = [
	{ id: 'intro', top: 100, bottom: 400, assembly: false },
	{ id: 'assembly', top: 400, bottom: 900, assembly: true },
	{ id: 'notes', top: 900, bottom: 1200, assembly: false }
];
test('mounting, partial visibility, overview and ordinary content cannot own a build', () => {
	expect(active(bounds, 550, 0, 1000, 80)).toBeUndefined();
	expect(active(bounds, 550, 40, 1000, 80)).toBeUndefined();
	expect(active(bounds, 300, 200, 1000, 80)).toBeUndefined();
	expect(active(bounds, 550, 200, 1000, 80)).toBe('assembly');
	expect(active(bounds, 750, 300, 1000, 80)).toBe('assembly');
	expect(active(bounds, 950, 500, 1000, 80)).toBeUndefined();
	expect(active(bounds, 550, 200, 1000, 80)).toBe('assembly');
});
test('a short final ordinary section releases the build at the document end', () => {
	expect(active(bounds, 550, 1000, 1000, 80)).toBeUndefined();
	expect(active(bounds.slice(0, 2), 550, 1000, 1000, 80)).toBe('assembly');
});

test('scroll blends through both boundaries, holds the centre, and reverses without state', () => {
	const at = (y: number) => resolveAssemblyPresentation(bounds.map(b => ({ ...b, spatial: b.id === 'notes', top: b.top - y, bottom: b.bottom - y })), 200, y, 1000, 80, 600)?.progress ?? 0;
	expect(at(0)).toBe(0); expect(at(80)).toBe(0);
	expect(at(140)).toBeGreaterThan(0); expect(at(200)).toBeGreaterThan(at(140));
	expect(at(250)).toBeGreaterThan(0); expect(at(250)).toBeLessThan(at(300));
	expect(at(300)).toBe(1); expect(at(450)).toBe(1); expect(at(550)).toBe(1);
	expect(at(600)).toBeGreaterThan(at(650)); expect(at(650)).toBeGreaterThan(0);
	expect(at(700)).toBe(0); expect(at(900)).toBe(0);
	const forward = [210, 250, 300, 450, 600, 650, 699].map(at);
	expect([699, 650, 600, 450, 300, 250, 210].map(at).reverse()).toEqual(forward);
});

test('the wipe origin follows the assembly boundary, not the last scroll direction', () => {
	const at = (y: number) => resolveAssemblyPresentation(bounds.map(b => ({ ...b, spatial: b.id === 'notes', top: b.top - y, bottom: b.bottom - y })), 200, y, 1000, 80, 600);
	for (const y of [250, 600, 650, 300, 600, 250]) {
		expect(at(y)?.side).toBe(y < 450 ? 'enter' : 'exit');
	}
});

test('the last spatial build persists through ordinary sections while its controls release', () => {
	const at = (y: number) => resolveAssemblyPresentation(bounds.map(b => ({ ...b, top: b.top - y, bottom: b.bottom - y })), 200, y, 1000, 80, 600);
	expect(at(450)).toMatchObject({ id: 'assembly', progress: 1 });
	expect(at(700)).toMatchObject({ id: 'assembly', progress: 1 });
	expect(at(1000)).toMatchObject({ id: 'assembly', progress: 1 });
	expect(at(250)?.progress).toBeLessThan(1);
	expect(at(0)).toBeUndefined();
});

test('3XL overview holds without a spacer; short final assemblies stay built at document end', () => {
	const short = [{ id: 'build', top: 100, bottom: 500, assembly: true }];
	const at = (y: number) => resolveAssemblyPresentation(short.map(b => ({ ...b, top: b.top - y, bottom: b.bottom - y })), 180, y, 180, 40, 1000);
	expect(at(40)).toBeUndefined();
	expect(at(60)?.progress).toBeGreaterThan(0); expect(at(60)?.progress).toBeLessThan(1);
	expect(at(120)?.progress).toBe(1); expect(at(180)?.progress).toBe(1);
});


test('inspection is a spatial successor: assembly restores the full model, without changing its remembered selection', () => {
 const at=(scroll:number)=>[
  {id:'assembly',top:100-scroll,bottom:900-scroll,assembly:true,spatial:true},
  {id:'copy',top:900-scroll,bottom:1000-scroll,assembly:false,spatial:false},
  {id:'inspection',top:1000-scroll,bottom:1600-scroll,assembly:false,spatial:true}
 ];
 expect(resolveAssemblyPresentation(at(200),300,200,1500,0,600)?.progress).toBe(1);
 expect(resolveAssemblyPresentation(at(900),300,900,1500,0,600)).toBeUndefined();
 expect(resolveAssemblyPresentation(at(200),300,200,1500,0,600)?.progress).toBe(1);
 const withoutInspection=at(900).slice(0,2);
 expect(resolveAssemblyPresentation(withoutInspection,300,900,1500,0,600)?.progress).toBe(1);

 // The central presentation lease restores actual parts without changing the remembered step.
 const root = new Group();
 for (let step = 1; step <= 3; step++) {
  const part = new Group(); part.userData.spatialSequenceStep = step; root.add(part);
 }
 const sequence = new ModelSequenceController();
 sequence.configure('example', { steps: 3 }); sequence.sync([root]); sequence.setStep('example', 1);
 for (const scroll of [200, 900, 200]) {
  const presentation = resolveAssemblyPresentation(at(scroll), 300, scroll, 1500, 0, 600);
  sequence.sync([{root, step: sequence.state!.step, blend: presentation?.progress ?? 0}]);
  expect(root.children.map(part => part.visible)).toEqual(scroll === 900 ? [true, true, true] : [true, false, false]);
  expect(sequence.state!.step).toBe(1);
 }
 sequence.reset();
});
