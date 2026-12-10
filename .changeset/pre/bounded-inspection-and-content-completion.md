---
"@spatial-elements/core": patch
"@spatial-elements/sveltekit": patch
---

Use quadratic section pose easing while completing only unfinished Assembly content and controls after scrolling stops. Give Assembly content a generous fully visible interval around its station, strengthen hero parallax outside 3XL, and keep the 3XL model pane stationary.

Bound Assembly and Inspection panels to the reading viewport and share compact layouts between the model and its panel. Feature panels retain their natural content height. Keep inspection inventories in an adaptive internal scroller with a faded preview and prominent Show all action, local selection reveal, and repeat-click deselection. Native wheel input scrolls internal lists or the document according to its target, with normal scroll chaining outside inspection lists.

Disable single-click zoom during inspection and support double-click model zoom in every detail section.

On XS/S, choose the zoom minimap's left corner from the unzoomed preview's screen half and retain that corner throughout the zoom gesture.
