# Spatial objects and scenes

## Implementation plan and baseline

1. Introduce discriminated content, placement and list adapters. Keep detail and legacy list contracts unchanged.
2. Keep the Page Sections card still. Fit only its media, reuse the existing pointer and orientation path.
3. Register visible scene outputs with the persistent stage. Reuse the hero renderer, resources and frame scheduler.
4. Add a scene handoff independent of product navigation. Integrate the four collections and mixed examples.
5. Exercise the browser matrix and compare rendering work, navigation and ownership after repeated visits.

Starting tree: main 9d3cf82 (same tree as beta.23). Three 0.187.0 uses WebGPU CanvasTarget.
Page Sections 0.9.3 [Card grid](https://page-sections.bergjohann.com/sections/card-grid/)
and the installed Card implementation provide native links, actions, overlay overflow and media slots.
The original grid combined DOM tilt and lift, label depth, model translation and scaling.
The single active hero and its suspended product-return instance cannot own concurrent previews.
Original /showcase/ cold visit in headless Chrome 158.0.8127.108, Intel gen-11 WebGPU, 1440×900 DPR 1:
five static cards, three canvases, four ready carousel models, 3,875,123 bytes reported by Resource Timing after settling.
