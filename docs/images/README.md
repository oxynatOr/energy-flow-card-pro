# Documentation images

Screenshots and artwork used by the public README and the documentation pages. Everything is English; the screenshots show the card's demo mode or a mocked Home Assistant.

## In this folder

- `banner.svg`, `banner-light.svg` — animated banner at the top of the root README
- `social-preview.png` — 1280x640 image for the repository's "Social preview" setting (upload it in the GitHub settings)
- `layout-sankey.jpg`, `layout-live.jpg`, `layout-arc.jpg` — the sankey, live and arc layouts
- `history-bar.jpg` — history bar with area graph and event dots

## `en/`

- `demo.gif`, `demo-light.gif` — animated demo for the root README
- `hero-desktop.png`, `hero-desktop-light.png` — desktop overview
- `phones-main.png`, `phones-diagnostics.png`, `phone-editor.png` (and `-light` versions) — phone mockups used by the root README
- `overview-mobile.jpg`, `hierarchy-mobile.jpg`, `grid-popup-phases.jpg`, `diagnostics-overview.jpg`, `diagnostics-popup.jpg`, `editor-mobile.jpg` — single screenshots used by the pages in `docs/`

## Themes

Light-theme variants carry the suffix `-light`. The root README shows them through `<picture>` elements, so GitHub picks the image that matches the visitor's color scheme. The other images are dark-theme only.
