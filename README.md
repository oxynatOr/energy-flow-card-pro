<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/banner.svg"><img src="docs/images/banner-light.svg" alt="Energy Flow Card Pro: see where every watt goes" width="100%"></picture>
</p>

<p align="center">
  A Home Assistant Lovelace card for live energy flows, device-level power, historical replay, diagnostics and electricity pricing.
</p>

<p align="center">
  <a href="https://hacs.xyz"><img alt="HACS" src="https://img.shields.io/badge/HACS-Default-41BDF5?style=for-the-badge&logo=homeassistantcommunitystore&logoColor=white"></a>
  <a href="https://github.com/Joost05/energy-flow-card-pro/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Joost05/energy-flow-card-pro?style=for-the-badge&color=3ecf8e"></a>
  <img alt="Home Assistant" src="https://img.shields.io/badge/Home%20Assistant-Lovelace-18BCF2?style=for-the-badge&logo=homeassistant&logoColor=white">
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-f5a524?style=for-the-badge"></a>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/en/demo.gif"><img src="docs/images/en/demo-light.gif" alt="Energy Flow Card Pro in action: live flow, sankey, live and arc layouts, and history replay" width="640"></picture>
</p>

<p align="center">
  <sub>Demo mode: live flow, the sankey / live / arc layouts and scrubbing back through the history.</sub>
</p>

<p align="center">
  <a href="#-installation">Install</a> ·
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-gallery">Gallery</a> ·
  <a href="#-layouts">Layouts</a> ·
  <a href="docs/configuration.md">Configuration</a> ·
  <a href="docs/troubleshooting.md">Troubleshooting</a>
</p>

---

## ✨ Why this card?

It scales from a simple **Home / Grid / PV / Battery** overview to large setups with **grouped devices, branch drill-down, replay and per-node history popups**, and it stays readable on a phone.

**Works with:** Home Assistant's Energy dashboard (import in one click), dynamic price sensors from Nord Pool, ENTSO-e, EnergyZero, Frank Energie and Zonneplan, three-phase meters (including HomeWizard/P1 setups), batteries, gas meters and any power sensor in W or kW.

### 🧪 Try it in 30 seconds

No sensors needed. Add a card, open the code editor and paste:

```yaml
type: custom:energy-flow-card-pro
demo: true
```

## 🎯 Highlights

<table>
  <tr>
    <td width="50%" valign="top">

### 🔴 Live
- Animated energy-flow lines
- Responsive desktop, tablet and mobile layout
- Six layouts: flow, circle, straight, arc, sankey, live
- Battery time to full/empty, configurable power warnings
- Optional grid CO₂ sensor

### 🕰️ History and replay
- Per-node 24-hour history popups
- Whole-card replay with a history bar: area graph, event dots, date picker, play button
- History window up to 168 hours, loaded from recorder statistics first (fast)

### 🌳 Hierarchy and groups
- Consumers in branches (`Desk → power strip → PC / PS5 / TV`)
- Optional groups with summed power and shared history
- Warnings propagate up the branch tree

    </td>
    <td width="50%" valign="top">

### 💶 Pricing and statistics
- Fixed tariffs or Home Assistant price entities
- Energy and cost for **today / week / month** (long-term statistics, T1/T2 counters)
- Price chart for today/tomorrow (Nord Pool, ENTSO-e, EnergyZero, Frank Energie, Zonneplan)
- Gas node with flow (m³/h), daily usage and cost, kept out of the electrical balance

### 🔌 Grid details
- Optional **L1 / L2 / L3** graph with phase power, voltage and current
- Calculated **L1** fallback for meters that expose total + L2 + L3 only

### 🛠️ Setup
- Visual editor with curated color presets
- **Import from the Energy dashboard** in one click
- Demo mode for safe testing
- English, Dutch and German UI (follows the Home Assistant language)

    </td>
  </tr>
</table>

## 🖼️ Gallery

> Click a title to expand the screenshots.


<details>
<summary><b>💻 Desktop overview</b></summary>
<br>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/en/hero-desktop.png"><img src="docs/images/en/hero-desktop-light.png" alt="Energy Flow Card Pro desktop overview" width="900"></picture>
</p>

</details>

