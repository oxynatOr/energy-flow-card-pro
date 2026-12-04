/**
 * Alle kleuren zijn CSS-variabelen met een standaardwaarde, zodat thema's ze kunnen
 * overschrijven: --efc-solar, --efc-grid, --efc-battery, --efc-home, --efc-ev,
 * --efc-generator, --efc-producer, --efc-consumer en --efc-node-bg.
 */
export const styles = `
:host { display: block; height: 100%; }

ha-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  box-sizing: border-box;
  position: relative;
  overflow: hidden;
  color: var(--primary-text-color, #212121);
}
ha-card.fallback {
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border-radius: var(--ha-card-border-radius, 12px);
  border: 1px solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
  font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
}

/* One header row; its text grows with the card width, between fixed limits. */
.header { flex: 0 0 auto; container-type: inline-size; border-bottom: 1px solid var(--divider-color, #e0e0e0); }
.header-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 16px; min-height: 32px; }
.heading {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; line-height: 1.3;
  font-size: 16px; font-size: clamp(16px, 0.75cqw + 11px, 24px);
}
.replay-controls { flex: 0 0 auto; container-type: inline-size; }
.stage { position: relative; display: flex; flex-direction: column; flex: 1 1 auto; padding: 10px 12px 18px; min-height: 0; }
.flow { display: block; flex: 1 1 auto; width: 100%; max-width: 860px; height: auto; min-height: 0; margin: 0 auto; }

.badge {
  position: absolute; top: 10px; left: 12px; z-index: 1;
  padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 500;
  color: var(--secondary-text-color, #727272);
  border: 1px solid var(--divider-color, #e0e0e0);
}

.price-panel {
  margin-left: auto;
  display: flex; align-items: stretch; gap: 0.8em;
  padding: 4px 10px; border-radius: 10px;
  font-size: 12px; font-size: clamp(12px, 0.35cqw + 10px, 16px);
  color: var(--primary-text-color, #212121);
  background: color-mix(in srgb, var(--secondary-background-color, #f5f5f5) 60%, transparent);
}
.price-item { display: flex; flex-direction: column; gap: 1px; line-height: 1.15; }
.price-label {
  color: var(--secondary-text-color, #727272); font-size: 0.75em; font-weight: 600;
  text-transform: uppercase; letter-spacing: .035em;
}
.price-value { font-size: 1em; font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; }
.price-divider { width: 1px; background: var(--divider-color, #e0e0e0); }

.empty { padding: 32px 24px; text-align: center; }
.empty strong { display: block; font-size: 15px; margin-bottom: 6px; }
.empty span { color: var(--secondary-text-color, #727272); font-size: 14px; line-height: 1.4; }

/* Kleuren per type */
.type-solar { --c: var(--efc-solar, #f0a202); }
.type-grid { --c: var(--efc-grid, #5a78d1); }
.type-battery { --c: var(--efc-battery, #33b07a); }
.type-home { --c: var(--efc-home, var(--secondary-text-color, #727272)); }
.type-ev_charger { --c: var(--efc-ev, #9a6fd6); }
.type-backup { --c: var(--efc-backup, #c95a8a); }
.type-generator { --c: var(--efc-generator, #cf6a4e); }
.type-producer { --c: var(--efc-producer, #b5a220); }
.type-gas { --c: var(--efc-gas, #e5793b); }
.type-consumer, .type-heat_pump, .type-boiler, .type-airco { --c: var(--efc-consumer, #2fa4b8); }

/* Verbindingen */
.line { stroke: var(--c); stroke-linecap: round; opacity: 0.28; }
.connection[data-flow="flowing"] .line { opacity: 0.55; }
.connection[data-flow="unknown"] .line { stroke-dasharray: 2 7; opacity: 0.4; }
.particle { fill: var(--c); }
.chevron { stroke: var(--c); stroke-linecap: round; stroke-linejoin: round; display: none; }
.connection[data-flow="flowing"][data-animated="false"] .chevron { display: block; }

/* Nodes */
.node { cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent; }
.ring {
  fill: var(--efc-node-bg, var(--card-background-color, #fff));
  stroke: var(--c); stroke-width: 2.4;
}
.halo { fill: none; stroke: var(--c); stroke-width: 1.5; opacity: 0; transition: opacity 0.3s; }
.node[data-status="valid"] .halo, .node[data-status="charging"] .halo { opacity: 0.28; }
.node:hover .halo { opacity: 0.5; }
.node:focus-visible .halo { opacity: 0.9; stroke-width: 2.5; }
.glyph { stroke: var(--c); color: var(--c); }

.value {
  fill: var(--primary-text-color, #212121);
  font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums;
}
.soc { fill: var(--primary-text-color, #212121); font-size: 13px; font-weight: 600; }
.name-in { fill: var(--primary-text-color, #212121); font-size: 12px; font-weight: 600; }
.label { fill: var(--primary-text-color, #212121); font-size: 13px; font-weight: 500; }
.label, .sub {
  paint-order: stroke; stroke-linejoin: round; stroke-width: 5px;
  stroke: var(--ha-card-background, var(--card-background-color, #fff));
}
.sub { fill: var(--secondary-text-color, #727272); font-size: 11px; }

/* Routed layouts share bus segments: use opaque tints, so overlapping lines do not add up. */
.layout-flow .line, .layout-straight .line {
  opacity: 1; stroke: color-mix(in srgb, var(--c) 38%, var(--ha-card-background, var(--card-background-color, #fff)));
}
.layout-flow .connection[data-flow="flowing"] .line, .layout-straight .connection[data-flow="flowing"] .line {
  opacity: 1; stroke: color-mix(in srgb, var(--c) 72%, var(--ha-card-background, var(--card-background-color, #fff)));
}
.layout-flow .connection[data-flow="unknown"] .line, .layout-straight .connection[data-flow="unknown"] .line {
  opacity: 1; stroke: color-mix(in srgb, var(--c) 50%, var(--ha-card-background, var(--card-background-color, #fff)));
}

/* Flow-weergave: lijnen zijn de hoofdzaak, nodes blijven rustig en compact. */
.layout-flow .halo { stroke-width: 1; }
.layout-flow .node[data-status="valid"] .halo,
.layout-flow .node[data-status="charging"] .halo { opacity: 0.12; }

.value.long { font-size: 12px; }
.node[data-status="zero"] .value { fill: var(--secondary-text-color, #727272); font-weight: 500; }
.node[data-status="invalid"], .node[data-status="unknown"] { opacity: 0.72; }
.node[data-status="invalid"] .ring, .node[data-status="unknown"] .ring {
  stroke: var(--disabled-text-color, #9e9e9e); stroke-dasharray: 5 5;
}
.node[data-status="unavailable"] .ring { stroke: var(--error-color, #db4437); stroke-dasharray: 5 5; }
.node[data-status="unavailable"] .value { fill: var(--error-color, #db4437); font-size: 24px; }

.charging { display: none; }
.node[data-status="charging"] .charging { display: block; }
.charging circle { fill: var(--c); }
.bolt { fill: var(--card-background-color, #fff); }
.mode-badge circle { fill: var(--card-background-color, #fff); stroke: var(--c); stroke-width: 1.5; }
.diagnostic-badge circle { fill: var(--warning-color, #f9a825); stroke: var(--card-background-color, #fff); stroke-width: 1.5; }
.diagnostic-badge[data-severity="error"] circle { fill: var(--error-color, #db4437); }
.diagnostic-badge text { fill: #fff; font-size: 12px; font-weight: 800; stroke: none; }
.child-badge circle { fill: color-mix(in srgb, var(--c) 82%, var(--card-background-color, #fff)); stroke: var(--card-background-color, #fff); stroke-width: 1.5; }
.child-badge text { fill: #fff; font-size: 9px; font-weight: 800; stroke: none; }

/* Detailweergave */
.popup {
  position: fixed; inset: 0; z-index: 9999;
  display: flex; align-items: center; justify-content: center; padding: 16px;
  box-sizing: border-box;
  background: color-mix(in srgb, var(--card-background-color, #fff) 58%, transparent);
  -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px);
}
.popup[hidden] { display: none; }
.popup-panel {
  width: min(calc(100vw - 32px), 500px); max-height: calc(100vh - 32px); overflow: auto;
  background: var(--card-background-color, #fff);
  border: 1px solid var(--divider-color, #e0e0e0); border-top: 4px solid var(--c);
  border-radius: 16px; padding: 16px 18px 18px; box-sizing: border-box;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.18);
}
.popup-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.popup-title { margin: 0; font-size: 17px; font-weight: 600; }
.popup-close {
  border: 0; background: transparent; color: var(--secondary-text-color, #727272);
  font-size: 26px; line-height: 1; width: 36px; height: 36px; border-radius: 50%; cursor: pointer;
}
.popup-close:hover { background: var(--secondary-background-color, #f0f0f0); }
.popup-close:focus-visible { outline: 2px solid var(--c); }
.popup-big { display: flex; align-items: baseline; gap: 10px; margin: 6px 0 4px; flex-wrap: wrap; }
.popup-value { font-size: 32px; font-weight: 600; font-variant-numeric: tabular-nums; }
.popup-panel[data-status="unavailable"] .popup-value { color: var(--error-color, #db4437); }
.popup-label { color: var(--secondary-text-color, #727272); font-size: 14px; }
.popup-section h3 { margin: 12px 0 2px; font-size: 13px; font-weight: 500; color: var(--secondary-text-color, #727272); }
.graph { display: block; width: 100%; height: auto; }
.graph .trace { stroke: var(--c); stroke-width: 1.8; stroke-linejoin: round; }
.graph .area { fill: var(--c); opacity: 0.14; }
.graph .zero { stroke: var(--divider-color, #cfcfcf); stroke-dasharray: 3 3; }
.graph .axis { fill: var(--secondary-text-color, #727272); font-size: 10.5px; }
.price-graph .bar { fill: var(--c, #5a78d1); opacity: 0.45; }
.price-graph .bar.cheapest { fill: var(--success-color, #43a047); opacity: 0.8; }
.price-graph .bar.priciest { fill: var(--error-color, #db4437); opacity: 0.7; }
.price-graph .bar.negative { fill: var(--success-color, #43a047); opacity: 0.6; }
.price-graph .bar.current { fill: var(--primary-text-color, #212121); opacity: 0.9; }
.price-graph .day-split { stroke: var(--divider-color, #cfcfcf); stroke-dasharray: 2 3; }
.price-hint { margin: 6px 0 0; font-size: 12px; color: var(--secondary-text-color, #727272); }
.interactive-graph { touch-action: none; cursor: crosshair; overscroll-behavior: contain; }
.inspect-hit { pointer-events: all; cursor: crosshair; outline: none; }
.inspect-marker { stroke: var(--primary-text-color, #fff); stroke-width: 1; stroke-dasharray: 3 3; opacity: 0.7; pointer-events: none; }
.inspect-dot { fill: var(--c); stroke: var(--card-background-color, #111); stroke-width: 1.5; pointer-events: none; }
.inspect-dot.phase-1 { fill: var(--efc-phase-l1, #42a5f5); }
.inspect-dot.phase-2 { fill: var(--efc-phase-l2, #ffb300); }
.inspect-dot.phase-3 { fill: var(--efc-phase-l3, #ab47bc); }
.inspect-tooltip { pointer-events: none; }
.inspect-tooltip rect { fill: color-mix(in srgb, var(--card-background-color, #111) 94%, var(--primary-text-color, #fff) 6%); stroke: var(--divider-color, #555); stroke-width: 0.8; }
.inspect-text { fill: var(--primary-text-color, #fff); font-size: 9px; font-weight: 600; font-variant-numeric: tabular-nums; }
.inspect-time { fill: var(--secondary-text-color, #aaa); font-weight: 500; }
.phase-trace { stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.phase-l1 { --phase-c: var(--efc-phase-l1, #42a5f5); }
.phase-l2 { --phase-c: var(--efc-phase-l2, #ffb300); }
.phase-l3 { --phase-c: var(--efc-phase-l3, #ab47bc); }
.phase-trace.phase-l1, .phase-trace.phase-l2, .phase-trace.phase-l3 { stroke: var(--phase-c); }
.phase-legend { display: flex; gap: 16px; align-items: center; justify-content: center; margin-top: 4px; font-size: 12px; color: var(--secondary-text-color, #727272); }
.phase-key { display: inline-flex; align-items: center; gap: 6px; }
.phase-key i { width: 16px; height: 3px; border-radius: 99px; background: var(--phase-c); display: inline-block; }
.phase-toggle { display: grid; grid-template-columns: auto 1fr; column-gap: 10px; align-items: center; margin-top: 10px; cursor: pointer; }
.phase-toggle input { width: 18px; height: 18px; grid-row: 1 / span 2; }
.phase-toggle span { font-size: 14px; color: var(--primary-text-color); }
.phase-toggle small { font-size: 12px; color: var(--secondary-text-color, #727272); }
.popup-empty { padding: 22px 0; text-align: center; color: var(--secondary-text-color, #727272); font-size: 14px; }
.popup-rows { display: grid; grid-template-columns: 1fr auto; gap: 6px 16px; margin: 12px 0 0; font-size: 14px; }
.popup-rows dt { color: var(--secondary-text-color, #727272); }
.popup-rows dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
.popup-note { margin: 12px 0 0; font-size: 13px; color: var(--secondary-text-color, #727272); }
.diagnostics { margin-top: 14px; padding: 11px 12px; border: 1px solid var(--divider-color, #e0e0e0); border-radius: 10px; background: color-mix(in srgb, var(--secondary-background-color, #f5f5f5) 65%, transparent); }
.diagnostics-head { display: flex; align-items: center; gap: 7px; }
.diagnostics-head h3 { margin: 0; font-size: 13px; font-weight: 600; }
.diagnostics-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--success-color, #43a047); flex: 0 0 auto; }
.diagnostics-warning .diagnostics-dot { background: var(--warning-color, #f9a825); }
.diagnostics-error .diagnostics-dot { background: var(--error-color, #db4437); }
.diagnostics-info .diagnostics-dot { background: var(--info-color, #039be5); }
.diagnostics-message { margin: 7px 0 0; font-size: 13px; color: var(--secondary-text-color, #727272); }
.diagnostics-rows { display: grid; grid-template-columns: 1fr auto; gap: 6px 16px; margin: 8px 0 0; font-size: 13px; }
.diagnostics-rows dt { color: var(--secondary-text-color, #727272); }
.diagnostics-rows dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }

.replay-controls {
  position: relative; margin: 0 12px 10px; padding: 6px 8px 5px;
  border: 1px solid var(--divider-color, #e0e0e0); border-radius: 10px;
  background: color-mix(in srgb, var(--secondary-background-color, #f5f5f5) 42%, transparent);
  font-size: clamp(10px, 0.25cqw + 8px, 13px);
}
.replay-controls.active { border-color: color-mix(in srgb, var(--primary-color, #03a9f4) 70%, var(--divider-color, #e0e0e0)); }
.rp-top { display: flex; align-items: center; gap: 4px; min-height: 28px; }
.rp-btn { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--primary-text-color, #212121); cursor: pointer; --mdc-icon-size: 18px; }
.rp-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--primary-color, #03a9f4) 16%, transparent); }
.rp-btn[data-rp="play"] { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
.rp-btn:disabled, .rp-chip:disabled, .rp-live:disabled { opacity: .45; cursor: default; }
.rp-time { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 650; font-variant-numeric: tabular-nums; text-align: center; }
.rp-chip { flex: 0 0 auto; border: 1px solid var(--divider-color, #e0e0e0); border-radius: 999px; padding: 2px 8px; background: transparent; color: var(--secondary-text-color, #727272); font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
.rp-live { flex: 0 0 auto; border: 1px solid var(--primary-color, #03a9f4); border-radius: 999px; padding: 2px 9px; background: transparent; color: var(--primary-color, #03a9f4); font: inherit; font-weight: 700; cursor: pointer; white-space: nowrap; }
.rp-live.on { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
.rp-track { position: relative; height: var(--rp-h, 54px); margin-top: 4px; border-radius: 8px; overflow: hidden; background: color-mix(in srgb, var(--primary-text-color, #212121) 5%, transparent); }
.no-data .rp-track { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--primary-text-color, #212121) 7%, transparent) 0 8px, transparent 8px 16px); }
.rp-area { position: absolute; inset: 0; width: 100%; height: 100%; }
.rp-fill { fill: color-mix(in srgb, var(--primary-color, #03a9f4) 28%, transparent); stroke: none; }
.rp-line { fill: none; stroke: var(--primary-color, #03a9f4); stroke-width: 1.5; }
.rp-zero { stroke: var(--secondary-text-color, #727272); stroke-width: 1; stroke-dasharray: 3 3; opacity: .6; }
.rp-dots { position: absolute; inset: 0; pointer-events: none; }
.rp-ev { position: absolute; width: 12px; height: 12px; padding: 0; margin: -6px 0 0 -6px; border: 2px solid var(--card-background-color, #fff); border-radius: 50%; background: var(--warning-color, #ffa600); cursor: pointer; pointer-events: auto; z-index: 3; }
.rp-ev-battery { background: var(--success-color, #43a047); }
.rp-ev-grid_flip { background: var(--info-color, #2196f3); }
.rp-ev-load_high { background: var(--error-color, #db4437); }
.rp-cursor { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--primary-text-color, #212121); pointer-events: none; z-index: 2; }
.rp-slider { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; z-index: 1; }
.rp-ev { z-index: 4; }
.rp-series { position: absolute; top: 3px; left: 4px; z-index: 5; max-width: 60%; padding: 1px 6px; border: 1px solid var(--divider-color, #e0e0e0); border-radius: 999px; background: var(--card-background-color, #fff); color: var(--secondary-text-color, #727272); font: inherit; font-size: 0.9em; font-weight: 600; }
.rp-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--secondary-text-color, #727272); pointer-events: none; }
.rp-axis { display: flex; justify-content: space-between; margin-top: 2px; color: var(--secondary-text-color, #727272); font-size: 0.9em; min-height: 1.2em; }
.rp-legend { display: flex; flex-wrap: nowrap; gap: 10px; overflow: hidden; min-height: 1.3em; color: var(--secondary-text-color, #727272); font-size: 0.9em; white-space: nowrap; }
.rp-key { display: inline-flex; align-items: center; gap: 4px; }
.rp-key i { width: 8px; height: 8px; border-radius: 50%; background: var(--warning-color, #ffa600); }
.rp-key i.rp-ev-battery { background: var(--success-color, #43a047); }
.rp-key i.rp-ev-grid_flip { background: var(--info-color, #2196f3); }
.rp-key i.rp-ev-load_high { background: var(--error-color, #db4437); }
.rp-pop { position: absolute; left: 8px; right: 8px; bottom: calc(100% + 4px); z-index: 10; display: grid; gap: 8px; padding: 10px; border: 1px solid var(--divider-color, #e0e0e0); border-radius: 10px; background: var(--card-background-color, #fff); box-shadow: 0 4px 16px rgba(0, 0, 0, .25); }
.rp-pop[hidden] { display: none; }
.sk-link { fill: var(--c); opacity: .3; transition: opacity .15s; }
.sk-link:hover { opacity: .55; }
.sk-bar { fill: var(--c); }
.sk-box { cursor: pointer; outline: none; }
.sk-box.other { cursor: default; }
.sk-box:hover .sk-bar, .sk-box:focus-visible .sk-bar { opacity: .8; }
.sk-name, .sk-value { paint-order: stroke; stroke: var(--card-background-color, #fff); stroke-width: 3px; stroke-linejoin: round; pointer-events: none; }
.sk-name { font-size: 12px; font-weight: 600; fill: var(--primary-text-color, #212121); }
.sk-inline { font-weight: 400; fill: var(--secondary-text-color, #727272); }
.sk-value { font-size: 11px; fill: var(--secondary-text-color, #727272); }
.sun-arc { fill: none; stroke: var(--divider-color, #c8c8c8); stroke-width: 1.5; stroke-dasharray: 3 5; }
.moon-bg { fill: var(--card-background-color, #fff); stroke: var(--divider-color, #c8c8c8); }
.moon-disc { fill: var(--secondary-text-color, #727272); }
.moon-cut { fill: var(--card-background-color, #fff); }
.sun-time { font-size: 11px; fill: var(--secondary-text-color, #727272); }
.rp-compact { --rp-h: 28px; }
.rp-minimal { --rp-h: 12px; }
.rp-compact .rp-track, .rp-minimal .rp-track { flex: 1 1 auto; min-width: 60px; margin: 0; height: var(--rp-h); }
.rp-compact .rp-time, .rp-minimal .rp-time { flex: 0 0 auto; min-width: 9.5em; text-align: left; }
.rp-compact .rp-series, .rp-minimal .rp-series, .rp-compact .rp-axis, .rp-minimal .rp-axis, .rp-compact .rp-legend, .rp-minimal .rp-legend { display: none; }
.rp-minimal .rp-area, .rp-minimal .rp-dots { display: none; }
.rp-minimal .rp-track { border-radius: 999px; }
.rp-readout { font-size: 1.25em; font-weight: 700; text-align: center; }
.rp-days { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
.rp-day { flex: 1 0 40px; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 5px 2px; border: 1px solid var(--divider-color, #e0e0e0); border-radius: 10px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
.rp-day small { color: var(--secondary-text-color, #727272); text-transform: uppercase; font-size: .8em; }
.rp-day b { font-size: 1.15em; }
.rp-day.on { background: var(--primary-color, #03a9f4); border-color: transparent; color: var(--text-primary-color, #fff); }
.rp-day.on small { color: inherit; opacity: .85; }
.rp-time-pick { display: grid; gap: 2px; }
.rp-daytime { width: 100%; margin: 0; accent-color: var(--primary-color, #03a9f4); }
.rp-ticks { display: flex; justify-content: space-between; color: var(--secondary-text-color, #727272); font-size: .85em; }
.rp-chip i { display: inline-block; width: 8px; height: 8px; margin-right: 5px; border-radius: 50%; background: var(--warning-color, #ffa600); }
.rp-chip i.rp-ev-battery { background: var(--success-color, #43a047); }
.rp-chip i.rp-ev-grid_flip { background: var(--info-color, #2196f3); }
.rp-chip i.rp-ev-load_high { background: var(--error-color, #db4437); }
.rp-input { width: 100%; box-sizing: border-box; padding: 6px; border: 1px solid var(--divider-color, #e0e0e0); border-radius: 8px; background: transparent; color: inherit; font: inherit; }
.rp-chips, .rp-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.rp-actions { justify-content: flex-end; }
.rp-hint { color: var(--secondary-text-color, #727272); font-size: 0.9em; }
@media (prefers-reduced-motion: reduce) { .rp-btn, .rp-chip, .rp-live { transition: none; } }

.mobile-focus-nav {
  display: flex; align-items: center; gap: 8px; flex: 1 1 200px; min-width: 0; color: var(--secondary-text-color, #727272);
  font-size: 13px; font-size: clamp(13px, 0.45cqw + 10px, 17px);
}
.mobile-focus-back {
  width: 2.1em; height: 2.1em; flex: 0 0 auto; border-radius: 8px; border: 0; cursor: pointer;
  background: var(--secondary-background-color, #f5f5f5); color: var(--primary-text-color, #212121);
  font: inherit; font-size: 1.2em; line-height: 1;
}
.mobile-focus-root { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mobile-focus-path { color: var(--primary-text-color, #212121); }
/* The whole path uses the heading size; only colour and weight set the parts apart. */
.mobile-focus-root, .mobile-focus-sep {
  line-height: 1.3; font-weight: 400; font-size: 16px; font-size: clamp(16px, 0.75cqw + 11px, 24px);
}


.energy-stats {
  margin-top: 14px; padding: 12px; border-radius: 12px;
  border: 1px solid var(--divider-color, #ddd);
  background: color-mix(in srgb, var(--secondary-background-color, #f5f5f5) 42%, transparent);
}
.energy-stats > h3 { margin: 0 0 10px; font-size: 13px; }
.energy-stats-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; }
.energy-stats-tab {
  border: 1px solid var(--divider-color, #ddd); border-radius: 999px; padding: 6px 8px;
  background: transparent; color: var(--primary-text-color, #212121); font: inherit; font-size: 12px; cursor: pointer;
}
.energy-stats-tab.active { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); border-color: var(--primary-color, #03a9f4); }
.energy-stats-rows { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 7px 14px; margin: 0; font-size: 13px; }
.energy-stats-rows dt { color: var(--secondary-text-color, #727272); }
.energy-stats-rows dd { margin: 0; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
.energy-stats-loading { color: var(--secondary-text-color, #727272); font-size: 12px; padding: 5px 0 2px; }

@media (max-width: 600px) {
  .stage { min-height: 0; padding-inline: 6px; }
  .popup { padding: 8px; }
  .popup-panel { width: calc(100vw - 16px); max-height: calc(100vh - 16px); border-radius: 12px; padding: 14px; }
}

@media (prefers-reduced-motion: reduce) {
  .halo { transition: none; }
}
`;
