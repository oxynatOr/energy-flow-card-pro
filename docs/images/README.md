# Documentation images

This folder contains the cropped screenshots used by the public README and the documentation pages.

Current assets:

- `hero-desktop.png` — main desktop overview for the root README
- `overview-mobile.jpg` — mobile main-card overview
- `hierarchy-mobile.jpg` — mobile hierarchy focus view
- `grid-popup-phases.jpg` — Grid popup with L1/L2/L3 graph
- `editor-mobile.jpg` — visual editor example
- `diagnostics-overview.jpg` — warning badges visible on the main card
- `diagnostics-popup.jpg` — diagnostics popup example
- `layout-sankey.jpg`, `layout-live.jpg`, `layout-arc.jpg` — the sankey, live and arc layouts (demo mode, dark theme)
- `history-bar.jpg` — history bar with area graph and event dots (demo mode, dark theme)

English screenshots (used by the root README) live in `en/`: `hero-desktop.png`, `overview-mobile.jpg`, `hierarchy-mobile.jpg`, `grid-popup-phases.jpg`, `diagnostics-overview.jpg`, `diagnostics-popup.jpg`, `editor-mobile.jpg`. They show the demo mode or a mocked Home Assistant, dark theme. The older screenshots in this folder (partly Dutch) are kept for the other documentation pages.

Light-theme variants carry the suffix `-light` (`banner-light.svg`, `en/demo-light.gif`, `en/hero-desktop-light.png`, `en/phones-main-light.png`, `en/phones-diagnostics-light.png`, `en/phone-editor-light.png`, `history-bar-light.jpg`, `layout-{arc,sankey,live}-light.jpg`). The root README shows them through `<picture>` elements, so GitHub picks the image that matches the visitor's theme.