<details open>
<summary><b>📱 On your phone: overview, hierarchy focus and Grid popup</b></summary>
<br>

A compact Home-centered layout that stays readable on a phone, with prices, replay and warning badges. Tap a parent device to drill into the branch behind it, for example `Home → Desk → power strip → PC / PS5 / 3D printer`. Tap the Grid to inspect its history with optional L1 / L2 / L3 overlays, plus pricing, costs and diagnostics in the same popup.

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/en/phones-main.png"><img src="docs/images/en/phones-main-light.png" alt="Three phones: dashboard with two cards, hierarchy focus on Desk, and the Grid popup with the L1 L2 L3 graph" width="900"></picture>
</p>

</details>

<details>
<summary><b>🕰️ History bar and replay</b></summary>
<br>

Scrub the whole card back in time: area graph with event dots (grid import/feed-in switch, solar peak, battery full/empty, high load), date and time picker, step buttons and a play button with adjustable speed.

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/history-bar.jpg"><img src="docs/images/history-bar-light.jpg" alt="History bar with area graph and events" width="760"></picture>
</p>

</details>

<details>
<summary><b>🩺 Diagnostics that find the problem for you</b></summary>
<br>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/en/phones-diagnostics.png"><img src="docs/images/en/phones-diagnostics-light.png" alt="Card with diagnostic warning badges and a diagnostic popup for an unavailable sensor" width="620"></picture>
</p>

<p align="center"><sub>Warning badges on the card (left) and the diagnostic popup (right).</sub></p>

The card can flag:

- missing power entities
- `unknown` or `unavailable` states
- stale primary power sensors
- measurable Home energy-balance differences
- warnings or errors in descendants of a hierarchical consumer branch

</details>

<details>
<summary><b>🛠️ Visual editor</b></summary>
<br>

No YAML needed. Devices, connections, prices, display and general settings each have their own tab, and **Import from Energy dashboard** takes over your existing setup.

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/en/phone-editor.png"><img src="docs/images/en/phone-editor-light.png" alt="Energy Flow Card Pro editor on a phone" width="300"></picture>
</p>

</details>

## 🎨 Layouts

Pick the look with `layout.mode`:

| Mode | What you get |
| --- | --- |
| `flow` | The default: automatic and compact, best for larger setups and hierarchies |
| `circle` | Round: fixed spots around Home |
| `straight` | Straight: top to bottom |
| `arc` | Producers on a dashed sun arc, with sunrise and sunset when `sun.sun` exists |
| `sankey` | Ribbons from the sources through Home to the devices |
| `live` | Like `sankey`, with solid ribbons |

```yaml
type: custom:energy-flow-card-pro
layout:
  mode: sankey
```

<details>
<summary><b>🖼️ Show the new layouts</b></summary>
<br>

<table>
  <tr>
    <td align="center" width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/layout-sankey.jpg"><img src="docs/images/layout-sankey-light.jpg" alt="Sankey layout" width="440"></picture><br><sub><b>Sankey</b><br>Gradient ribbons from sources to devices</sub></td>
    <td align="center" width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/layout-live.jpg"><img src="docs/images/layout-live-light.jpg" alt="Live layout" width="440"></picture><br><sub><b>Live</b><br>The same flows in solid colors</sub></td>
  </tr>
  <tr>
    <td align="center" colspan="2"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/layout-arc.jpg"><img src="docs/images/layout-arc-light.jpg" alt="Arc layout" width="520"></picture><br><sub><b>Arc</b><br>Producers travel along a sun arc, with sunrise and sunset times from <code>sun.sun</code></sub></td>
  </tr>
</table>

</details>

In the sankey and live views devices below 3 % of the home power are merged, and there is no hierarchy focus on mobile. Existing `flow`, `circle` and `straight` configurations are unchanged.

## 📦 Installation

### HACS (recommended)

Energy Flow Card Pro is available in the **default HACS repository**.

1. Open **HACS** in Home Assistant.
2. Search for **Energy Flow Card Pro**.
3. Open the card and select **Download**.
4. Reload the Home Assistant frontend if requested.

HACS manages the frontend resource for you and installs:

```text
energy-flow-card-pro.js
```

