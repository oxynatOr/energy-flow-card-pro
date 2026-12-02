import { DIMENSION_UNITS, parseDimension, type Dimension } from '../helpers/cardSize';
import { CardConfig, ColorConfig, DeviceGroupConfig, PricingConfig, ResolvedConfig, normalizeConfig } from '../config/CardConfig';
import { hassLanguage, t } from '../helpers/i18n';
import { DEVICE_CATEGORIES, deviceCategory, deviceTree, emittableConfig, fieldUnit, formatSumPower, powerWatts, hasSingleFeed, modeStates, removeFromGroups, replaceNameReferences, setFeed, type DeviceCategory } from '../helpers/editorConfig';
import type { ConnectionConfig } from '../models/Connection';
import { NodeConfig, advancedFieldsFor, fieldLabelKey, generateId } from '../models/Node';
import { html, setText } from '../renderer/dom';
import { importEnergyPrefs, type EnergyPrefs } from '../helpers/energyPrefsHelper';
import type { Hass } from '../types/hass';
import { NODE_TYPES, NodeType, normalizeType, roleOf } from '../types/NodeType';

const SELECTABLE_TYPES = NODE_TYPES.filter((type) => type !== 'home');
const POWER_FIELDS = new Set(['power_entity', 'charge_power_entity', 'discharge_power_entity', 'production_entity', 'phase_l1_power_entity', 'phase_l2_power_entity', 'phase_l3_power_entity']);
const ICON_PRESETS: Array<{ value: string; key: string }> = [
  { value: '', key: 'icon_auto' },
  { value: 'mdi:solar-power', key: 'icon_solar' },
  { value: 'mdi:battery', key: 'icon_battery' },
  { value: 'mdi:heat-pump', key: 'icon_heat_pump' },
  { value: 'mdi:air-conditioner', key: 'icon_airco' },
  { value: 'mdi:ev-station', key: 'icon_ev' },
  { value: 'mdi:washing-machine', key: 'icon_washing_machine' },
  { value: 'mdi:dishwasher', key: 'icon_dishwasher' },
  { value: 'mdi:desktop-tower', key: 'icon_pc' },
  { value: 'mdi:server', key: 'icon_server' },
  { value: 'mdi:lightbulb', key: 'icon_light' },
  { value: 'mdi:pump', key: 'icon_pump' },
  { value: 'mdi:power-socket-eu', key: 'icon_socket' },
  { value: 'mdi:generator-portable', key: 'icon_backup' },
  { value: 'mdi:home-battery', key: 'icon_home_battery' },
  { value: 'mdi:water-boiler', key: 'icon_boiler' },
  { value: 'mdi:radiator', key: 'icon_radiator' },
  { value: 'mdi:fan', key: 'icon_fan' },
];
const CUSTOM_ICON = '__custom__';

const CATEGORY_ICONS: Record<DeviceCategory, string> = {
  grid: 'mdi:transmission-tower', battery: 'mdi:home-battery', sources: 'mdi:solar-power', consumers: 'mdi:power-plug', gas: 'mdi:fire',
};
/** Icon of a device line when no icon is configured; other types use their category's icon. */
const TYPE_ICONS: Record<string, string> = {
  grid: 'mdi:transmission-tower', battery: 'mdi:home-battery', solar: 'mdi:solar-power', gas: 'mdi:fire', backup: 'mdi:generator-portable', consumer: 'mdi:flash-outline',
};


const editorStyles = `
:host { display: block; color: var(--primary-text-color); }
.wizard { display: flex; flex-direction: column; gap: 16px; }
.tabs { display: flex; flex-wrap: wrap; gap: 2px; border-bottom: 1px solid var(--divider-color, #e0e0e0); }
.tab {
  flex: 1 0 auto; padding: 10px 8px; border: 0; background: none; cursor: pointer; font: inherit; font-size: 14px; color: var(--secondary-text-color);
  border-bottom: 3px solid transparent; margin-bottom: -1px;
}
.tab[aria-selected="true"] { color: var(--primary-text-color); border-bottom-color: var(--primary-color, #03a9f4); font-weight: 600; }
.toolbar { display: flex; gap: 8px; align-items: center; }
.toolbar input[type="text"] { flex: 1; border-radius: 999px; padding-left: 14px; }
.toolbar button { flex: 0 0 auto; }
.hint[hidden] { display: none; }
.info-btn { flex: 0 0 auto; width: 28px; height: 28px; padding: 0; border-radius: 50%; cursor: pointer; font: italic 600 14px serif; border: 1px solid var(--divider-color, #ccc); background: transparent; color: var(--secondary-text-color, #727272); }
.info-btn[aria-expanded="true"] { background: var(--primary-color, #03a9f4); border-color: transparent; color: var(--text-primary-color, #fff); }
.category.single > summary { display: none; }
.category.single .item:first-child { border-top: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { font: inherit; font-size: 13px; padding: 5px 12px; border-radius: 999px; cursor: pointer; border: 1px solid var(--divider-color, #ccc); background: transparent; color: var(--primary-text-color); }
.chip.selected { background: var(--primary-color, #03a9f4); border-color: transparent; color: var(--text-primary-color, #fff); }
.chip-select { font: inherit; font-size: 13px; padding: 5px 10px; border-radius: 999px; border: 1px solid var(--divider-color, #ccc); background: transparent; color: var(--primary-text-color); max-width: 100%; }
details.category { border: 1px solid var(--divider-color, #e0e0e0); border-radius: var(--ha-card-border-radius, 12px); overflow: hidden; }
details.category > summary { display: flex; align-items: center; gap: 10px; padding: 8px 12px; font-size: 14px; list-style: none; cursor: pointer; background: color-mix(in srgb, var(--secondary-text-color, #727272) 8%, transparent); }
details.category > summary::-webkit-details-marker { display: none; }
.cat-name { font-weight: 600; flex: 1; }
.cat-count, .cat-sum { color: var(--secondary-text-color); font-variant-numeric: tabular-nums; font-size: 13px; }
details.category > summary::after, .item > summary::after { content: ''; width: 7px; height: 7px; flex: 0 0 auto; border-right: 2px solid var(--secondary-text-color, #727272); border-bottom: 2px solid var(--secondary-text-color, #727272); transform: rotate(-45deg); transition: transform 0.15s; }
details.category[open] > summary::after, .item[open] > summary::after { transform: rotate(45deg); }
@media (prefers-reduced-motion: reduce) { details.category > summary::after, .item > summary::after { transition: none; } }
.rows { display: flex; flex-direction: column; }
details.category[open] > summary, .item[open] > summary { margin-bottom: 0; }
.av { width: 30px; height: 30px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; --mdc-icon-size: 18px; background: color-mix(in srgb, var(--secondary-text-color, #727272) 14%, transparent); color: var(--secondary-text-color, #727272); }
.av.cat-sources { color: var(--warning-color, #ff9800); }
.av.cat-sources { background: color-mix(in srgb, var(--warning-color, #ff9800) 16%, transparent); }
.av.cat-consumers { color: var(--primary-color, #03a9f4); background: color-mix(in srgb, var(--primary-color, #03a9f4) 14%, transparent); }
.av.cat-battery { color: var(--success-color, #43a047); background: color-mix(in srgb, var(--success-color, #43a047) 14%, transparent); }
.av.cat-gas { color: var(--error-color, #db4437); background: color-mix(in srgb, var(--error-color, #db4437) 12%, transparent); }
.item { border-top: 1px solid var(--divider-color, #e0e0e0); }
.item > summary { display: flex; align-items: center; gap: 10px; padding: 8px 12px; font-size: 14px; color: var(--primary-text-color); list-style: none; cursor: pointer; }
.item > summary::-webkit-details-marker { display: none; }
.item[open] > summary { border-bottom: 1px solid var(--divider-color, #e0e0e0); }
.item .body { display: flex; flex-direction: column; gap: 10px; padding: 12px; }
.item .name { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.item .title { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 500; }
.item .sub { font-size: 11px; color: var(--secondary-text-color); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.item .value { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.item .reading { font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
.item .bar { width: 44px; height: 3px; border-radius: 2px; background: color-mix(in srgb, var(--secondary-text-color, #727272) 18%, transparent); overflow: hidden; }
.item .fill { display: block; height: 100%; width: 0; border-radius: 2px; background: var(--primary-color, #03a9f4); }
.add-row { display: flex; justify-content: flex-end; }
.tags-wrap { padding: 12px; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; }
.tag { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; box-sizing: border-box; padding: 3px 4px 3px 4px; border: 1px solid var(--divider-color, #ccc); border-radius: 999px; font-size: 13px; color: var(--primary-text-color); background: transparent; }
.tag .av { width: 22px; height: 22px; --mdc-icon-size: 14px; }
.tag-name { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.tag-x { border: 0; background: none; padding: 0 4px 0 0; cursor: pointer; color: var(--secondary-text-color, #727272); --mdc-icon-size: 16px; display: inline-flex; align-items: center; }
.tag-x:hover { color: var(--error-color, #db4437); }
select.tag.add { width: auto; border-style: dashed; padding: 5px 10px; color: var(--secondary-text-color, #727272); cursor: pointer; font: inherit; font-size: 13px; }
.seg { display: inline-flex; border: 1px solid var(--divider-color, #ccc); border-radius: 999px; overflow: hidden; flex: 0 0 auto; }
.seg button { font: inherit; font-size: 13px; padding: 8px 14px; border: 0; background: transparent; color: var(--primary-text-color); cursor: pointer; }
.seg button.on { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
details.conn { margin-bottom: 0; }
.srow { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid var(--divider-color, #e0e0e0); font-size: 14px; cursor: pointer; }
.panel-body > .srow:first-child, .tags-wrap > .srow:first-child { border-top: 0; }
.srow-text { flex: 1; display: flex; flex-direction: column; }
.srow-text small { color: var(--secondary-text-color); font-size: 12px; }
input.sw { appearance: none; -webkit-appearance: none; flex: 0 0 auto; width: 34px; height: 20px; margin: 0; border-radius: 10px; cursor: pointer; position: relative; background: color-mix(in srgb, var(--secondary-text-color, #727272) 40%, transparent); transition: background 0.15s; }
input.sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform 0.15s; }
input.sw:checked { background: var(--primary-color, #03a9f4); }
input.sw:checked::after { transform: translateX(14px); }
@media (prefers-reduced-motion: reduce) { input.sw, input.sw::after { transition: none; } }
select.compact { width: auto; }
.tiles { display: flex; flex-wrap: wrap; gap: 8px; }
.tile { flex: 1 1 150px; min-width: 0; border: 1px solid var(--divider-color, #e0e0e0); border-radius: var(--ha-card-border-radius, 12px); padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; box-sizing: border-box; }
.tile .sm { font-size: 12px; color: var(--secondary-text-color); }
.big-row { display: flex; align-items: baseline; gap: 6px; }
.big-row input.big { font-size: 20px; font-weight: 500; padding: 4px 6px; width: 100%; min-width: 0; }
.big-row .sm { white-space: nowrap; }
.tile-switch { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--secondary-text-color); cursor: pointer; margin-top: 2px; }
.layout-tiles { display: flex; flex-wrap: wrap; gap: 8px; }
.opt { flex: 1 1 28%; font: inherit; font-size: 13px; padding: 10px 4px; border: 1px solid var(--divider-color, #ccc); border-radius: var(--ha-card-border-radius, 12px); background: transparent; color: var(--primary-text-color); cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; --mdc-icon-size: 24px; }
.opt.on { border-color: var(--primary-color, #03a9f4); background: color-mix(in srgb, var(--primary-color, #03a9f4) 12%, transparent); }
details.panel > summary.has-extra::after { margin-left: 0; }
details.panel > summary::after { flex: 0 0 auto; }
details.panel > summary .head-extra { margin-left: auto; }
.head-status { font-size: 13px; font-weight: 400; color: var(--secondary-text-color); }
.item .reading.problem { color: var(--error-color, #db4437); font-weight: 600; }
.item[hidden] { display: none; }
.hint { margin: 0; font-size: 14px; color: var(--secondary-text-color); line-height: 1.4; }
.error { padding: 10px 12px; border-radius: 8px; font-size: 14px; background: color-mix(in srgb, var(--error-color, #db4437) 12%, transparent); }
.device { border: 1px solid var(--divider-color, #e0e0e0); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.row { display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; }
label.field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--secondary-text-color); flex: 1; min-width: 130px; }
input[type="text"], input[type="number"], select {
  font: inherit; font-size: 14px; padding: 9px 10px; border-radius: 8px; box-sizing: border-box; width: 100%;
  border: 1px solid var(--divider-color, #ccc); background: var(--card-background-color, #fff); color: var(--primary-text-color);
}
.color-grid { display: flex; flex-direction: column; gap: 8px; }
.color-field { display: grid; grid-template-columns: minmax(110px, 145px) 1fr; align-items: center; gap: 10px; padding: 9px 10px; border: 1px solid var(--divider-color, #ddd); border-radius: 8px; font-size: 12px; }
.color-palette { display: flex; align-items: center; justify-content: flex-start; gap: 5px; flex-wrap: wrap; min-width: 0; }
.color-dot { width: 20px; height: 20px; padding: 0; border-radius: 50%; cursor: pointer; border: 2px solid transparent; box-sizing: border-box; flex: 0 0 auto; box-shadow: 0 0 0 1px color-mix(in srgb, var(--primary-text-color) 22%, transparent); }
.color-dot:hover { transform: scale(1.08); }
.color-dot.selected { border-color: var(--primary-text-color); box-shadow: 0 0 0 2px var(--card-background-color, #fff), 0 0 0 3px var(--primary-text-color); }
.color-dot.default { position: relative; background: var(--default-color); }
.color-dot.default::after { content: ''; position: absolute; inset: 5px; border-radius: 50%; background: color-mix(in srgb, var(--card-background-color, #fff) 88%, transparent); }
.color-dot.legacy { outline: 1px dashed var(--secondary-text-color); outline-offset: 2px; }
.color-actions { display: flex; justify-content: flex-end; margin-top: 8px; }
@media (max-width: 520px) { .color-field { grid-template-columns: 1fr; } }
ha-entity-picker { width: 100%; }
input:focus-visible, select:focus-visible, button:focus-visible, summary:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
button.btn {
  font: inherit; font-size: 14px; padding: 9px 14px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--divider-color, #ccc); background: transparent; color: var(--primary-text-color);
}
button.btn.primary { background: var(--primary-color, #03a9f4); border-color: transparent; color: var(--text-primary-color, #fff); }
button.btn.danger { color: var(--error-color, #db4437); }
details > summary { cursor: pointer; font-size: 13px; color: var(--secondary-text-color); padding: 2px 0; }
details[open] > summary { margin-bottom: 8px; }
details.panel { border: 1px solid var(--divider-color, #e0e0e0); border-radius: var(--ha-card-border-radius, 12px); background: var(--card-background-color, transparent); }
details.panel > summary { display: flex; align-items: center; gap: 12px; padding: 12px 16px; margin: 0; font-size: 14px; font-weight: 500; color: var(--primary-text-color); list-style: none; }
details.panel > summary::-webkit-details-marker { display: none; }
details.panel > summary::after { content: ''; margin-left: auto; width: 8px; height: 8px; border-right: 2px solid var(--secondary-text-color, #727272); border-bottom: 2px solid var(--secondary-text-color, #727272); transform: rotate(45deg); transition: transform 0.15s; }
details.panel[open] > summary::after { transform: rotate(-135deg); }
details.panel > summary ha-icon { --mdc-icon-size: 22px; color: var(--secondary-text-color); flex: 0 0 auto; }
details.panel > .panel-body { padding: 4px 16px 16px; }
details.panel .panel-title { flex: 0 1 auto; }
@media (prefers-reduced-motion: reduce) { details.panel > summary::after { transition: none; } }
.stack { display: flex; flex-direction: column; gap: 8px; }
.check { display: flex; align-items: center; gap: 10px; font-size: 14px; padding: 6px 0; }
.check input { width: 18px; height: 18px; }
h3 { margin: 0; font-size: 14px; font-weight: 600; }
.nav { display: flex; justify-content: space-between; gap: 8px; }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.list li { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 14px; }
`;

