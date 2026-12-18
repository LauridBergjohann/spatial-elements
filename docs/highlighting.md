# Spatial highlighting and step focus

The Industrial [workstation](/showcase/industrial/item-workstation/) and [Police Car Maxi](/showcase/playground/brick-police-maxi/) exercise the same interaction path. Choose **Assembly instructions** and move the slider to step 2 of 35 or step 22 of 44. The **Layers** button sits beside the view controls during a numbered step. It shows the current mode on wider screens and only the layers icon on narrow screens. Toggle **Step Focus** to see **Full Material**. Overview and Parts list omit the switch. Select the 2× blue plate in the car build. Both current placements should respond. A previous copy should stay muted. The final numbered step remains interactive until the separate overview stop.

## Ownership and input

- The active section leases one inspection session. Inspection resolves every target of the chosen row. Assembly intersects those IDs with the current step's placements before picking and rendering. The model sequence still owns visibility, bounds, transitions and shadows.
- A pointer or keyboard preview is independent of selection. A second activation of the same group, Escape or an empty stage tap clears selection. The existing tap candidate cancels on movement, scrolling, cancellation and additional contacts. A control consumes its own input. Touch generates no synthetic mouse preview.
- Hover takes 120 ms in and 100 ms out. Selection takes 180 ms in and 150 ms out. One interruptible clock per role handles rapid changes. Reduced motion switches directly. Step changes clear both tracks. The previous step eases into context over 250 ms on advance.
- The main product draw reads the authored step from each placement. Shared render uniforms supply the active step, transition and lighting parameters, so stationary meshes also respond to mode changes. The shader adjusts the lit colour before tone mapping. Earlier placements retain 24% chroma and compressed highlights. Alpha, source materials and maps are unchanged. Overview, inspection and full material use zero weight. The room, ground and controls have no step owner.
- Hero and carousel retain navigation on first activation. The hero defers hints and the scan band to direct interaction. The former `outlineKeyline` property is accepted for compatibility and has no visual effect.

## Pipeline

Each active placement has one rectangle in a shared multisampled atlas. Integer translations move clip XY into that rectangle and preserve the original view depth. The mask stores the complete projection in red and visible coverage in green. We compare all four samples of the existing stage depth at the corresponding object pixel. The atlas never combines projected silhouettes of different placements, even when they share a part number. Submeshes belonging to one target contribute to the same silhouette.

One composite covers the union of the active rectangles. For selection, the edge comes from the full shape. The associated object pixels identify visible sections of that edge. This avoids tracing the outline of a foreground occluder. Visible strokes are 3 CSS pixels wide, with a 15% display-space tint on visible selected surfaces. Hidden sections use a continuous 2 CSS pixel stroke at 80% opacity and reduced chroma. They never contribute fill. Visible ink has priority at crossings. A GPU visibility stamp gives a fully hidden placement the same reduced contour during panel preview.

Direct hover follows the inside of the visible mask, including its boundary against flush parts. Two adjacent samples must agree to reject isolated depth holes. Hero, carousel, inspection and assembly share this 2.5 CSS pixel stroke. CSS distances account for the actual render scale. The depth test follows what wrote the stage depth, including authored cutouts. A pane that does not write depth permits interaction through it. Exact surfaces require a matching frame revision. Region-only inventories such as ASV101 highlight the defined contact patches.

Hero, carousel and detail sample a colour copy before drawing ink. The copy is scene-linear. The shader applies the same ACES exposure as the final output, handles transparent canvas coverage over the page colour and evaluates linear display luminance. It keeps readable accents. Otherwise it samples a 64-bin lookup table of the closest OKLab lightness along the original hue, reducing chroma at gamut boundaries. Four adjacent samples stabilise the decision. The covered pixel takes priority if smoothing would lose 3:1 contrast. Both sides of a high-contrast edge cannot always achieve that ratio. The threshold applies to the opaque core before edge antialiasing and the intentional reduction in hidden opacity. The selected tint and the CSS row backgrounds retain the original colour. The UI marker uses the same lookup against its estimated composited panel colour.

The WebGPU pass does no CPU pixel reads. It has no idle capture, per-part fullscreen pass, dedicated occluder redraw or continuously running animation. The atlas grows in reusable buckets. At extreme zoom it halves the resolution until the longest side fits 4096 pixels. The two uniform tables are sized for two simultaneous groups, with a combined limit of 4096 visible placements per frame.

## Reproducing the Police Car Maxi check

Run `node scripts/profile-highlighting.mjs my-run door` against a production preview on port 4175. The 1640 × 980 light view uses 26° azimuth, 10° polar offset and 0.13 zoom. The script selects the two 3009 placements, previews 92262, measures ±12° orbit and cycles the door preview every nine frames. The WebGPU browser test in `tests/apps/highlighting.app.ts` moves the real pointer and compares rendered pixels after settling. The two bricks must stay stable even as the active screen rectangle changes.

## Historical production comparison before the atlas change

Run `node scripts/profile-highlighting.mjs my-run` against the website production preview on port 4175, or set `HERO_URL` to another local origin. The optional second argument filters by scene (e.g. `inspection`). Results and PNGs go to `.artifacts`. The counters wrap browser WebGPU methods for this test only. Use the same script on both revisions.

