/** Canonical asset-pair coordinates, before Stage model rotation/fit. */
export type SpatialInspectionTarget =
	| {
			id: string;
			region: {
				center: readonly [number, number, number];
				size: readonly [number, number, number];
			};
			surface?: never;
	  }
	| {
			id: string;
			/** Exact, potentially multi-material instance in the definition's geometry resource. */
			surface: true;
			region?: never;
	  };
export interface SpatialInspectionItem {
	id: string;
	targetIds: readonly string[];
}
export interface SpatialInspectionDefinition {
	/** Must match the verified LOD pair revision. Never silently reuse stale coordinates. */
	frameRevision: string;
	items: readonly SpatialInspectionItem[];
	/** Per-step additions, indexed from step 1 at offset 0. IDs refer to individual targets. */
	assemblySteps?: readonly (readonly string[])[];
	targets: readonly SpatialInspectionTarget[];
	/** Gzip-compressed canonical surface data. Loaded only while this inspection is active. */
	geometry?: { url: string; sha256: string };
}
export interface SpatialInspectionContentState {
	active: boolean;
	ready: boolean;
	hoveredItemId?: string;
	selectedItemId?: string;
	/** Increments for every successful 3D pick, including reselecting the same item. */
	modelSelectionRevision?: number;
	hoveredTargetId?: string;
	/** Undefined clears only the transient preview. Ignored when inactive/unavailable. */
	setHoveredItem(id?: string): void;
	/** Undefined explicitly clears selection. Selecting the same item keeps it selected. */
	selectItem(id?: string): void;
}
export function indexInspection(definition: SpatialInspectionDefinition) {
	const items = new Map<string, SpatialInspectionItem>();
	const targets = new Map<string, SpatialInspectionTarget>();
	const owners = new Map<string, string>();
	const fail = (message: string): never => {
		throw new Error('SpatialInspectionSection: ' + message);
	};
	if (!definition.frameRevision?.trim()) fail('frameRevision is required.');
	if (!definition.items.length || !definition.targets.length)
		fail('items and targets must not be empty.');
	for (const target of definition.targets) {
		if (!target.id?.trim() || targets.has(target.id))
			fail('missing or duplicate target id: ' + target.id);
		if (target.surface) {
			if (!definition.geometry?.url || !/^[a-f0-9]{64}$/.test(definition.geometry.sha256))
				fail('surface targets require a versioned geometry resource.');
			targets.set(target.id, target);
			continue;
		}
		const { center, size } = target.region;
		if (
			center.length !== 3 ||
			size.length !== 3 ||
			[...center, ...size].some((n) => !Number.isFinite(n)) ||
			size.some((n) => n <= 0)
		)
			fail('invalid region: ' + target.id);
		targets.set(target.id, target);
	}
	for (const item of definition.items) {
		if (!item.id?.trim() || items.has(item.id)) fail('missing or duplicate item id: ' + item.id);
		if (!item.targetIds.length) fail('item has no targets: ' + item.id);
		items.set(item.id, item);
		for (const id of item.targetIds) {
			if (!targets.has(id)) fail('unknown target: ' + id);
			if (owners.has(id)) fail('target is assigned more than once: ' + id);
			owners.set(id, item.id);
		}
	}
	for (const id of targets.keys()) if (!owners.has(id)) fail('unassigned target: ' + id);
	const steps = new Map<string, number>();
	for (const [i, step] of (definition.assemblySteps ?? []).entries()) {
		for (const id of step) {
			if (!targets.has(id) || steps.has(id)) fail('invalid or repeated assembly target: ' + id);
			steps.set(id, i + 1);
		}
	}
	return { items, targets, owners, steps };
}
/** One local page-visit selection. Retained by the section, leased by the stage. */
export class SpatialInspectionSession {
	readonly index;
	private disposed = false;
	private htmlHover?: string;
	private modelHover?: string;
	private target?: string;
	private selected?: string;
	private pendingTarget?: string;
	private modelSelectionRevision = 0;
	private active = false;
	private ready = false;
	constructor(
		readonly definition: SpatialInspectionDefinition,
		private readonly changed: () => void = () => {},
		private readonly actions?: {
			reveal(): void;
			goToStep?(step: number): boolean;
		}
	) {
		this.index = indexInspection(definition);
	}
	get state(): SpatialInspectionContentState {
		return {
			active: this.active,
			ready: this.ready,
			hoveredItemId: this.htmlHover ?? this.modelHover,
			hoveredTargetId: this.htmlHover ? undefined : this.target,
			selectedItemId: this.selected,
			modelSelectionRevision: this.modelSelectionRevision,
			setHoveredItem: this.setHoveredItem,
			selectItem: this.selectItem
		};
	}
	get available() {
		return !this.disposed && this.active && this.ready;
	}
	setAvailability(active: boolean, ready: boolean) {
		if (this.disposed) return;
		if (this.active === active && this.ready === ready) return;
		if (!active) this.pendingTarget = undefined;
		this.active = active;
		this.ready = ready;
		this.htmlHover = this.modelHover = this.target = undefined;
		this.changed();
	}
	/** Clear both input sources even if a section has temporarily lost its lease. */
	resetInteraction() {
		this.pendingTarget = undefined;
		if (!this.selected && !this.htmlHover && !this.modelHover) return;
		this.selected = this.htmlHover = this.modelHover = this.target = undefined;
		this.changed();
	}
	private valid(id?: string) {
		if (id !== undefined && !this.index.items.has(id))
			throw new Error('SpatialInspectionSection: unknown item: ' + id);
	}
	readonly setHoveredItem = (id?: string) => {
		if (!this.available) return;
		this.valid(id);
		if (this.htmlHover === id) return;
		this.htmlHover = id;
		this.changed();
	};
	readonly selectItem = (id?: string) => {
		if (!this.available) return;
		this.valid(id);
		if (this.selected === id) return;
		this.selected = id;
		this.changed();
		if (id) this.actions?.reveal();
	};
	hoverTarget(id?: string) {
		if (!this.available) return;
		const item = id === undefined ? undefined : this.index.owners.get(id);
		if (id !== undefined && !item) return;
		if (this.target === id && this.modelHover === item) return;
		this.target = id;
		this.modelHover = item;
		this.changed();
	}
	selectTarget(id: string) {
		const item = this.index.owners.get(id);
		if (!this.available || !item) return false;
		this.selected = item;
		this.modelSelectionRevision++;
		this.changed();
		this.actions?.reveal();
		return true;
	}
	/** The model and tray reconcile on the next stage frame. Delay selection
	 * until both refer to the requested step, even for repeated part numbers. */
	requestEarlierTarget(id: string) {
		const step = this.index.steps.get(id);
		if (!this.available || !step || !this.actions?.goToStep?.(step)) return false;
		this.pendingTarget = id;
		return true;
	}
	enterStep(ids: readonly string[]) {
		const pending = this.pendingTarget;
		this.resetInteraction();
		if (pending && ids.includes(pending)) this.selectTarget(pending);
	}
	dispose() {
		this.setAvailability(false, false);
		this.disposed = true;
	}
}
export interface SpatialInspectionHit {
	session: SpatialInspectionSession;
	targetId: string;
}
