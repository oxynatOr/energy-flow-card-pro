# Energy Flow Card Pro

Energy Flow Card Pro is a custom Home Assistant Lovelace card for **live energy flows, device-level power, historical replay, diagnostics, hierarchical consumer branches, three-phase Grid details and optional electricity pricing**.

It is designed to scale from a simple **Home / Grid / PV / Battery** overview to larger setups with **grouped devices, branch drill-down, replay and per-node history popups**.

<p align="center">
  <img src="docs/images/hero-desktop.png" alt="Energy Flow Card Pro desktop overview" width="900">
</p>

## Highlights

- Live animated energy-flow lines
- Responsive desktop, tablet and mobile layout
- 24-hour per-node history popups
- Whole-card 24-hour replay
- Hierarchical consumers (for example `Desk -> power strip -> PC / PS5 / TV`)
- Warning badges and diagnostics that propagate up the branch tree
- Optional groups with summed power and shared history
- Optional Grid L1/L2/L3 graph with phase power, voltage and current support
- Automatic calculated **L1** fallback for meters that expose total + L2 + L3 only
- Optional pricing with fixed tariffs or Home Assistant price entities
- Home energy/cost statistics for **today / this week / this month**
- Gas node with flow (m³/h), daily usage and gas cost — kept out of the electrical balance
- Week/month statistics from Home Assistant long-term statistics, including T1/T2 counters
- Electricity price chart for today/tomorrow (Nord Pool, ENTSO-e, EnergyZero, Frank Energie, Zonneplan)
- Import from the Home Assistant Energy dashboard in the visual editor
- Battery time to full/empty, configurable power warnings and an optional grid CO₂ sensor
- Demo mode for safe testing without sensors
- Dutch and English UI following the Home Assistant frontend language
- Curated color presets in the visual editor

## Quick look

### Mobile overview

A compact Home-centered layout that stays readable on a phone while still showing prices, replay and warning badges.

<p align="center">
  <img src="docs/images/overview-mobile.jpg" alt="Mobile overview" width="760">
</p>

### Hierarchy focus

Drill into a parent device to see the branch behind it, for example `Home -> Desk -> power strip -> PC / PS5 / 3D printer`.

<p align="center">
  <img src="docs/images/hierarchy-mobile.jpg" alt="Hierarchy focus on mobile" width="460">
</p>

### Three-phase Grid popup

Inspect Grid history with optional L1 / L2 / L3 overlays, plus pricing, costs and diagnostics in the same popup.

<p align="center">
  <img src="docs/images/grid-popup-phases.jpg" alt="Grid popup with L1 L2 L3 graph" width="460">
</p>

## Installation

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

### Card type

Use the card picker/editor, or create the card in YAML with:

```yaml
type: custom:energy-flow-card-pro
```

For a quick working preview:

```yaml
type: custom:energy-flow-card-pro
demo: true
```

## Manual installation

HACS is recommended, but manual installation is also supported.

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

## Quick start

The visual editor is the recommended way to configure the card.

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

## Diagnostics options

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

## Header prices

With pricing configured, the header shows both prices. Hide either with `show_import_price: false` or `show_export_price: false` (also in the editor, tab **Prices**). Costs in the popup are not affected.

## Card size

By default the card uses the full column width and its height follows the layout. Both can be set (also in the visual editor, step **Preview**):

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

## Hierarchical consumers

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

## History and replay

Energy Flow Card Pro preloads one bundled 24-hour history set and caches it for fast graph opening.

- Click a node to open its 24-hour history popup.
- Hover on desktop or tap/drag on touch devices to inspect a specific moment.
- Use the Replay slider on the main card to inspect the **entire energy flow** at an earlier point in the last 24 hours.
- Press **Live** to return to current values.

Recorder history must be available for the relevant entities.

## Pricing and energy statistics

Supported pricing modes:

- none
- fixed import/export tariffs
- Home Assistant import/export price entities

The Grid popup can show:

- live import/export price
- cost at this moment
- signed daily financial result (`export revenue - import cost`)

The Home popup can show **Today / This week / This month** energy and cost statistics when enough energy counters are configured. These come from Home Assistant's long-term statistics, so monthly totals stay correct after the 10-day history purge.

With a dynamic price sensor, the Grid popup also shows today's and tomorrow's prices as a bar chart with the cheapest 3-hour window. A `gas` node adds gas usage and cost. See [configuration](docs/configuration.md) for all options.

## Diagnostics

Diagnostics are available per node and are designed to make sensor/data issues easy to spot.

<table>
  <tr>
    <td align="center"><strong>Warning badges on the card</strong></td>
    <td align="center"><strong>Diagnostic popup example</strong></td>
  </tr>
  <tr>
    <td><img src="docs/images/diagnostics-overview.jpg" alt="Card with diagnostic warning badges" width="260"></td>
    <td><img src="docs/images/diagnostics-popup.jpg" alt="Diagnostic popup example" width="260"></td>
  </tr>
</table>

The card can flag:

- missing power entities
- `unknown` or `unavailable` states
- stale primary power sensors
- measurable Home energy-balance differences
- warnings or errors in descendants of a hierarchical consumer branch

## Visual editor

The built-in visual editor is the easiest way to configure the card. It has five tabs:

- **Devices:** one line per device with its current value, grouped by kind, with a search field. Open a line to edit it.
- **Connections:** links to Home, other connections and groups.
- **Prices**, **Display** (layout, size, colors, preview) and **General** (Home sensor, warnings, demo, energy dashboard import).

Use **Import from Energy dashboard** to take over grid (including T1/T2), solar, battery, gas, individual devices (with their `included_in_stat` hierarchy) and tariffs from Home Assistant's Energy settings. Existing devices are never removed; only empty fields are filled in.

<p align="center">
  <img src="docs/images/editor-mobile.jpg" alt="Energy Flow Card Pro editor on mobile" width="420">
</p>

## Languages

The card, the visual editor and configuration errors follow the Home Assistant language: **English, Dutch and German**. Other languages fall back to English.

To add a language, copy `src/i18n/en.ts` to `src/i18n/<code>.ts`, type it as `Messages`, translate the values (keep `{placeholders}`) and register it in `LANGUAGES` in `src/helpers/i18n.ts`. `npm run check` reports missing keys.

## Documentation

- [Configuration reference](docs/configuration.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Migration and upgrades](docs/migration.md)
- [Release process](docs/releasing.md)
- [Documentation index](docs/README.md)
- [Changelog](CHANGELOG.md)

## Migration from the older technical name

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

## Support

When reporting an issue, include:

- Energy Flow Card Pro version
- Home Assistant version
- whether the issue is on desktop, tablet or mobile
- a screenshot of the problem
- the relevant card configuration (private entity names can be masked)
- browser/app console errors if available