Windows, Chrome 159.0.8154.59, Intel Gen 11 WebGPU, 1440 × 900 CSS pixels, DPR 1. Baseline 25973b7, then the new renderer on the same machine. The workstation run waits for exact surfaces, warms up for 22 animation frames and records 90 callbacks (89 intervals) with a deterministic ±22° orbit, ±5° elevation and a fixed zoom. Hover switches every nine frames. Scrubbing cycles steps 1–12. Times are requestAnimationFrame intervals in ms (median / p95), not GPU timings. Draws and passes are averages per submitted stage frame, including the rest of the website.

| Workstation | Before ms | After ms | Draws before → after | Passes before → after |
|---|---:|---:|---:|---:|
| Light, no highlight | 16.7 / 33.3 | 33.0 / 33.9 | 147 → 147 | 13 → 13 |
| Light, panel selected | 16.7 / 33.5 | 17.3 / 33.4 | 216 → 150 | 18 → 15 |
| Light, selection + rails preview | 16.7 / 34.2 | 33.2 / 33.8 | 217 → 151 | 18 → 15 |
| Light, alternating preview | 16.7 / 16.9 | 17.3 / 33.7 | 209.5 → 143.5 | 15 → 12 |
| Light, step scrub | 16.7 / 17.1 | 16.7 / 33.4 | 91 → 81 | 15 → 10 |
| Dark, no highlight | 16.7 / 33.4 | 17.2 / 33.9 | 148 → 148 | 13 → 13 |
| Dark, panel selected | 16.8 / 33.8 | 33.1 / 33.5 | 217 → 151 | 18 → 15 |
| Dark, selection + preview | 16.7 / 33.4 | 33.2 / 33.7 | 218 → 152 | 18 → 15 |
| Dark, alternating preview | 16.7 / 17.1 | 16.7 / 33.7 | 210.5 → 144.5 | 15 → 12 |

First activation (click through the callback after first submission) was 100.1 → 105.1 ms in light mode and 59.1 → 88.5 ms in dark mode, with 3 → 2 pipeline creation requests. These single cold samples include scheduling and compilation. Neither version requested new pipelines during warmed hover or orbit. There were zero extra model frames in 900 ms of settled idle in each theme. The animated transitions submit more frames during hover switching than the old instant changes.

The original full product depth redraw was removed. The shared mask and composite add two passes for selection alone or both roles. There is also one cropped GPU texture copy. The initial result had variable frame times even when inactive. The final implementation skips the colour compression arithmetic on zero-weight draws and parks the verified geometry during overview visits. A diagnostic A/B on the same page alternated bypassing and enabling the finish context. Unhighlighted medians were 32.9 / 32.8 then 17.2 / 17.5 ms respectively. With a selection they were 32.9 / 33.1 ms. A second check with the earlier hall client also reached 33.3 ms with selection plus preview. This isolates a substantial source of run-to-run variation. There is a repeatable reduction in draw submissions, but no demonstrated frame-rate gain. Some p95 times and first-use latency increased. No GPU timestamps, hardware phone results or cross-browser timings are available.

### Lifetime and visual checks

- The two 1440 × 900 detail targets with depth became one 384 × 384 RGBA8 mask with four samples and no depth in the measured orbit. The separate half-float colour copy grows in 64-pixel buckets. The mask grows in 128-pixel buckets up to the viewport. The step-2 workstation and step-22 car used 256 × 128 masks. In Chrome mobile emulation (390 × 844, DPR 2, same Intel GPU), the dark car used 128 × 128 versus two 390 × 844 targets. CSS dimensions follow the actual render scale.
- Active tracked textures went from 67 to 66 (63 without highlighting), including 63 → 61 attachment textures. The visibility buffer holds 256 unsigned integers. Exact VRAM usage was unavailable. Across twelve step-2 / overview cycles the old cumulative pipeline count rose 51 → 84. The new count stayed at 47, with 66 live textures and 61 attachments. JS heap samples varied from 49–158 MB before and 50–76 MB after, ending at 53 MB. These are browser heap estimates subject to garbage collection.
- At (491, 294) on the 1895 × 900 Industrial hero, the shelf contour core was #135a77 next to #c5cfd9 (4.83:1). At the same point in dark mode it was #4484a3 next to #20252a (3.73:1, up from 2.03:1). Tests cover light and dark accents, the two reference backgrounds, every bin endpoint, simultaneous priorities, step identity, interrupted transitions, renderer restoration and surface reuse.
- In the light workstation view at 1440 × 940, azimuth offset −30°, polar offset 0° and zoom 0.01, one horizontal rail crosses the loading gate and wall. The opaque core on row 300 darkened to #00384d at x=355 over the gate and kept #135a77 at x=445 over the brighter wall. A separate lifecycle check retained the selection after a theme switch and resize, then found no highlight target on reopening.
- Workstation step 2 uses the grooved panel and divider. Maxi step 22 highlights exactly targets 144 and 145 for the blue pair. The underside view exposes occlusion by the chassis. The ASV101 rear view completely hides the two selected outputs. Chrome input tests cover keyboard, mouse, touch and multi-contact cancellation. Mobile captures are emulation only.