const TABS = ['devices', 'connections', 'pricing', 'display', 'general'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = {
  devices: 'ed_step_devices', connections: 'ed_step_connections', pricing: 'ed_step_pricing', display: 'ed_tab_display', general: 'ed_tab_general',
};

/** JSON met gesorteerde sleutels: twee configuraties met dezelfde inhoud zijn dan altijd gelijk, ook bij een andere sleutelvolgorde. */
function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}

/**
 * Visual editor with tabs for devices, connections, prices, display and general settings.
 * It writes ordinary card YAML (including generated ids and connections); writing YAML by hand works just as well.
 */
export class EnergyFlowCardEditor extends HTMLElement {
  private config: CardConfig = { type: 'custom:energy-flow-card-pro', nodes: [] };
  private tab: Tab = 'devices';
  private search = '';
  /** Collapsed device categories; they are open by default. */
  private closedCategories = new Set<DeviceCategory>();
  /** Category chip selected in the devices tab; undefined = all categories. */
  private categoryFilter: DeviceCategory | undefined;
  private showHomeHint = false;
  private _hass?: Hass;
  private lastEmitted = '';
  /** Welke uitklapsecties ("Geavanceerd") openstaan; overleeft het opnieuw tekenen van de editor. */
  private openSections = new Set<string>(['view', 'home']);
  /** Sources picked with "+ source" that do not have a target yet; they only exist in the editor. */
  private pendingSources = new Set<string>();
  /** Uitkomst van de laatste import uit het energiedashboard (getoond onder de knop). */
  private importMessage?: string;
  /** Groups edited in the editor; incomplete ones are not sent to Home Assistant yet. */
  private draftGroups = new Set<DeviceGroupConfig>();

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config: CardConfig): void {
    const incoming = stable(config);
    // Echo van onze eigen wijziging: niet opnieuw tekenen (focus en open keuzelijsten blijven behouden).
    if (incoming === this.lastEmitted || incoming === stable(this.config)) return;
    this.config = structuredClone(config);
    this.draftGroups.clear();
    this.pendingSources.clear();
    if (!Array.isArray(this.config.nodes)) this.config.nodes = [];
    this.ensureIds();
    this.render();
  }

  set hass(hass: Hass) {
    const previousLanguage = this.uiLang;
    this._hass = hass;
    if (this.uiLang !== previousLanguage && this.shadowRoot?.hasChildNodes()) this.render();
    this.applyHassToPickers();
    this.updateReadings();
  }

  private get uiLang(): string | undefined {
    return hassLanguage(this._hass);
  }

  // ----- Config bijwerken ---------------------------------------------------------------------

  private get nodes(): NodeConfig[] {
    if (!Array.isArray(this.config.nodes)) this.config.nodes = [];
    return this.config.nodes;
  }

  private get groups(): DeviceGroupConfig[] {
    if (!Array.isArray(this.config.groups)) this.config.groups = [];
    return this.config.groups;
  }

  private ensureIds(): void {
    const taken = new Set<string>(['home']);
    for (const n of this.nodes) if (typeof n.id === 'string' && n.id.trim()) taken.add(n.id.trim());
    for (const n of this.nodes) {
      if (normalizeType(n.type) === 'home' || (typeof n.id === 'string' && n.id.trim())) continue;
      n.id = generateId(n.name || String(n.type), taken);
      taken.add(n.id);
    }
  }

  private commit(): void {
    this.ensureIds();
    const emitted = emittableConfig(this.config, this.draftGroups);
    this.lastEmitted = stable(emitted);
    // Een kopie, geen verwijzing naar ons eigen (steeds aangepaste) object: Home Assistant herkent een wijziging
    // alleen aan een nieuw object. Anders komen na de eerste wijziging voorbeeld en opslaan niet meer mee.
    this.dispatchEvent(
      new CustomEvent('config-changed', { detail: { config: structuredClone(emitted) }, bubbles: true, composed: true }),
    );
  }

  private resolve(): ResolvedConfig | string {
    try {
      return normalizeConfig(emittableConfig(this.config, this.draftGroups), this.uiLang);
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
  }

  // ----- Opbouw -------------------------------------------------------------------------------

  private render(): void {
    const root = html('div', { class: 'wizard' }, this.renderTabs());
    const views: Record<Tab, () => HTMLElement> = {
      devices: () => this.renderDevices(),
      connections: () => this.renderConnections(),
      pricing: () => this.renderPricing(),
      display: () => this.renderDisplay(),
      general: () => this.renderGeneral(),
    };
    root.append(views[this.tab]());
    this.shadowRoot!.replaceChildren(html('style', {}, editorStyles), root);
    this.applyHassToPickers();
    this.updateReadings();
    this.applySearch();
  }

  /** Geeft alle Home Assistant entity-pickers het actuele hass-object zonder de editor opnieuw te tekenen. */
  private applyHassToPickers(): void {
    if (!this._hass) return;
    this.shadowRoot?.querySelectorAll('ha-entity-picker').forEach((el) => {
      (el as HTMLElement & { hass?: Hass }).hass = this._hass;
    });
  }

  private renderTabs(): HTMLElement {
    const tabs = html('div', { class: 'tabs', role: 'tablist' });
    for (const name of TABS) {
      const tab = html('button', { class: 'tab', role: 'tab', 'aria-selected': String(this.tab === name), type: 'button' }, t(TAB_LABELS[name], this.uiLang));
      tab.addEventListener('click', () => {
        this.tab = name;
        this.render();
      });
      tabs.append(tab);
    }
    return tabs;
  }

  private entityInput(value: string | undefined, powerOnly: boolean, onChange: (v: string) => void): HTMLElement {
    // Gebruik de native Home Assistant entity-picker. Die blijft open tijdens zoeken/selecteren en
    // gedraagt zich hetzelfde als selectors in automatiseringen en andere HA-editors.
    const picker = document.createElement('ha-entity-picker') as HTMLElement & {
      hass?: Hass;
      value?: string;
      includeDomains?: string[];
      allowCustomEntity?: boolean;
    };
    picker.value = value ?? '';
    picker.includeDomains = powerOnly ? ['sensor', 'number', 'input_number'] : ['sensor', 'number', 'input_number'];
    picker.allowCustomEntity = true;
    if (this._hass) picker.hass = this._hass;
    picker.addEventListener('value-changed', (ev: Event) => {
      const detail = (ev as CustomEvent<{ value?: string }>).detail;
      onChange((detail?.value ?? '').trim());
    });
    return picker;
  }

  /** Een uitklapsectie die open blijft als de editor opnieuw getekend wordt (bijvoorbeeld na een typewijziging). */
  private section(key: string, summary: string, ...content: HTMLElement[]): HTMLElement {
    return this.panel(key, summary, undefined, ...content);
  }

  /** Collapsible panel in the style of Home Assistant's own card editors (icon, title, chevron). */
  private panel(key: string, summary: string, icon: string | undefined, ...content: HTMLElement[]): HTMLElement {
    const head = html('summary', {}, ...(icon ? [html('ha-icon', { icon })] : []), html('span', { class: 'panel-title' }, summary));
    const details = html('details', { class: 'panel' }, head, html('div', { class: 'panel-body stack' }, ...content));
    details.open = this.openSections.has(key);
    details.addEventListener('toggle', () => {
      if (details.open) this.openSections.add(key);
      else this.openSections.delete(key);
    });
    return details;
  }

  /** Adds an element (a status text or a switch) to the head of a panel, in front of the chevron. */
  private headExtra(panel: HTMLElement, extra: HTMLElement): HTMLElement {
    extra.classList.add('head-extra');
    const head = panel.querySelector('summary')!;
    head.classList.add('has-extra');
    head.append(extra);
    return panel;
  }

  /** Pill-shaped choice between a few options. */
  private segmented<T extends string>(options: readonly (readonly [T, string])[], current: T, onChange: (value: T) => void, label?: string): HTMLElement {
    const seg = html('div', { class: 'seg', role: 'group', ...(label ? { 'aria-label': label } : {}) });
    for (const [value, text] of options) {
      const on = value === current;
      const button = html('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on) }, text);
      button.addEventListener('click', () => onChange(value));
      seg.append(button);
    }
    return seg;
  }

  private switchInput(checked: boolean, label: string, onChange: (checked: boolean) => void): HTMLInputElement {
    const input = html('input', { type: 'checkbox', class: 'sw', role: 'switch', 'aria-label': label });
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    return input;
  }

  /** A line with a label (and optional explanation) on the left and a switch on the right. */
  private switchRow(label: string, sub: string | undefined, checked: boolean, onChange: (checked: boolean) => void): HTMLElement {
    const text = html('span', { class: 'srow-text' }, label, ...(sub ? [html('small', {}, sub)] : []));
    const row = html('label', { class: 'srow' }, text, this.switchInput(checked, label, onChange));
    return row;
  }

  private field(label: string, control: HTMLElement): HTMLElement {
    return html('label', { class: 'field' }, label, control);
  }

  /** Getalveld dat een positieve waarde schrijft of de sleutel verwijdert als het leeg is. */
  private numberInput(current: unknown, onChange: (value: number | undefined) => void, step = '1', min = '0'): HTMLInputElement {
    const input = html('input', { type: 'number', min, step, inputmode: 'decimal' }) as HTMLInputElement;
    if (typeof current === 'number') input.value = String(current);
    input.addEventListener('change', () => {
      const parsed = Number(input.value.replace(',', '.'));
      onChange(input.value.trim() && Number.isFinite(parsed) && parsed >= Number(min) ? parsed : undefined);
    });
    return input;
  }

  private setNumber(target: Record<string, unknown>, key: string, value: number | undefined): void {
    if (value === undefined || value <= 0) delete target[key];
    else target[key] = value;
    this.commit();
  }

  /** Neemt net, zon, batterij, gas, apparaten en prijzen over uit het HA-energiedashboard. Verwijdert niets. */
  private async importFromEnergyDashboard(): Promise<void> {
    const lang = this.uiLang;
    if (!this._hass?.callWS) {
      this.importMessage = t('ed_import_unavailable', lang);
      this.render();
      return;
    }
    try {
      const prefs = await this._hass.callWS<EnergyPrefs>({ type: 'energy/get_prefs' });
      const result = importEnergyPrefs(prefs ?? {}, this.nodes, this._hass, lang);
      this.config.nodes = result.nodes;
      if (result.pricing && (!this.config.pricing || (this.config.pricing.mode ?? 'none') === 'none')) {
        this.config.pricing = { ...result.pricing, ...(this.config.pricing?.currency ? { currency: this.config.pricing.currency } : {}) };
      }
      this.importMessage = result.added || result.updated
        ? t('ed_import_done', lang).replace('{added}', String(result.added)).replace('{updated}', String(result.updated))
        : t('ed_import_nothing', lang);
      this.commit();
    } catch {
      this.importMessage = t('ed_import_failed', lang);
    }
    this.render();
  }

  private setOrDelete(node: NodeConfig, key: keyof NodeConfig, value: string): void {
    if (value) (node as unknown as Record<string, unknown>)[key] = value;
    else delete node[key];
    this.commit();
  }

  // ----- Devices tab ----------------------------------------------------------------------------

  private renderDevices(): HTMLElement {
    const lang = this.uiLang;
    const search = html('input', { type: 'text', autocomplete: 'off', placeholder: t('ed_search', lang), 'aria-label': t('ed_search', lang) });
    search.value = this.search;
    search.addEventListener('input', () => {
      this.search = search.value;
      this.applySearch();
    });
    const add = html('button', { class: 'btn primary', type: 'button' }, `+ ${t('ed_add_device', lang)}`);
    add.addEventListener('click', () => this.addDevice());
    // The explanation is only shown while there are no devices; afterwards the info button toggles it.
    const hasDevices = this.nodes.some((n) => normalizeType(n.type) !== 'home');
    const hint = html('p', { class: 'hint' }, t('ed_home_auto', lang));
    hint.hidden = hasDevices && !this.showHomeHint;
    const info = html('button', { class: 'info-btn', type: 'button', title: t('ed_home_auto', lang), 'aria-label': t('ed_home_auto', lang), 'aria-expanded': String(!hint.hidden) }, 'i');
    info.addEventListener('click', () => {
      this.showHomeHint = !this.showHomeHint;
      hint.hidden = !this.showHomeHint;
      info.setAttribute('aria-expanded', String(this.showHomeHint));
    });
    const wrap = html('div', { class: 'stack' }, html('div', { class: 'toolbar' }, search, ...(hasDevices ? [info] : [])), hint);

    const resolved = this.resolve();
    const graph = typeof resolved === 'string' ? undefined : resolved;
    if (typeof resolved === 'string') wrap.append(html('div', { class: 'error' }, resolved));
    const devices = this.nodes.filter((n) => normalizeType(n.type) !== 'home');
    const present = DEVICE_CATEGORIES.filter((category) => devices.some((n) => deviceCategory(n.type) === category));
    // A filter for a category that no longer has devices falls back to "all".
    if (this.categoryFilter && !present.includes(this.categoryFilter)) this.categoryFilter = undefined;
    const active = this.categoryFilter;
    if (present.length > 1) {
      const chips = html('div', { class: 'chips', role: 'group', 'aria-label': t('ed_filter', lang) });
      const chip = (label: string, value: DeviceCategory | undefined) => {
        const button = html('button', { class: `chip${active === value ? ' selected' : ''}`, type: 'button', 'aria-pressed': active === value ? 'true' : 'false' }, label);
        button.addEventListener('click', () => {
          this.categoryFilter = value;
          this.render();
        });
        return button;
      };
      chips.append(chip(`${t('ed_filter_all', lang)} ${devices.length}`, undefined));
      for (const category of present) {
        chips.append(chip(`${t(`ed_cat_${category}`, lang)} ${devices.filter((n) => deviceCategory(n.type) === category).length}`, category));
      }
      wrap.append(chips);
    }
    for (const category of DEVICE_CATEGORIES) {
      if (active && category !== active) continue;
      const members = devices.filter((n) => deviceCategory(n.type) === category);
      if (!members.length) continue;
      const head = html('summary', {},
        html('span', { class: `av cat-${category}` }, html('ha-icon', { icon: CATEGORY_ICONS[category] })),
        html('span', { class: 'cat-name' }, t(`ed_cat_${category}`, lang)),
        html('span', { class: 'cat-count' }, String(members.length)),
        html('span', { class: 'cat-sum' }),
      );
      const box = html('details', { class: `category${active ? ' single' : ''}`, 'data-category': category }, head);
      box.open = !!active || !this.closedCategories.has(category);
      box.addEventListener('toggle', () => {
        if (this.search) return; // opened by the search, not by the user
        if (box.open) this.closedCategories.delete(category);
        else this.closedCategories.add(category);
      });
      const list = html('div', { class: 'rows' });
      for (const { node, depth } of deviceTree(members, graph)) list.append(this.renderDevice(node, depth, category));
      box.append(list);
      wrap.append(box);
    }
    wrap.append(html('div', { class: 'add-row' }, add));
    return wrap;
  }

  /** Icon of a device: its own `icon` if it is an mdi-style name, otherwise a default for its type or category. */
  private iconOf(node: NodeConfig): string {
    if (node.icon && /^[a-z0-9_-]+:[a-z0-9_-]+$/i.test(node.icon)) return node.icon;
    return TYPE_ICONS[normalizeType(node.type) ?? 'consumer'] ?? CATEGORY_ICONS[deviceCategory(node.type)];
  }

  /** A small round icon, tinted by the device's category. */
  private avatar(node: NodeConfig): HTMLElement {
    return html('span', { class: `av cat-${deviceCategory(node.type)}` }, html('ha-icon', { icon: this.iconOf(node) }));
  }

  /** One line per device; the form is only built when the line is opened. */
  private renderDevice(node: NodeConfig, depth: number, category: DeviceCategory): HTMLElement {
    const key = `device:${node.id ?? ''}`;
    const title = html('span', { class: 'title' }, node.name || node.id || '');
    const sub = html('span', { class: 'sub' }, node.power_entity ?? '');
    const reading = html('span', { class: 'reading', 'data-state-of': node.power_entity ?? '' });
    const icon = this.iconOf(node);
    const summary = html('summary', {},
      html('span', { class: `av cat-${category}` }, html('ha-icon', { icon })),
      html('span', { class: 'name' }, title, sub),
      html('span', { class: 'value' }, reading, html('span', { class: 'bar' }, html('span', { class: 'fill' }))),
    );
    const item = html('details', { class: 'item', 'data-id': node.id ?? '', 'data-depth': String(depth), style: depth ? `margin-left:${depth * 18}px` : undefined }, summary);
    const build = () => {
      if (item.querySelector('.body')) return;
      item.append(this.renderDeviceForm(node, title, reading));
      this.applyHassToPickers();
    };
    item.open = this.openSections.has(key);
    if (item.open) build();
    item.addEventListener('toggle', () => {
      if (item.open) {
        this.openSections.add(key);
        build();
      } else this.openSections.delete(key);
    });
    return item;
  }

  private renderDeviceForm(node: NodeConfig, title: HTMLElement, reading: HTMLElement): HTMLElement {
    const lang = this.uiLang;
    const type = normalizeType(node.type) ?? 'consumer';

    const name = html('input', { type: 'text', autocomplete: 'off' });
    name.value = node.name ?? '';
    let previousName = node.name;
    name.addEventListener('input', () => {
      node.name = name.value;
    });
    // Config pas doorgeven als het veld klaar is. Zo kan Home Assistant de editor niet na de eerste letter vervangen.
    name.addEventListener('change', () => {
      node.name = name.value.trim();
      title.textContent = node.name || node.id || '';
      replaceNameReferences(this.config, node, previousName);
      if (node.name) previousName = node.name;
      this.commit();
      if (type === 'backup') this.render();
    });

    const select = html('select');
    for (const option of SELECTABLE_TYPES) {
      const el = html('option', { value: option }, t(`type_${option}`, lang));
      if (option === type) el.selected = true;
      select.append(el);
    }
    select.addEventListener('change', () => this.changeType(node, select.value as NodeType));

    const remove = html('button', { class: 'btn danger', type: 'button', 'aria-label': t('ed_remove', lang) }, t('ed_remove', lang));
    remove.addEventListener('click', () => this.removeDevice(node));

    const power = this.entityInput(node.power_entity, true, (v) => {
      this.setOrDelete(node, 'power_entity', v);
      reading.setAttribute('data-state-of', v);
      this.updateReadings();
    });

    const values = html('div', { class: 'stack' });
    for (const key of advancedFieldsFor(type)) {
      const input = this.entityInput(node[key] as string | undefined, POWER_FIELDS.has(key), (v) => {
        this.setOrDelete(node, key, v);
        if (key === 'mode_entity') this.render();
      });
      if (key === 'mode_entity') (input as HTMLElement & { includeDomains?: string[] }).includeDomains = ['sensor', 'select', 'input_select'];
      const unit = fieldUnit(key);
      if (key === 'charge_power_entity') values.append(html('p', { class: 'hint' }, t('ed_battery_power_hint', lang)));
      // "Production" is a second power sensor, not an energy counter; say so in the editor.
      const label = key === 'production_entity' ? t('ed_production', lang) : t(fieldLabelKey(key, type), lang);
      values.append(this.field(`${label}${unit ? ` (${unit})` : ''}`, input));
      if (key === 'production_entity') values.append(html('p', { class: 'hint' }, t('ed_production_hint', lang)));
      if (key === 'mode_entity' && node.mode_entity) values.append(this.modeIconFields(node));
      if (type === 'grid' && key === 'phase_l1_power_entity') values.append(html('p', { class: 'hint phase-hint' }, t('phase_l1_auto_hint', lang)));
    }

    const options = html('div', { class: 'stack' });
    const display = html('div', { class: 'stack' }, this.iconPicker(node.icon, (value) => {
      if (value) node.icon = value;
      else delete node.icon;
      this.commit();
      this.render();
    }));
    const record = node as unknown as Record<string, unknown>;
    if (type === 'battery') {
      options.append(html('div', { class: 'row' },
        this.field(t('ed_capacity_kwh', lang), this.numberInput(node.capacity_kwh, (v) => this.setNumber(record, 'capacity_kwh', v), '0.1')),
        this.field(t('ed_min_soc', lang), this.numberInput(node.min_soc, (v) => this.setNumber(record, 'min_soc', v))),
        this.field(t('ed_max_soc', lang), this.numberInput(node.max_soc, (v) => this.setNumber(record, 'max_soc', v))),
      ));
    }
    if (type !== 'gas') {
      options.append(this.field(t('ed_warning_power', lang), this.numberInput(node.warning_power, (v) => this.setNumber(record, 'warning_power', v), '50')));
    }
    if (type === 'gas') options.append(html('p', { class: 'hint' }, t('ed_gas_hint', lang)));
    const invert = html('input', { type: 'checkbox' });
    invert.checked = node.invert === true;
    invert.addEventListener('change', () => {
      if (invert.checked) node.invert = true;
      else delete node.invert;
      this.commit();
    });
    options.append(html('label', { class: 'check' }, invert, t('ed_invert', lang)));

    // Verbruikers kunnen direct aan Home, achter een backup of achter een andere verbruiker hangen.
    // Kandidaten die een lus zouden maken worden niet aangeboden.
    const parentCandidates = this.nodes.filter((candidate) => {
      if (candidate === node) return false;
      const candidateType = normalizeType(candidate.type);
      if (candidateType !== 'backup' && roleOf(candidateType ?? 'consumer') !== 'consumer') return false;
      return !this.wouldCreateParentLoop(node, candidate);
    });
    let parent: HTMLElement | undefined;
    if (hasSingleFeed(type)) {
      const parentSelect = html('select');
      parentSelect.append(html('option', { value: 'home' }, t('home', lang)));
      for (const candidate of parentCandidates) {
        parentSelect.append(html('option', { value: candidate.id ?? '' }, candidate.name || candidate.id || ''));
      }
      const current = parentCandidates.find((candidate) =>
        !!node.connected_to && (candidate.id === node.connected_to || candidate.name?.toLowerCase() === node.connected_to.toLowerCase()),
      );
      parentSelect.value = current?.id ?? 'home';
      parentSelect.addEventListener('change', () => this.setParent(node, parentSelect.value));
      parent = this.field(t('ed_connected_to', lang), parentSelect);
    }

    return html(
      'div',
      { class: 'body' },
      html('div', { class: 'row' }, this.field(t('ed_name', lang), name), this.field(t('ed_type', lang), select)),
      this.field(t('ed_power_entity', lang), power),
      ...(parent ? [parent] : []),
      ...(values.children.length ? [this.panel(`values:${node.id ?? ''}`, t('ed_values', lang), 'mdi:flash-outline', values)] : []),
      this.panel(`display:${node.id ?? ''}`, t('ed_section_display', lang), 'mdi:palette-outline', display),
      this.panel(`options:${node.id ?? ''}`, t('ed_options', lang), 'mdi:tune', options),
      this.panel(`popup:${node.id ?? ''}`, t('ed_extra_entities', lang), 'mdi:dock-window', this.extraEntityFields(node)),
      html('div', { class: 'row' }, remove),
    );
  }

  /** One icon field per state of the battery's mode entity. */
  private modeIconFields(node: NodeConfig): HTMLElement {
    const lang = this.uiLang;
    const states = modeStates(node.mode_entity ? this._hass?.states[node.mode_entity] : undefined, node.mode_icons);
    const box = html('div', { class: 'stack' }, html('p', { class: 'hint' }, t('ed_mode_icons_hint', lang)));
    for (const state of states) {
      const input = html('input', { type: 'text', placeholder: 'mdi:cog-outline', autocomplete: 'off', spellcheck: 'false' });
      input.value = node.mode_icons?.[state] ?? '';
      input.addEventListener('change', () => {
        const icons = { ...(node.mode_icons ?? {}) };
        if (input.value.trim()) icons[state] = input.value.trim();
        else delete icons[state];
        if (Object.keys(icons).length) node.mode_icons = icons;
        else delete node.mode_icons;
        this.commit();
      });
      box.append(this.field(state, input));
    }
    return this.panel(`modeIcons:${node.id ?? ''}`, t('ed_mode_icons', lang), 'mdi:cog-outline', box);
  }

  /** Additional entities listed in the device popup; the empty picker at the end adds one. */
  private extraEntityFields(node: NodeConfig): HTMLElement {
    const lang = this.uiLang;
    const entries = node.entities ?? [];
    const store = (next: NonNullable<NodeConfig['entities']>) => {
      if (next.length) node.entities = next;
      else delete node.entities;
      this.commit();
      this.render();
    };
    const anyEntity = (value: string | undefined, onChange: (v: string) => void) => {
      const picker = this.entityInput(value, false, onChange);
      (picker as HTMLElement & { includeDomains?: string[] }).includeDomains = undefined;
      return picker;
    };
    const box = html('div', { class: 'stack' });
    entries.forEach((entry, index) => {
      const name = html('input', { type: 'text', autocomplete: 'off' });
      name.value = entry.name ?? '';
      name.addEventListener('change', () => {
        if (name.value.trim()) entry.name = name.value.trim();
        else delete entry.name;
        this.commit();
      });
      const remove = html('button', { class: 'btn danger', type: 'button' }, t('ed_remove', lang));
      remove.addEventListener('click', () => store(entries.filter((_, i) => i !== index)));
      box.append(
        anyEntity(entry.entity, (v) => {
          if (v === entry.entity) return;
          store(v ? entries.map((e, i) => (i === index ? { ...e, entity: v } : e)) : entries.filter((_, i) => i !== index));
        }),
        html('div', { class: 'row' }, this.field(t('ed_extra_name', lang), name), remove),
      );
    });
    box.append(this.field(t('ed_extra_add', lang), anyEntity(undefined, (v) => {
      if (v) store([...entries, { entity: v }]);
    })));
    return box;
  }

  /** Shows the current value (or a problem) of each device's power sensor in its line. */
  private updateReadings(): void {
    if (!this._hass) return;
    this.shadowRoot?.querySelectorAll<HTMLElement>('[data-state-of]').forEach((el) => {
      const id = el.getAttribute('data-state-of')!;
      const entity = id ? this._hass!.states[id] : undefined;
      const problem = !!id && (!entity || entity.state === 'unavailable' || entity.state === 'unknown');
      const unit = entity?.attributes?.unit_of_measurement;
      setText(el, problem ? '!' : entity ? `${entity.state}${unit ? ` ${unit}` : ''}` : '—');
      el.classList.toggle('problem', problem);
      el.title = problem ? id : '';
    });
    // Subtitle (entity), power bar and sum per category.
    this.shadowRoot?.querySelectorAll<HTMLElement>('.category[data-category]').forEach((box) => {
      const rows = [...box.querySelectorAll<HTMLElement>('.item')].map((item) => {
        const id = item.querySelector<HTMLElement>('[data-state-of]')?.getAttribute('data-state-of') ?? '';
        const sub = item.querySelector<HTMLElement>('.sub');
        if (sub) setText(sub, id);
        return { item, watts: id ? powerWatts(this._hass!.states[id]) : undefined, top: item.getAttribute('data-depth') === '0' };
      });
      const max = Math.max(0, ...rows.map((r) => Math.abs(r.watts ?? 0)));
      for (const { item, watts } of rows) {
        const fill = item.querySelector<HTMLElement>('.fill');
        if (fill) fill.style.width = max > 0 && watts !== undefined ? `${Math.max(2, Math.round((Math.abs(watts) / max) * 100))}%` : '0';
      }
      // Children are already part of their parent's reading, so only top-level rows are added up.
      const known = rows.filter((r) => r.top && r.watts !== undefined);
      const sum = box.querySelector<HTMLElement>('.cat-sum');
      if (sum) setText(sum, known.length ? formatSumPower(known.reduce((total, r) => total + r.watts!, 0), this.uiLang) : '');
    });
  }

  /** Hides devices that do not match the search; no redraw, so the search field keeps its focus. */
  private applySearch(): void {
    const needle = this.search.trim().toLowerCase();
    this.shadowRoot?.querySelectorAll<HTMLDetailsElement>('.category[data-category]').forEach((box) => {
      let hits = 0;
      box.querySelectorAll<HTMLElement>('.item').forEach((item) => {
        const node = this.nodes.find((n) => n.id === item.getAttribute('data-id'));
        const match = !needle || [node?.name, node?.id, node?.power_entity].some((v) => v?.toLowerCase().includes(needle));
        item.hidden = !match;
        if (match) hits++;
      });
      box.hidden = hits === 0;
      box.open = needle || this.categoryFilter ? true : !this.closedCategories.has(box.getAttribute('data-category') as DeviceCategory);
    });
  }

  private iconPicker(current: string | undefined, onChange: (value: string) => void): HTMLElement {
    const lang = this.uiLang;
    const wrap = html('div', { class: 'stack' });
    const select = html('select');
    const presetValues = new Set(ICON_PRESETS.map((p) => p.value));
    for (const preset of ICON_PRESETS) {
      const option = html('option', { value: preset.value }, t(preset.key, lang));
      if ((current ?? '') === preset.value) option.selected = true;
      select.append(option);
    }
    const customOption = html('option', { value: CUSTOM_ICON }, t('icon_custom', lang));
    if (current && !presetValues.has(current)) customOption.selected = true;
    select.append(customOption);
    wrap.append(this.field(t('ed_icon', lang), select));

    if (current && !presetValues.has(current)) {
      const custom = html('input', { type: 'text', placeholder: 'mdi:…', autocomplete: 'off', spellcheck: 'false' });
      custom.value = current;
      custom.addEventListener('change', () => onChange(custom.value.trim()));
      wrap.append(this.field(t('ed_custom_icon', lang), custom));
    }

    select.addEventListener('change', () => {
      if (select.value === CUSTOM_ICON) {
        // Eerst alleen opnieuw tekenen; de gebruiker krijgt daarna het vrije mdi:-veld.
        if (!current || presetValues.has(current)) onChange('mdi:');
        return;
      }
      onChange(select.value);
    });
    return wrap;
  }

  private renderGroups(): HTMLElement {
    const lang = this.uiLang;
    const box = html('div', { class: 'stack' }, html('h3', {}, t('ed_groups', lang)), html('p', { class: 'hint' }, t('ed_groups_hint', lang)));
    this.groups.forEach((group, index) => box.append(this.renderGroup(group, index)));
    const add = html('button', { class: 'btn', type: 'button' }, `+ ${t('ed_add_group', lang)}`);
    add.addEventListener('click', () => {
      const name = `${t('ed_group', lang)} ${this.groups.length + 1}`;
      const group: DeviceGroupConfig = { id: generateId(name, new Set(this.groups.map((g) => g.id ?? ''))), name, display: 'grouped', members: [] };
      this.groups.push(group);
      this.draftGroups.add(group);
      this.openSections.add(`group:${group.id}`);
      this.commit();
      this.render();
    });
    box.append(add);
    return box;
  }

  private renderGroup(group: DeviceGroupConfig, index: number): HTMLElement {
    const lang = this.uiLang;
    const name = html('input', { type: 'text', autocomplete: 'off' });
    name.value = group.name ?? '';
    name.addEventListener('input', () => { group.name = name.value; });
    name.addEventListener('change', () => { group.name = name.value.trim(); this.commit(); });

    const segment = html('div', { class: 'seg', role: 'group', 'aria-label': t('ed_group_display', lang) });
    for (const [value, label] of [['grouped', t('ed_seg_sum', lang)], ['individual', t('ed_seg_single', lang)]] as const) {
      const on = (group.display === 'individual' ? 'individual' : 'grouped') === value;
      const button = html('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on) }, label);
      button.addEventListener('click', () => { group.display = value; this.commit(); this.render(); });
      segment.append(button);
    }

    const remove = html('button', { class: 'btn danger', type: 'button' }, t('ed_remove', lang));
    remove.addEventListener('click', () => { this.groups.splice(index, 1); if (!this.groups.length) delete this.config.groups; this.commit(); this.render(); });

    // Members are chips; "+ device" adds one from a list of devices that are not in the group yet.
    const candidates = this.nodes.filter((n) => normalizeType(n.type) !== 'home' && normalizeType(n.type) !== 'backup');
    const entries = (group.members ?? []).map(String);
    const matches = (node: NodeConfig, entry: string) => entry === node.id || (!!node.name && entry === node.name);
    const setMembers = (next: string[]) => {
      group.members = next;
      this.draftGroups.add(group);
      this.commit();
      this.render();
    };
    const tags = html('div', { class: 'tags' });
    for (const entry of entries) {
      const node = candidates.find((n) => matches(n, entry));
      const rm = html('button', { class: 'tag-x', type: 'button', 'aria-label': `${t('ed_remove', lang)}: ${node?.name || entry}` }, html('ha-icon', { icon: 'mdi:close' }));
      rm.addEventListener('click', () => setMembers(entries.filter((e) => e !== entry)));
      tags.append(html('span', { class: 'tag' }, ...(node ? [this.avatar(node)] : []), html('span', { class: 'tag-name' }, node?.name || node?.id || entry), rm));
    }
    const free = candidates.filter((n) => !entries.some((e) => matches(n, e)));
    if (free.length) {
      const more = html('select', { class: 'tag add', 'aria-label': t('ed_add_member', lang) });
      more.append(html('option', { value: '' }, t('ed_add_member', lang)));
      for (const n of free) more.append(html('option', { value: n.id ?? '' }, n.name || n.id || ''));
      more.addEventListener('change', () => { if (more.value) setMembers([...entries, more.value]); });
      tags.append(more);
    }

    const icon = this.iconPicker(group.icon, (value) => { group.icon = value || undefined; this.commit(); this.render(); });
    const key = `group:${group.id ?? index}`;
    const headIcon = group.icon && /^[a-z0-9_-]+:[a-z0-9_-]+$/i.test(group.icon) ? group.icon : 'mdi:group';
    const card = html('details', { class: 'category conn', 'data-group': group.id ?? String(index) },
      html('summary', {},
        html('span', { class: 'av cat-sources' }, html('ha-icon', { icon: headIcon })),
        html('span', { class: 'cat-name' }, group.name || group.id || ''),
        html('span', { class: 'cat-count' }, String(entries.length)),
      ),
      html('div', { class: 'tags-wrap stack' },
        html('div', { class: 'row' }, this.field(t('ed_group_name', lang), name), segment),
        html('div', { class: 'hint' }, `${t('ed_group_members', lang)} (${entries.length})`),
        tags,
        icon,
        html('div', { class: 'add-row' }, remove),
      ),
    );
    card.open = this.openSections.has(key);
    card.addEventListener('toggle', () => {
      if (card.open) this.openSections.add(key);
      else this.openSections.delete(key);
    });
    return card;
  }

  private addDevice(): void {
    const lang = this.uiLang;
    const taken = new Set<string>(['home', ...this.nodes.map((n) => n.id ?? '')]);
    const name = t('type_consumer', lang);
    const node: NodeConfig = { id: generateId(name, taken), name, type: 'consumer' };
    this.nodes.push(node);
    // Bestaat er al een handmatige lijst met verbindingen, dan sluit een nieuw apparaat automatisch aan op Home.
    if (this.config.connections) this.config.connections.push(this.homeConnection(node.id!, 'consumer'));
    this.search = '';
    if (this.categoryFilter && this.categoryFilter !== 'consumers') this.categoryFilter = undefined;
    this.closedCategories.delete('consumers');
    this.openSections.add(`device:${node.id}`);
    this.commit();
    this.render();
    this.focusDevice(node, 'input[type="text"]');
  }

  /** Scrolls to a device and puts the cursor on one of its controls. */
  private focusDevice(node: NodeConfig, selector: string): void {
    const item = [...(this.shadowRoot?.querySelectorAll('.item') ?? [])].find((el) => el.getAttribute('data-id') === node.id);
    const control = item?.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
    if (!control) return;
    control.focus();
    if (control instanceof HTMLInputElement) control.select();
    item!.scrollIntoView({ block: 'nearest' });
  }

  /** Zou `node` onder `candidate` hangen een lus maken? */
  private wouldCreateParentLoop(node: NodeConfig, candidate: NodeConfig): boolean {
    const nodeId = node.id ?? '';
    const nodeName = node.name?.toLowerCase();
    const byRef = (ref: string): NodeConfig | undefined => {
      const lower = ref.toLowerCase();
      return this.nodes.find((n) => n.id === ref) ?? this.nodes.find((n) => n.name?.toLowerCase() === lower);
    };
    const seen = new Set<NodeConfig>();
    let current: NodeConfig | undefined = candidate;
    while (current && !seen.has(current)) {
      if (current === node || (!!nodeId && current.id === nodeId) || (!!nodeName && current.name?.toLowerCase() === nodeName)) return true;
      seen.add(current);
      current = current.connected_to ? byRef(current.connected_to) : undefined;
    }
    return false;
  }

  /** Hang een apparaat aan Home, een backup of een andere verbruiker, ook bij handmatige verbindingen. */
  private setParent(node: NodeConfig, parentId: string): void {
    const resolved = this.resolve();
    if (typeof resolved !== 'string') setFeed(this.config, resolved, node, parentId);
    else if (parentId === 'home') delete node.connected_to;
    else node.connected_to = parentId;
    this.commit();
    this.render();
  }

  private removeDevice(node: NodeConfig): void {
    const index = this.nodes.indexOf(node);
    if (index < 0) return;
    // Remove from groups first, otherwise a group refers to a device that no longer exists.
    for (const group of removeFromGroups(this.config, node)) this.draftGroups.add(group);
    const childIds: string[] = [];
    // Apparaten die achter deze node hingen, hangen daarna weer aan Home.
    for (const other of this.nodes) {
      if (other !== node && other.connected_to && (other.connected_to === node.id || other.connected_to === node.name)) {
        delete other.connected_to;
        if (other.id) childIds.push(other.id);
      }
    }
    const resolved = this.resolve();
    if (typeof resolved !== 'string' && this.config.connections) {
      const id = resolved.nodes.find((n) => n.config === node)?.id;
      if (id) {
        const keep: ConnectionConfig[] = [];
        resolved.connections.forEach((c, i) => {
          if (c.from !== id && c.to !== id && this.config.connections![i]) keep.push(this.config.connections![i]!);
        });
        for (const childId of childIds) keep.push({ from: 'home', to: childId });
        this.config.connections = keep;
      }
    }
    this.nodes.splice(index, 1);
    this.commit();
    this.render();
  }

  private changeType(node: NodeConfig, type: NodeType): void {
    const previousRole = roleOf(normalizeType(node.type) ?? 'consumer');
    node.type = type;
    // Alleen gewone verbruikers kunnen een parent kiezen.
    if (roleOf(type) !== 'consumer' || type === 'backup') delete node.connected_to;
    // Als deze node geen verbruiker/backup meer is, mogen bestaande kinderen er niet achter blijven hangen.
    if (roleOf(type) !== 'consumer') {
      const childIds: string[] = [];
      for (const other of this.nodes) {
        if (other !== node && other.connected_to && (other.connected_to === node.id || other.connected_to === node.name)) {
          delete other.connected_to;
          if (other.id) childIds.push(other.id);
        }
      }
      if (this.config.connections && node.id && childIds.length) {
        this.config.connections = this.config.connections.filter((c) => !(c.from === node.id && childIds.includes(c.to)));
        for (const childId of childIds) this.config.connections.push({ from: 'home', to: childId });
      }
    }
    // Verbruikers ontvangen van Home, bronnen sturen naar Home: draai bestaande Home-verbindingen indien nodig om.
    const resolved = this.resolve();
    if (previousRole !== roleOf(type) && typeof resolved !== 'string' && this.config.connections) {
      const me = resolved.nodes.find((n) => n.config === node);
      const home = resolved.nodes.find((n) => n.role === 'home');
      if (me && home) {
        resolved.connections.forEach((c, i) => {
          const raw = this.config.connections![i];
          if (!raw || !((c.from === me.id && c.to === home.id) || (c.from === home.id && c.to === me.id))) return;
          Object.assign(raw, this.homeConnection(me.id, type));
        });
      }
    }
    this.commit();
    this.render();
    // Het opnieuw tekenen haalt de focus weg; zet die terug op het keuzemenu van dit apparaat.
    this.focusDevice(node, 'select');
  }

  /** Verbinding tussen een node en Home in de natuurlijke richting voor dat type. */
  private homeConnection(nodeId: string, type: NodeType): ConnectionConfig {
    return roleOf(type) === 'consumer' ? { from: 'home', to: nodeId } : { from: nodeId, to: 'home' };
  }

  // ----- Connections tab ------------------------------------------------------------------------

  private renderConnections(): HTMLElement {
    const lang = this.uiLang;
    const resolved = this.resolve();
    if (typeof resolved === 'string') return this.errorBox(resolved);
    const devices = resolved.nodes.filter((n) => n.role !== 'home');
    if (devices.length === 0) return html('p', { class: 'hint' }, t('ed_add_first', lang));
    const home = resolved.nodes.find((n) => n.role === 'home')!;
    const nameOf = (id: string) => resolved.nodes.find((n) => n.id === id)?.name ?? (id === home.id ? t('home', lang) : id);
    const linked = (a: string, b: string) => resolved.connections.some((c) => (c.from === a && c.to === b) || (c.from === b && c.to === a));

    // One card per source: "Home" first, then every device that feeds others. Targets are chips with a remove button.
    const tagFor = (id: string, onRemove: () => void) => {
      const target = resolved.nodes.find((n) => n.id === id);
      const rm = html('button', { class: 'tag-x', type: 'button', 'aria-label': `${t('ed_remove', lang)}: ${nameOf(id)}` }, html('ha-icon', { icon: 'mdi:close' }));
      rm.addEventListener('click', onRemove);
      return html('span', { class: 'tag' }, ...(target && target.role !== 'home' ? [this.avatar(target.config)] : []), html('span', { class: 'tag-name' }, nameOf(id)), rm);
    };
    const addSelect = (label: string, choices: { id: string; name: string }[], onPick: (id: string) => void) => {
      const select = html('select', { class: 'tag add', 'aria-label': label });
      select.append(html('option', { value: '' }, label));
      for (const choice of choices) select.append(html('option', { value: choice.id }, choice.name));
      select.addEventListener('change', () => { if (select.value) onPick(select.value); });
      return select;
    };
    const sourceCard = (key: string, attrs: Record<string, string>, avatar: HTMLElement, name: string, count: string, tags: HTMLElement, ...extra: HTMLElement[]) => {
      const card = html('details', { class: 'category conn', ...attrs },
        html('summary', {}, avatar, html('span', { class: 'cat-name' }, name), html('span', { class: 'cat-count' }, count)));
      card.open = this.openSections.has(key);
      card.addEventListener('toggle', () => {
        if (card.open) this.openSections.add(key);
        else this.openSections.delete(key);
      });
      card.append(html('div', { class: 'tags-wrap stack' }, tags, ...extra));
      return card;
    };

    const wrap = html('div', { class: 'stack' });
    const homeLinked = devices.filter((d) => linked(d.id, home.id));
    const homeTags = html('div', { class: 'tags' });
    for (const device of homeLinked) homeTags.append(tagFor(device.id, () => this.toggleHomeLink(device.id, false)));
    const homeFree = devices.filter((d) => !linked(d.id, home.id));
    if (homeFree.length) homeTags.append(addSelect(t('ed_add_member', lang), homeFree.map((d) => ({ id: d.id, name: nameOf(d.id) })), (id) => this.toggleHomeLink(id, true)));
    wrap.append(sourceCard('conn:home', { 'data-source': home.id },
      html('span', { class: 'av cat-consumers' }, html('ha-icon', { icon: 'mdi:home-outline' })),
      t('home', lang), `${homeLinked.length}/${devices.length}`, homeTags));

    wrap.append(html('h3', {}, t('ed_other_connections', lang)));
    const bySource = new Map<string, { to: string; index: number }[]>();
    resolved.connections.forEach((c, index) => {
      if (c.from === home.id || c.to === home.id) return;
      bySource.set(c.from, [...(bySource.get(c.from) ?? []), { to: c.to, index }]);
    });
    for (const id of [...this.pendingSources]) {
      if (bySource.has(id) || !devices.some((d) => d.id === id)) this.pendingSources.delete(id);
    }
    const sources = [...bySource.keys(), ...this.pendingSources];
    for (const source of sources) {
      const targets = bySource.get(source) ?? [];
      const sourceNode = resolved.nodes.find((n) => n.id === source);
      const tags = html('div', { class: 'tags' });
      for (const { to, index } of targets) tags.append(tagFor(to, () => this.removeConnection(index)));
      // "+ target": devices not yet connected to this source.
      const free = devices.filter((d) => d.id !== source && !linked(source, d.id));
      if (free.length) tags.append(addSelect(t('ed_add_target', lang), free.map((d) => ({ id: d.id, name: nameOf(d.id) })), (id) => this.addConnection(source, id)));
      const extra: HTMLElement[] = [];
      if (!targets.length) {
        const dismiss = html('button', { class: 'btn danger', type: 'button' }, t('ed_remove', lang));
        dismiss.addEventListener('click', () => { this.pendingSources.delete(source); this.render(); });
        extra.push(html('p', { class: 'hint' }, t('ed_pending_hint', lang)), html('div', { class: 'add-row' }, dismiss));
      }
      wrap.append(sourceCard(`conn:${source}`, { 'data-source': source }, sourceNode ? this.avatar(sourceNode.config) : html('span', { class: 'av' }), nameOf(source), String(targets.length), tags, ...extra));
    }
    if (!sources.length) wrap.append(html('p', { class: 'hint' }, t('ed_none_yet', lang)));

    // "+ source": pick a device that does not feed anything yet; its card appears with an empty "+ target".
    const candidates = devices.filter((d) => !sources.includes(d.id));
    if (candidates.length) {
      const pick = addSelect(t('ed_add_source', lang), candidates.map((d) => ({ id: d.id, name: nameOf(d.id) })), (id) => {
        this.pendingSources.add(id);
        this.openSections.add(`conn:${id}`);
        this.render();
      });
      wrap.append(html('div', { class: 'add-row', style: 'justify-content:center' }, pick));
    }
    wrap.append(this.renderGroups());
    return wrap;
  }

  /** Zet de handmatige lijst met verbindingen klaar (afgeleid van de standaardverbindingen als hij nog niet bestaat). */
  private explicitConnections(resolved: ResolvedConfig): ConnectionConfig[] {
    if (!this.config.connections) this.config.connections = resolved.connections.map((c) => ({ from: c.from, to: c.to }));
    return this.config.connections;
  }

  private toggleHomeLink(nodeId: string, on: boolean): void {
    const resolved = this.resolve();
    if (typeof resolved === 'string') return;
    const home = resolved.nodes.find((n) => n.role === 'home')!;
    const node = resolved.nodes.find((n) => n.id === nodeId)!;
    const list = this.explicitConnections(resolved);
    // A consumer has one feed: connecting it to Home replaces its parent.
    if (on && hasSingleFeed(node.type)) {
      this.setParent(node.config, home.id);
      return;
    }
    const isPair = (c: { from: string; to: string }) => (c.from === nodeId && c.to === home.id) || (c.from === home.id && c.to === nodeId);
    if (on) {
      if (!resolved.connections.some(isPair)) list.push(this.homeConnection(nodeId, node.type));
    } else {
      for (let i = resolved.connections.length - 1; i >= 0; i--) if (isPair(resolved.connections[i]!)) list.splice(i, 1);
    }
    this.commit();
    this.render();
  }

  private addConnection(from: string, to: string): void {
    const resolved = this.resolve();
    if (typeof resolved === 'string' || from === to) return;
    if (resolved.connections.some((c) => (c.from === from && c.to === to) || (c.from === to && c.to === from))) return;
    this.explicitConnections(resolved);
    const source = resolved.nodes.find((n) => n.id === from);
    const target = resolved.nodes.find((n) => n.id === to);
    if (source && target && hasSingleFeed(target.type) && (source.role === 'consumer' || source.type === 'backup')) {
      if (!this.wouldCreateParentLoop(target.config, source.config)) this.setParent(target.config, from);
      return;
    }
    this.config.connections!.push({ from, to });
    this.commit();
    this.render();
  }

  private removeConnection(index: number): void {
    const resolved = this.resolve();
    if (typeof resolved === 'string') return;
    this.explicitConnections(resolved).splice(index, 1);
    this.commit();
    this.render();
  }

  private pricingConfig(): PricingConfig {
    if (!this.config.pricing) {
      this.config.pricing = this.config.demo
        ? { mode: 'fixed', currency: 'EUR', import_price: 0.31, export_price: 0.09 }
        : { mode: 'none', currency: 'EUR' };
    }
    return this.config.pricing;
  }

  private renderPricing(): HTMLElement {
    const lang = this.uiLang;
    const pricing = this.pricingConfig();
    const mode = (pricing.mode ?? 'none') as 'none' | 'fixed' | 'entities';
    const wrap = html('div', { class: 'stack' });
    wrap.append(this.segmented([['none', t('pricing_none', lang)], ['fixed', t('pricing_fixed', lang)], ['entities', t('pricing_entities', lang)]] as const, mode, (value) => {
      pricing.mode = value;
      this.commit();
      this.render();
    }, t('pricing_mode', lang)));
    wrap.append(html('p', { class: 'hint' }, t('ed_pricing_hint', lang)));

    const co2 = this.entityInput(this.config.co2_entity, false, (v) => {
      if (v) this.config.co2_entity = v; else delete this.config.co2_entity; this.commit();
    });
    const co2Panel = this.panel('co2', t('ed_co2_entity', lang), 'mdi:molecule-co2', co2);
    if (mode === 'none') return wrap.appendChild(co2Panel), wrap;

    const unit = `${pricing.currency ?? 'EUR'}/kWh`;
    const tile = (label: string, body: HTMLElement, key: 'show_import_price' | 'show_export_price', switchLabel: string) => html('div', { class: 'tile' },
      html('div', { class: 'sm' }, label),
      body,
      html('label', { class: 'tile-switch' },
        this.switchInput(this.config[key] !== false, switchLabel, (checked) => {
          if (checked) delete this.config[key];
          else this.config[key] = false;
          this.commit();
        }),
        html('span', {}, t('ed_in_header', lang))),
    );
    const tiles = html('div', { class: 'tiles' });
    if (mode === 'fixed') {
      const priceInput = (key: 'import_price' | 'export_price') => {
        const input = html('input', { type: 'number', min: '0', step: '0.0001', inputmode: 'decimal', class: 'big' });
        const current = pricing[key];
        if (typeof current === 'number') input.value = String(current);
        input.addEventListener('change', () => {
          const parsed = Number(input.value.replace(',', '.'));
          if (input.value.trim() && Number.isFinite(parsed) && parsed >= 0) pricing[key] = parsed;
          else delete pricing[key];
          this.commit();
        });
        return html('div', { class: 'big-row' }, input, html('span', { class: 'sm' }, unit));
      };
      tiles.append(
        tile(t('pricing_import', lang), priceInput('import_price'), 'show_import_price', t('ed_show_import_price', lang)),
        tile(t('pricing_export', lang), priceInput('export_price'), 'show_export_price', t('ed_show_export_price', lang)),
      );
    } else {
      const importEntity = this.entityInput(pricing.import_price_entity, false, (v) => {
        if (v) pricing.import_price_entity = v; else delete pricing.import_price_entity; this.commit();
      });
      const exportEntity = this.entityInput(pricing.export_price_entity, false, (v) => {
        if (v) pricing.export_price_entity = v; else delete pricing.export_price_entity; this.commit();
      });
      tiles.append(
        tile(t('pricing_import_entity', lang), importEntity, 'show_import_price', t('ed_show_import_price', lang)),
        tile(t('pricing_export_entity', lang), exportEntity, 'show_export_price', t('ed_show_export_price', lang)),
      );
    }
    wrap.append(tiles);

    const currency = html('select', { class: 'compact' });
    const currencies = ['EUR', 'CHF', 'GBP', 'USD'];
    if (pricing.currency && !currencies.includes(pricing.currency)) currencies.push(pricing.currency);
    for (const value of currencies) {
      const option = html('option', { value }, value);
      if ((pricing.currency ?? 'EUR') === value) option.selected = true;
      currency.append(option);
    }
    currency.addEventListener('change', () => { pricing.currency = currency.value; this.commit(); this.render(); });
    wrap.append(html('label', { class: 'srow' }, html('span', { class: 'srow-text' }, t('pricing_currency', lang)), currency));

    if (mode === 'entities') {
      const forecast = this.entityInput(pricing.price_forecast_entity, false, (v) => {
        if (v) pricing.price_forecast_entity = v; else delete pricing.price_forecast_entity; this.commit();
      });
      wrap.append(this.field(t('pricing_forecast_entity', lang), forecast), html('p', { class: 'hint' }, t('pricing_forecast_hint', lang)));
    }
    this.appendExtraPricing(wrap, pricing);
    wrap.append(co2Panel);
    return wrap;
  }

  /** Gasprijs (vast of sensor); gedeeld door vaste en dynamische tarieven. */
  private appendExtraPricing(wrap: HTMLElement, pricing: PricingConfig): void {
    const lang = this.uiLang;
    const hasGas = this.nodes.some((n) => normalizeType(n.type) === 'gas');
    if (hasGas) {
      const gasPrice = this.numberInput(pricing.gas_price, (v) => {
        if (v === undefined) delete pricing.gas_price; else pricing.gas_price = v;
        this.commit();
      }, '0.0001');
      const gasEntity = this.entityInput(pricing.gas_price_entity, false, (v) => {
        if (v) pricing.gas_price_entity = v; else delete pricing.gas_price_entity; this.commit();
      });
      wrap.append(html('div', { class: 'row' }, this.field(`${t('pricing_gas', lang)} / m³`, gasPrice), this.field(t('pricing_gas_entity', lang), gasEntity)));
    }
  }

  // ----- Stap 4: Voorbeeld --------------------------------------------------------------------

  private renderColors(): HTMLElement {
    const lang = this.uiLang;
    const defaults: Record<keyof ColorConfig, string> = {
      solar: '#f0a202', grid: '#5a78d1', battery: '#33b07a', home: '#727272', consumer: '#2fa4b8',
      ev: '#9a6fd6', backup: '#c95a8a', generator: '#cf6a4e', producer: '#b5a220', gas: '#e5793b',
    };
    const labels: Array<[keyof ColorConfig, string]> = [
      ['solar', 'color_solar'], ['grid', 'color_grid'], ['battery', 'color_battery'], ['home', 'color_home'],
      ['consumer', 'color_consumer'], ['ev', 'color_ev'], ['backup', 'color_backup'], ['generator', 'color_generator'], ['producer', 'color_producer'], ['gas', 'color_gas'],
    ];
    // Beperkte, vaste palette: genoeg keuze zonder vrije kleurkiezer of onoverzichtelijke selectvelden.
    const presets = [
      ['#ef5350', t('color_red', lang)],
      ['#ec407a', t('color_pink', lang)],
      ['#ab47bc', t('color_purple', lang)],
      ['#7e57c2', t('color_violet', lang)],
      ['#5c6bc0', t('color_indigo', lang)],
      ['#42a5f5', t('color_blue', lang)],
      ['#29b6f6', t('color_light_blue', lang)],
      ['#26c6da', t('color_cyan', lang)],
      ['#26a69a', t('color_teal', lang)],
      ['#66bb6a', t('color_green', lang)],
      ['#9ccc65', t('color_light_green', lang)],
      ['#ffca28', t('color_yellow', lang)],
      ['#ffa726', t('color_orange', lang)],
      ['#9e9e9e', t('color_grey', lang)],
    ] as const;
    const grid = html('div', { class: 'color-grid' });

    const setColor = (key: keyof ColorConfig, value?: string) => {
      if (!value || value.toLowerCase() === defaults[key].toLowerCase()) {
        if (this.config.colors) {
          delete this.config.colors[key];
          if (Object.keys(this.config.colors).length === 0) delete this.config.colors;
        }
      } else {
        if (!this.config.colors) this.config.colors = {};
        this.config.colors[key] = value;
      }
      this.commit();
      this.render();
    };

    for (const [key, labelKey] of labels) {
      const current = this.config.colors?.[key];
      const currentValue = current?.toLowerCase();
      const palette = html('div', { class: 'color-palette', role: 'radiogroup', 'aria-label': t(labelKey, lang) });

      const defaultButton = html('button', {
        class: `color-dot default${!current || currentValue === defaults[key].toLowerCase() ? ' selected' : ''}`,
        type: 'button', role: 'radio',
        'aria-checked': !current || currentValue === defaults[key].toLowerCase() ? 'true' : 'false',
        'aria-label': `${t(labelKey, lang)} – ${t('color_default', lang)}`,
        title: t('color_default_title', lang),
        style: `--default-color:${defaults[key]}`,
      });
      defaultButton.addEventListener('click', () => setColor(key));
      palette.append(defaultButton);

      for (const [value, name] of presets) {
        const selected = currentValue === value.toLowerCase();
        const dot = html('button', {
          class: `color-dot${selected ? ' selected' : ''}`,
          type: 'button', role: 'radio', 'aria-checked': selected ? 'true' : 'false',
          'aria-label': `${t(labelKey, lang)} – ${name}`, title: name, style: `background:${value}`,
        });
        dot.addEventListener('click', () => setColor(key, value));
        palette.append(dot);
      }

      // Een kleur uit 0.15.0/0.15.1 blijft bruikbaar, maar er kunnen geen nieuwe vrije kleuren worden gekozen.
      if (current && currentValue !== defaults[key].toLowerCase() && !presets.some(([value]) => value.toLowerCase() === currentValue)) {
        const legacy = html('button', {
          class: 'color-dot legacy selected', type: 'button', role: 'radio', 'aria-checked': 'true',
          'aria-label': `${t(labelKey, lang)} – ${t('color_custom_existing', lang)}`,
          title: t('color_custom_existing', lang), style: `background:${current}`,
        });
        palette.append(legacy);
      }

      grid.append(html('div', { class: 'color-field' }, html('span', {}, t(labelKey, lang)), palette));
    }
    const reset = html('button', { class: 'btn', type: 'button' }, t('colors_reset', lang));
    reset.addEventListener('click', () => { delete this.config.colors; this.commit(); this.render(); });
    return html('details', { class: 'panel' },
      html('summary', {}, html('ha-icon', { icon: 'mdi:palette' }), html('span', { class: 'panel-title' }, t('ed_colors', lang))),
      html('div', { class: 'panel-body stack' },
        html('p', { class: 'hint' }, t('ed_colors_hint', lang)),
        grid,
        html('div', { class: 'color-actions' }, reset),
      ),
    );
  }

  private checkbox(label: string, checked: boolean, onChange: (checked: boolean) => void, sub?: string): HTMLElement {
    return this.switchRow(label, sub, checked, (value) => {
      onChange(value);
      this.commit();
      this.render();
    });
  }

  // ----- Display tab ----------------------------------------------------------------------------

  private renderDisplay(): HTMLElement {
    const lang = this.uiLang;
    const known = ['circle', 'straight', 'arc', 'sankey', 'live'] as const;
    const current = known.find((m) => m === this.config.layout?.mode) ?? 'flow';
    const layouts = html('div', { class: 'layout-tiles', role: 'group', 'aria-label': t('ed_layout', lang) });
    for (const [value, icon, short, long] of [
      ['flow', 'mdi:sitemap-outline', 'ed_layout_short_flow', 'ed_layout_flow'],
      ['straight', 'mdi:view-agenda-outline', 'ed_layout_short_straight', 'ed_layout_straight'],
      ['circle', 'mdi:chart-donut', 'ed_layout_short_circle', 'ed_layout_circle'],
      ['arc', 'mdi:weather-sunny', 'ed_layout_short_arc', 'ed_layout_arc'],
      ['sankey', 'mdi:chart-sankey', 'ed_layout_short_sankey', 'ed_layout_sankey'],
      ['live', 'mdi:chart-timeline-variant', 'ed_layout_short_live', 'ed_layout_live'],
    ] as const) {
      const on = current === value;
      const button = html('button', { type: 'button', class: `opt${on ? ' on' : ''}`, 'aria-pressed': String(on), title: t(long, lang) }, html('ha-icon', { icon }), html('span', {}, t(short, lang)));
      button.addEventListener('click', () => {
        this.config.layout = { ...(this.config.layout ?? {}), mode: value };
        this.commit();
        this.render();
      });
      layouts.append(button);
    }

    const title = html('input', { type: 'text', autocomplete: 'off' });
    title.value = this.config.title ?? '';
    title.addEventListener('change', () => {
      if (title.value.trim()) this.config.title = title.value.trim();
      else delete this.config.title;
      this.commit();
    });

    const record = this.config as unknown as Record<string, unknown>;
    const speed = this.numberInput(this.config.animation_speed, (v) => this.setNumber(record, 'animation_speed', v), '0.1');
    speed.placeholder = '1';
    const maxPower = this.numberInput(this.config.max_power, (v) => this.setNumber(record, 'max_power', v), '100');
    maxPower.placeholder = '5000';

    const sizeStatus = this.config.auto_size
      ? t('ed_status_auto', lang)
      : this.config.width || this.config.height ? `${this.config.width ?? '–'} × ${this.config.height ?? '–'}` : t('ed_size_auto', lang);
    const sizePanel = this.headExtra(this.panel('size', t('ed_panel_size', lang), 'mdi:arrow-expand-all', this.renderSize()), html('span', { class: 'head-status' }, sizeStatus));

    const animationPanel = this.headExtra(
      this.panel('animation', t('ed_panel_animation', lang), 'mdi:play-circle-outline',
        html('p', { class: 'hint' }, t('ed_animation', lang)),
        html('div', { class: 'row' }, this.field(t('ed_animation_speed', lang), speed), this.field(t('ed_max_power', lang), maxPower))),
      this.switchInput(this.config.animation !== false, t('ed_panel_animation', lang), (checked) => {
        if (checked) delete this.config.animation;
        else this.config.animation = false;
        this.commit();
      }),
    );

    const format = this.segmented([['w', 'W'], ['kw', 'kW'], ['auto', t('ed_power_format_auto', lang)]] as const, (this.config.power_format ?? 'w') as 'w' | 'kw' | 'auto', (value) => {
      if (value === 'w') delete this.config.power_format;
      else this.config.power_format = value;
      this.commit();
      this.render();
    }, t('ed_power_format', lang));
    const viewPanel = this.panel('view', t('ed_panel_view', lang), 'mdi:eye-outline',
      html('div', { class: 'srow' }, html('span', { class: 'srow-text' }, t('ed_power_format', lang)), format),
      this.checkbox(t('ed_focus_hierarchy', lang), this.config.focus_hierarchy === true, (checked) => {
        if (checked) this.config.focus_hierarchy = true;
        else delete this.config.focus_hierarchy;
      }),
    );

    const wrap = html('div', { class: 'stack' }, this.field(t('ed_title', lang), title), layouts, sizePanel, animationPanel, viewPanel, this.renderHistoryPanel(), this.renderColors());

    // Home Assistant shows the live preview next to (or below) the editor; only problems are reported here.
    const resolved = this.resolve();
    if (typeof resolved === 'string') wrap.append(this.errorBox(resolved));
    else if (resolved.nodes.length <= 1 && !resolved.demo) wrap.append(html('p', { class: 'hint' }, t('ed_add_first', lang)));
    return wrap;
  }

  /** Panel for the history bar: on/off in the head, what the graph shows, which events are marked, playback speed. */
  private renderHistoryPanel(): HTMLElement {
    const lang = this.uiLang;
    const bar = (): NonNullable<typeof this.config.history_bar> => (this.config.history_bar ??= {});
    const tidy = () => {
      const b = this.config.history_bar;
      if (b && Object.values(b).every((v) => v === undefined)) delete this.config.history_bar;
      this.commit();
    };
    const shortcuts: [string, string][] = [
      ['home', t('replay_series_home', lang)], ['grid', t('replay_series_grid', lang)],
      ['solar', t('replay_series_solar', lang)], ['battery', t('replay_series_battery', lang)],
    ];
    const series = this.config.history_bar?.series ?? 'home';
    const isShortcut = shortcuts.some(([id]) => id === series);
    const seriesRow = html('div', { class: 'chips' });
    for (const [id, label] of shortcuts) {
      const on = series === id;
      const chip = html('button', { type: 'button', class: `chip${on ? ' selected' : ''}`, 'aria-pressed': String(on) }, label);
      chip.addEventListener('click', () => {
        if (id === 'home') delete bar().series;
        else bar().series = id;
        tidy();
        this.render();
      });
      seriesRow.append(chip);
    }
    const device = html('select', { class: 'chip-select', 'aria-label': t('ed_history_device', lang) }, html('option', { value: '' }, t('ed_history_device', lang)));
    for (const node of this.nodes) if (node.id && node.id !== 'home') device.append(html('option', { value: node.id }, node.name ?? node.id));
    device.value = isShortcut ? '' : series;
    device.addEventListener('change', () => {
      if (device.value) bar().series = device.value;
      else delete bar().series;
      tidy();
      this.render();
    });
    seriesRow.append(device);

    const kinds: [string, string][] = [
      ['solar_peak', t('ed_ev_solar_peak', lang)], ['battery', t('ed_ev_battery', lang)],
      ['grid_flip', t('ed_ev_grid_flip', lang)], ['load_high', t('ed_ev_load_high', lang)],
    ];
    const active = new Set(this.config.history_bar?.events ?? kinds.map(([k]) => k));
    const eventRows = kinds.map(([kind, label]) => this.switchRow(label, undefined, active.has(kind), (checked) => {
      if (checked) active.add(kind);
      else active.delete(kind);
      const ordered = kinds.map(([k]) => k).filter((k) => active.has(k));
      if (ordered.length === kinds.length) delete bar().events;
      else bar().events = ordered;
      tidy();
    }));

    const current = this.config.history_bar?.seconds_per_hour ?? 5;
    const speedRow = html('div', { class: 'chips' });
    for (const value of [2, 5, 10, 20]) {
      const on = current === value;
      const chip = html('button', { type: 'button', class: `chip${on ? ' selected' : ''}`, 'aria-pressed': String(on) }, `${value} s`);
      chip.addEventListener('click', () => {
        if (value === 5) delete bar().seconds_per_hour;
        else bar().seconds_per_hour = value;
        tidy();
        this.render();
      });
      speedRow.append(chip);
    }
    const custom = this.numberInput(this.config.history_bar?.seconds_per_hour, (v) => {
      if (v === undefined || v <= 0) delete bar().seconds_per_hour;
      else bar().seconds_per_hour = v;
      tidy();
      this.render();
    }, '0.5');
    custom.placeholder = '5';
    speedRow.append(custom);

    const style = this.config.history_bar?.style ?? 'full';
    const styleRow = this.segmented([['full', t('ed_style_full', lang)], ['compact', t('ed_style_compact', lang)], ['minimal', t('ed_style_minimal', lang)]] as const, style as 'full' | 'compact' | 'minimal', (value) => {
      if (value === 'full') delete bar().style;
      else bar().style = value;
      tidy();
      this.render();
    }, t('ed_history_style', lang));
    const heightInput = this.numberInput(this.config.history_bar?.height, (v) => {
      if (v === undefined || v <= 0) delete bar().height;
      else bar().height = v;
      tidy();
    }, '2', '10');
    heightInput.placeholder = style === 'minimal' ? '12' : style === 'compact' ? '28' : '54';

    const hoursNow = this.config.history_bar?.hours ?? 24;
    const hoursRow = html('div', { class: 'chips' });
    for (const value of [24, 48, 72, 168]) {
      const on = hoursNow === value;
      const chip = html('button', { type: 'button', class: `chip${on ? ' selected' : ''}`, 'aria-pressed': String(on) }, t('ed_hours_unit', lang, { hours: String(value) }));
      chip.addEventListener('click', () => {
        if (value === 24) delete bar().hours;
        else bar().hours = value;
        tidy();
        this.render();
      });
      hoursRow.append(chip);
    }

    return this.headExtra(
      this.panel('history', t('ed_panel_history', lang), 'mdi:chart-areaspline',
        this.field(t('ed_history_style', lang), styleRow),
        this.field(t('ed_history_height', lang), heightInput),
        this.field(t('ed_history_hours', lang), hoursRow),
        this.field(t('ed_history_series', lang), seriesRow),
        html('div', { class: 'field' }, t('ed_history_events', lang), ...eventRows),
        this.field(t('ed_history_speed', lang), speedRow),
        html('p', { class: 'hint' }, t('ed_history_hint', lang))),
      this.switchInput(this.config.show_history_bar !== false, t('ed_panel_history', lang), (checked) => {
        if (checked) delete this.config.show_history_bar;
        else this.config.show_history_bar = false;
        this.commit();
      }),
    );
  }

  // ----- General tab ----------------------------------------------------------------------------

  private renderGeneral(): HTMLElement {
    const lang = this.uiLang;
    const homePower = this.entityInput(this.config.home_power_entity, true, (v) => {
      if (v) this.config.home_power_entity = v;
      else delete this.config.home_power_entity;
      this.commit();
    });
    const homeWarning = this.numberInput(this.config.home_warning_power, (v) => this.setNumber(this.config as unknown as Record<string, unknown>, 'home_warning_power', v), '50');
    const stale = this.numberInput(this.config.stale_minutes, (v) => {
      if (v === undefined) delete this.config.stale_minutes; // 0 is a valid value: warning off
      else this.config.stale_minutes = v;
      this.commit();
    }, '5');
    stale.placeholder = '15';
    const importButton = html('button', { class: 'btn', type: 'button' }, t('ed_import_energy', lang));
    importButton.addEventListener('click', () => void this.importFromEnergyDashboard());

    const minutes = this.config.stale_minutes ?? 15;
    const monitoring = this.headExtra(
      this.panel('monitoring', t('ed_panel_monitoring', lang), 'mdi:bell-outline', this.field(t('ed_stale_minutes', lang), stale)),
      html('span', { class: 'head-status' }, minutes === 0 ? t('ed_status_off', lang) : `${minutes} min`),
    );

    return html(
      'div',
      { class: 'stack' },
      this.panel('home', t('ed_panel_home', lang), 'mdi:home-lightning-bolt-outline', this.field(t('ed_home_entity', lang), homePower), this.field(t('ed_home_warning_power', lang), homeWarning)),
      monitoring,
      this.panel('import', t('ed_panel_import', lang), 'mdi:lightning-bolt-circle', html('div', { class: 'row' }, importButton), html('p', { class: 'hint' }, this.importMessage ?? t('ed_import_hint', lang))),
      this.checkbox(t('ed_demo', lang), this.config.demo === true, (checked) => {
        if (checked) this.config.demo = true;
        else delete this.config.demo;
      }),
    );
  }

  private renderSize(): HTMLElement {
    const lang = this.uiLang;
    const error = html('div', { class: 'error' });
    error.hidden = true;
    const input = (key: Dimension) => {
      const el = html('input', { type: 'text', value: String(this.config[key] ?? ''), placeholder: t('ed_size_auto', lang) });
      el.addEventListener('change', () => {
        const value = el.value.trim();
        // Invalid input is not stored, otherwise the whole preview step would turn into an error.
        if (parseDimension(value, key) === null) {
          error.textContent = t('err_dimension', lang, { key, units: DIMENSION_UNITS[key].join(', ') });
          error.hidden = false;
          return;
        }
        if (!value) delete this.config[key];
        else this.config[key] = Number.isFinite(Number(value)) ? Number(value) : value;
        this.commit();
        this.render();
      });
      return this.field(t(key === 'width' ? 'ed_width' : 'ed_height', lang), el);
    };
    const auto = this.switchRow(t('ed_auto_size', lang), undefined, this.config.auto_size === true, (checked) => {
      if (checked) this.config.auto_size = true;
      else delete this.config.auto_size;
      this.commit();
      this.render();
    });
    return html(
      'div',
      { class: 'stack' },
      auto,
      html('div', { class: 'row' }, input('width'), input('height')),
      error,
    );
  }

  private errorBox(message: string): HTMLElement {
    return html('div', { class: 'error' }, `${t('ed_fix_first', this.uiLang)} ${message}`);
  }
}
