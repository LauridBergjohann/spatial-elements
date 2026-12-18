# Inspection sections

The public Svelte component `SpatialInspectionSection` uses `SpatialSectionFrame`, the shared scene/camera, responsive layout, scroll poses, section navigation and zoom-cleared panels. Feature/Assembly props do not expose its internal session.

## Item and target

Pass `inspection: SpatialInspectionDefinition` alongside `id`, `title`, `view` and optional `contentSide` / `headingLevel`. Feature, Assembly and Inspection all accept `contentSide="left" | "right"` (right by default); compact stacked layouts and the 3XL document keep their standard order. The definition contains:

- `frameRevision`: the verified model pair's canonical revision.
- `items: { id, targetIds }[]`: stable semantic entries. One entry may reference several targets.
- `targets: { id, region: { center, size } }[]`: stable spatial identities with shallow axis-aligned box regions. Coordinates and sizes use the canonical pair's units, after `assetToFrame` and before stage rotation/fit. All three size components must be positive.
- Alternatively, `{ id, surface: true }` identifies an exact instance in `geometry: { url, sha256 }`. A surface can combine disconnected meshes and materials. Its ID is semantic, never a triangle range. See the [rollout and authoring guide](inspection-rollout.md) for generation.

Every target belongs to exactly one item. Missing/duplicate IDs, unresolved references, conflicting ownership, unassigned targets and invalid coordinates throw during definition indexing. An incompatible model frame leaves interaction unavailable and emits a diagnostic. Replace the definition immutably when changing it. The caller owns labels, descriptions and markup; the component knows no product-specific columns or IDs.

## Content snippet

The snippet receives `active`, `ready`, `hoveredItemId`, `hoveredTargetId`, `selectedItemId`, `modelSelectionRevision`, `setHoveredItem(id?)` and `selectItem(id?)`.

```svelte
<SpatialInspectionSection id="connections" title="Connections" {view} {inspection}>
  {#snippet children(state)}
    {#each entries as entry (entry.id)}
      <button
        disabled={!state.active || !state.ready}
        aria-pressed={state.selectedItemId === entry.id}
        onpointerenter={() => state.setHoveredItem(entry.id)}
        onpointerleave={() => state.setHoveredItem()}
        onfocus={() => state.setHoveredItem(entry.id)}
        onblur={() => state.setHoveredItem()}
        onclick={() => state.selectItem(entry.id)}
      >{entry.label}</button>
    {/each}
  {/snippet}
</SpatialInspectionSection>
```

Here `entries` supplies caller-owned labels keyed by the same item IDs as `inspection.items`. Style its hover and selected states using `state.hoveredItemId` and `state.selectedItemId`; add a button calling `state.selectItem()` to clear selection.

`active` is the bounded model-interaction owner, not simply the last camera pose. `ready` means the matching model frame is available. Actions are ignored when inactive/unavailable. Selecting the same item keeps it selected; `selectItem(undefined)` explicitly clears it. Hover never replaces the stored selection. HTML preview takes precedence over model hover while the pointer/focus is in the content. Use real buttons with `aria-pressed`, focus styling, Enter/Space activation and explicit clear selection. Descriptions remain ordinary readable HTML even when the buttons are disabled.

The showcase uses `ShowcaseInspection.svelte` and `InspectionTable.svelte`, with a responsive preview of approximately three entries on phones through twenty on 3XL. Actual row heights and the available panel height constrain that count. The final preview row fades towards a centred accent-colour **Show all** button. Opening the inventory reveals an internal scrollbar without changing the panel or document height; **Show less** restores the preview. The table heading stays visible inside the scroller and both actions remain below it. The panel budget includes heading, search, source link and padding, so the complete panel fits alongside the 3D view. No document-scroll listener or simulated sticky transform is needed for the list.

Selecting an already selected entry, in the list or on the model, clears the selection. Every successful model pick increments `modelSelectionRevision`; a newly selected item clears the filter, opens the inventory if necessary and scrolls the row into view **inside the list**. Selecting in the list or on the model also aligns a clipped section with the reading area. An entirely visible inspection section keeps its page position. Mouse previews use short Page Sections tooltips and never initiate scrolling. The independent ASV101 definition remains in `asv101Inspection.ts` and its pilot uses the same table. Both sides call the same session rather than dispatching synthetic table clicks.

## Picking and lifetime

A section owns one local session for its product/section identity during the current page visit. The stage leases only the inspection crossing the shared reading line, using the same bounded policy as assembly controls. Leaving clears both hover sources, removes all markers from rendering and picking, and preserves selection. Returning begins without hover and restores selection. Disposal permanently invalidates callbacks. An old section cannot clear or select a newer owner's targets.