<details>
<summary><b>Manual installation</b></summary>

1. Download `energy-flow-card-pro.js` from the latest GitHub release.
2. Copy it to a folder under `/config/www/`, for example:

   ```text
   /config/www/energy-flow-card-pro/energy-flow-card-pro.js
   ```

3. Add the Lovelace resource:

   ```text
   /local/energy-flow-card-pro/energy-flow-card-pro.js
   ```

4. Add the card with:

   ```yaml
   type: custom:energy-flow-card-pro
   ```

> Do not keep a manual resource active at the same time as the HACS-installed resource.

</details>

## 🚀 Quick start

The visual editor is the recommended way to configure the card. Use the card picker, or create the card in YAML:

```yaml
type: custom:energy-flow-card-pro
demo: true   # safe preview without sensors
```

Home is created automatically. A small manual example:

```yaml
type: custom:energy-flow-card-pro
nodes:
  - name: Grid
    type: grid
    power_entity: sensor.grid_power

  - name: Solar
    type: solar
    power_entity: sensor.solar_power

  - name: Battery
    type: battery
    power_entity: sensor.battery_power

  - name: Desk
    type: consumer
    power_entity: sensor.desk_power
```

If `connections` is omitted, the normal **Home-centered topology** is built automatically.

### Already use the Energy dashboard?

Skip the YAML:

1. Add the card and open the visual editor.
2. Go to the **General** tab and press **Import from Energy dashboard**.
3. Review the devices, then adjust names, icons and colors.

The import takes over grid (including T1/T2 counters), solar, battery, gas, individual devices (with their `included_in_stat` hierarchy) and tariffs. Existing devices are never removed; only empty fields are filled in.

## 📚 Feature guides

<details>
<summary><b>🌳 Hierarchical consumers</b></summary>

On narrow cards (below 700px) only the top level is shown and a tap on a parent or a grouped node reveals its devices. Set `focus_hierarchy: true` to get the same on wide cards; open the parent's popup with a second click.

A parent device can represent a measured total, while child devices show the detailed breakdown behind it.

```yaml
nodes:
  - id: desk
    name: Desk
    type: consumer
    power_entity: sensor.desk_power

  - id: strip
    name: Power strip
    type: consumer
    power_entity: sensor.power_strip_power
    connected_to: desk

  - name: Computer
    type: consumer
    power_entity: sensor.pc_power
    connected_to: strip

  - name: TV
    type: consumer
    power_entity: sensor.tv_power
    connected_to: strip

  - name: 3D Printer
    type: consumer
    power_entity: sensor.printer_power
    connected_to: desk
```

Child devices are a **breakdown of the parent branch** and are not double-counted at Home level.

Parent nodes can show a **descendant count badge**, and warnings in deep child devices propagate upward so you can still spot problems from the main card.

</details>

<details>
<summary><b>🕰️ History and replay</b></summary>

Energy Flow Card Pro preloads one bundled history set (24 hours by default, up to 168 with `history_bar.hours`) and caches it for fast graph opening. It reads the recorder statistics first and only falls back to the slower state history for sensors without statistics.

- Click a node to open its history popup.
- Hover on desktop or tap/drag on touch devices to inspect a specific moment.
- Use the history bar on the main card to inspect the **entire energy flow** at an earlier point in time: drag the slider, step, pick a date and time, jump to an event, or press play.
- Press **Live** to return to current values.

```yaml
history_bar:
  style: full          # full | compact | minimal
  hours: 48
  series: home         # home | grid | solar | battery, or a device id
  events: [solar_peak, battery, grid_flip, load_high]
```

Recorder history must be available for the relevant entities.

</details>

<details>
<summary><b>💶 Pricing and energy statistics</b></summary>

Supported pricing modes:

- none
- fixed import/export tariffs
- Home Assistant import/export price entities

The Grid popup can show:

- live import/export price
- cost at this moment
- signed daily financial result (`export revenue - import cost`)

The Home popup can show **Today / This week / This month** energy and cost statistics when enough energy counters are configured. These come from Home Assistant's long-term statistics, so monthly totals stay correct after the 10-day history purge.

With a dynamic price sensor, the Grid popup also shows today's and tomorrow's prices as a bar chart with the cheapest 3-hour window. A `gas` node adds gas usage and cost.

With pricing configured, the header shows both prices. Hide either with `show_import_price: false` or `show_export_price: false` (also in the editor, tab **Prices**). Costs in the popup are not affected.

See [configuration](docs/configuration.md) for all options.

</details>

<details>
<summary><b>🩺 Diagnostics options</b></summary>

```yaml
stale_minutes: 30   # warn after 30 minutes without change (default 15, 0 = off)
nodes:
  - name: Battery
    type: battery
    power_entity: sensor.battery_power
    min_soc_entity: number.battery_min_soc  # lower limit for "time to empty"; wins over min_soc
    mode_entity: sensor.ess_mode   # icon badge on the battery, full text on hover and in the popup
    mode_icons:                    # optional; state (raw or translated) -> icon, otherwise mdi:cog-outline
      "Keep batteries charged": mdi:battery-lock
      "External control": mdi:remote
```

A sensor that stays at 0 is never reported as not updated, and neither is solar while `sun.sun` is below the horizon.

</details>

<details>
<summary><b>📐 Card size</b></summary>

By default the card uses the full column width and its height follows the layout. Both can be set (also in the visual editor, tab **Display**):

```yaml
type: custom:energy-flow-card-pro
auto_size: true  # scale the graph to the available space
width: 600     # pixels, or e.g. "80%"
height: 400    # pixels, or e.g. "60vh"; at least 300px
```

- `auto_size` removes the 860px limit of the graph and keeps it within the screen height. Handy for panel views.
- The card is never wider than its dashboard column and is centered when narrower.
- The flow graph scales into the space left by the title and history bar.
- Below 700px card width the compact mobile view is used.
- In sections dashboards the card fills the size chosen in the **Layout** tab; use either that or `height`, not both.

</details>

<details>
<summary><b>🛠️ Visual editor in detail</b></summary>

The built-in visual editor has five tabs:

- **Devices:** one line per device with its current value, grouped by kind, with a search field. Open a line to edit it.
- **Connections:** links to Home, other connections and groups.
- **Prices**, **Display** (layout, size, history bar, colors) and **General** (Home sensor, warnings, demo, energy dashboard import).

Use **Import from Energy dashboard** to take over grid (including T1/T2), solar, battery, gas, individual devices (with their `included_in_stat` hierarchy) and tariffs from Home Assistant's Energy settings. Existing devices are never removed; only empty fields are filled in.

</details>

<details>
<summary><b>🌍 Languages</b></summary>

The card, the visual editor and configuration errors follow the Home Assistant language: **English, Dutch and German**. Other languages fall back to English.

To add a language, copy `src/i18n/en.ts` to `src/i18n/<code>.ts`, type it as `Messages`, translate the values (keep `{placeholders}`) and register it in `LANGUAGES` in `src/helpers/i18n.ts`. `npm run check` reports missing keys.

</details>

<details>
<summary><b>🔁 Migration from the older technical name</b></summary>

Before v0.17.0 the project used:

```text
energy-flow-card.js
custom:energy-flow-card
```

The current technical identifiers are:

```text
energy-flow-card-pro.js
custom:energy-flow-card-pro
```

If you were using the older manual resource, remove the old resource before switching to the new HACS-managed installation.

</details>

## 📖 Documentation

| | |
| --- | --- |
| ⚙️ [Configuration reference](docs/configuration.md) | every option explained |
| 🧯 [Troubleshooting](docs/troubleshooting.md) | when something looks wrong |
| 🔄 [Migration and upgrades](docs/migration.md) | moving between versions |
| 🚢 [Release process](docs/releasing.md) | how releases are made |
| 🗂️ [Documentation index](docs/README.md) | all docs at a glance |
| 📝 [Changelog](CHANGELOG.md) | what changed and when |

## 🆘 Support

When reporting an issue, include:

- Energy Flow Card Pro version
- Home Assistant version
- whether the issue is on desktop, tablet or mobile
- a screenshot of the problem
- the relevant card configuration (private entity names can be masked)
- browser/app console errors if available

---

<p align="center">
  Made for Home Assistant · <a href="LICENSE">MIT License</a>
</p>