Inspection helpers are separate from asset roots and the product scene. Their matrix follows the model plus authored rotation in the existing render cycle. They cannot enter model bounds, assembly traversal, cached product materials, header previews or minimaps. Hover or keyboard focus previews a part with a 3 CSS pixel contour inside the visible surface. Selection adds a 3 CSS pixel contour on visible edges, a continuous muted 2 CSS pixel contour on hidden edges and a 15% accent overlay on visible surfaces. The selected group remains highlighted when previewing another group. Escape, a background tap or activating the same group clears selection.

An assembly can reuse the same inspection definition via its optional `parts` prop. Provide one `assemblySteps` entry per build step containing the target IDs first installed at that step. The overview shows the complete model without step focus. Every installed placement, including the final additions, previews individually and opens its installation step on click or tap. The tray groups current placements. Picking a previous placement opens its installation step and selects that group. The showcase mouse tooltip includes the installation step for earlier parts. The assembly snippet exposes `hoveredTargetId` and `partsReady` for hit-specific labels and deferred selection. Starting, stepping via a button or selecting a part aligns the section. Scrubbing and fullscreen controls leave the document in place. The Layers button is available beside the view controls during a numbered step, including in fullscreen. Step Focus softens previous steps. Full Material restores the authored finish. The final numbered step precedes a separate complete overview.

The [shared highlight renderer](highlighting.md) reads depth from the existing stage capture. A cropped mask separates silhouettes from visibility. Hidden selected edges use a continuous muted line, while a panel preview shows a hidden outline only for fully obscured placements. No mask or colour copy runs without a highlight.

Compressed exact geometry and the BVH module load on activation; SHA-256, frame revision and complete target IDs are checked before `ready`. Deactivation cancels pending loads. The stage can retain one verified set of assembly surfaces across overview visits and one mask until page release. Owner changes clear the active set. Page release disposes surfaces, mask, colour copy, visibility buffer and raycast indices. A late response cannot reattach to another owner. BVHs use independent geometry wrappers and indirect indices, preserving shared render geometry, materials and batching.

Picking intersects the inspection geometry, sorts nearest first with stable ID tie-breaking, then rejects hits behind the visible product or HTML UI. No selection is inferred from the boolean navigation hit gate. Mouse and detail-touch paths share a short tap candidate (under 6px and 500ms), cancelled by drag, scrolling, wheel, multiple contacts, cancellation or focus loss. A handled semantic tap consumes the existing enlargement click. Ordinary orbit, pan, Ctrl-wheel, touch and SpaceMouse keep their existing paths. Pointer preview motion is suppressed during inspection so hover cannot rotate the product.

An inspection is a spatial successor in the central assembly presentation envelope: a preceding assembly restores the complete model at its outgoing boundary. It retains its selected build for return. A last assembly followed only by ordinary content still holds its build. Inspector cleanup never sets sequence visibility.

## ASV101 coordinate provenance and extension

The pilot uses pair `asv101-metres-front-1` and the existing unchanged GLBs. High SHA256: `867b688080209a3042959a6869f8eb082e19f75236696ac092656b9cb88ae1cd`; low SHA256: `4cc9a7160682bf6cc59cbb0a736534ca872e43a633d9a03cd2398fad28f38eae`. Raw screw-head connected components and terminal housing bounds were measured from the decoded high model; exact measurements and the asset-to-frame translation are recorded with the data. Slabs sit just above the terminal housings, with the same visible and pickable footprint. The schematic in [Wurm ASV101 V1.0.0, 2018-01, page 3](https://infocenter.wurm.de/Content/Download/17403) establishes the grouping:

| Item | Targets | Terminals |
| --- | --- | --- |
| Control outputs | out1, out2 | 7-8, 5-6 |
| Operation feedback | operation-feedback | 1-2 |
| 0-10 V control input | control-input | 9-10 |
| Power supply | power-supply | 3-4 |

To add a connection, verify its function in the product documentation, measure its geometry in the same canonical frame, add a unique region target and assign it to exactly one item. Add the caller's row/button and description. Verify both LODs, front/back occlusion and transformed picking in the browser. A new asset revision requires reviewing the coordinates and updating `frameRevision`.

Wurm uses connection regions, while brick instances and Wera tools use exact surface resources. The item-to-many-target contract is shared. The [rollout report](inspection-rollout.md) documents all thirteen configurations, sources, costs and concrete coverage gaps; no generic editor or extraction animation is introduced.
