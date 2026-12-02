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
  private openSections = new Set<string>();
  private preview?: HTMLElement & { hass?: Hass };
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
    if (this.preview) this.preview.hass = hass;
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
    this.preview = undefined;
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

    const homeLinks = html('div', {});
    for (const device of devices) {
      const box = html('input', { type: 'checkbox' });
      box.checked = linked(device.id, home.id);
      box.addEventListener('change', () => this.toggleHomeLink(device.id, box.checked));
      homeLinks.append(html('label', { class: 'check' }, box, nameOf(device.id)));
    }
    const count = devices.filter((d) => linked(d.id, home.id)).length;
    const wrap = html('div', { class: 'stack' }, this.panel('homeLinks', `${t('ed_connected_home', lang)} (${count})`, 'mdi:home-outline', homeLinks));

    wrap.append(html('h3', {}, t('ed_other_connections', lang)));
    // One card per source device; its targets are chips that can be removed.
    const bySource = new Map<string, { to: string; index: number }[]>();
    resolved.connections.forEach((c, index) => {
      if (c.from === home.id || c.to === home.id) return;
      bySource.set(c.from, [...(bySource.get(c.from) ?? []), { to: c.to, index }]);
    });
    for (const [source, targets] of bySource) {
      const sourceNode = resolved.nodes.find((n) => n.id === source);
      const key = `conn:${source}`;
      const card = html('details', { class: 'category conn', 'data-source': source },
        html('summary', {},
          sourceNode ? this.avatar(sourceNode.config) : html('span', { class: 'av' }),
          html('span', { class: 'cat-name' }, nameOf(source)),
          html('span', { class: 'cat-count' }, String(targets.length)),
        ));
      card.open = this.openSections.has(key);
      card.addEventListener('toggle', () => {
        if (card.open) this.openSections.add(key);
        else this.openSections.delete(key);
      });
      const tags = html('div', { class: 'tags' });
      for (const { to, index } of targets) {
        const target = resolved.nodes.find((n) => n.id === to);
        const rm = html('button', { class: 'tag-x', type: 'button', 'aria-label': `${t('ed_remove', lang)}: ${nameOf(to)}` }, html('ha-icon', { icon: 'mdi:close' }));
        rm.addEventListener('click', () => this.removeConnection(index));
        tags.append(html('span', { class: 'tag' }, ...(target ? [this.avatar(target.config)] : []), html('span', { class: 'tag-name' }, nameOf(to)), rm));
      }
      // "+ target": a select styled as a dashed chip that lists devices not yet connected to this source.
      const free = devices.filter((d) => d.id !== source && !linked(source, d.id));
      if (free.length) {
        const more = html('select', { class: 'tag add', 'aria-label': t('ed_add_target', lang) });
        more.append(html('option', { value: '' }, t('ed_add_target', lang)));
        for (const d of free) more.append(html('option', { value: d.id }, nameOf(d.id)));
        more.addEventListener('change', () => { if (more.value) this.addConnection(source, more.value); });
        tags.append(more);
      }
      card.append(html('div', { class: 'tags-wrap' }, tags));
      wrap.append(card);
    }
    if (!bySource.size) wrap.append(html('p', { class: 'hint' }, t('ed_none_yet', lang)));

    const options = (select: HTMLSelectElement) => {
      for (const d of devices) select.append(html('option', { value: d.id }, nameOf(d.id)));
      return select;
    };
    const from = options(html('select'));
    const to = options(html('select'));
    if (devices.length > 1) to.selectedIndex = 1;
    const add = html('button', { class: 'btn', type: 'button' }, t('ed_add_connection', lang));
    add.addEventListener('click', () => this.addConnection(from.value, to.value));
    wrap.append(html('div', { class: 'row' }, this.field(t('ed_from', lang), from), this.field(t('ed_to', lang), to), add));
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
    const wrap = html('div', { class: 'device' },
      html('h3', {}, t('ed_pricing', lang)),
      html('p', { class: 'hint' }, t('ed_pricing_hint', lang)),
    );

    const mode = html('select');
    for (const [value, key] of [
      ['none', 'pricing_none'], ['fixed', 'pricing_fixed'], ['entities', 'pricing_entities'],
    ] as const) {
      const option = html('option', { value }, t(key, lang));
      if ((pricing.mode ?? 'none') === value) option.selected = true;
      mode.append(option);
    }
    mode.addEventListener('change', () => {
      pricing.mode = mode.value as PricingConfig['mode'];
      this.commit();
      this.render();
    });
    wrap.append(this.field(t('pricing_mode', lang), mode));
    const co2 = this.entityInput(this.config.co2_entity, false, (v) => {
      if (v) this.config.co2_entity = v; else delete this.config.co2_entity; this.commit();
    });
    wrap.append(this.field(t('ed_co2_entity', lang), co2));

    if ((pricing.mode ?? 'none') === 'none') return wrap;

    const currency = html('select');
    const currencies = ['EUR', 'CHF', 'GBP', 'USD'];
    if (pricing.currency && !currencies.includes(pricing.currency)) currencies.push(pricing.currency);
    for (const value of currencies) {
      const option = html('option', { value }, value);
      if ((pricing.currency ?? 'EUR') === value) option.selected = true;
      currency.append(option);
    }
    currency.addEventListener('change', () => { pricing.currency = currency.value; this.commit(); });
    wrap.append(this.field(t('pricing_currency', lang), currency));
    for (const [key, label] of [['show_import_price', 'ed_show_import_price'], ['show_export_price', 'ed_show_export_price']] as const) {
      wrap.append(this.checkbox(t(label, lang), this.config[key] !== false, (checked) => {
        if (checked) delete this.config[key];
        else this.config[key] = false;
      }));
    }

    if (pricing.mode === 'fixed') {
      const fixedField = (key: 'import_price' | 'export_price', label: string) => {
        const input = html('input', { type: 'number', min: '0', step: '0.0001', inputmode: 'decimal' });
        const current = pricing[key];
        if (typeof current === 'number') input.value = String(current);
        input.addEventListener('change', () => {
          const parsed = Number(input.value.replace(',', '.'));
          if (input.value.trim() && Number.isFinite(parsed) && parsed >= 0) pricing[key] = parsed;
          else delete pricing[key];
          this.commit();
        });
        return this.field(`${label} / kWh`, input);
      };
      wrap.append(html('div', { class: 'row' }, fixedField('import_price', t('pricing_import', lang)), fixedField('export_price', t('pricing_export', lang))));
      this.appendExtraPricing(wrap, pricing);
      return wrap;
    }

    const importEntity = this.entityInput(pricing.import_price_entity, false, (v) => {
      if (v) pricing.import_price_entity = v; else delete pricing.import_price_entity; this.commit();
    });
    const exportEntity = this.entityInput(pricing.export_price_entity, false, (v) => {
      if (v) pricing.export_price_entity = v; else delete pricing.export_price_entity; this.commit();
    });
    wrap.append(this.field(t('pricing_import_entity', lang), importEntity), this.field(t('pricing_export_entity', lang), exportEntity));
    const forecast = this.entityInput(pricing.price_forecast_entity, false, (v) => {
      if (v) pricing.price_forecast_entity = v; else delete pricing.price_forecast_entity; this.commit();
    });
    wrap.append(this.field(t('pricing_forecast_entity', lang), forecast), html('p', { class: 'hint' }, t('pricing_forecast_hint', lang)));
    this.appendExtraPricing(wrap, pricing);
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

  private checkbox(label: string, checked: boolean, onChange: (checked: boolean) => void): HTMLElement {
    const box = html('input', { type: 'checkbox' });
    box.checked = checked;
    box.addEventListener('change', () => {
      onChange(box.checked);
      this.commit();
      this.render();
    });
    return html('label', { class: 'check' }, box, label);
  }

  // ----- Display tab ----------------------------------------------------------------------------

  private renderDisplay(): HTMLElement {
    const lang = this.uiLang;
    const layoutSelect = html('select');
    for (const [value, key] of [
      ['flow', 'ed_layout_flow'],
      ['circle', 'ed_layout_circle'],
      ['straight', 'ed_layout_straight'],
    ] as const) {
      const option = html('option', { value }, t(key, lang));
      const current = this.config.layout?.mode === 'circle' ? 'circle' : this.config.layout?.mode === 'straight' ? 'straight' : 'flow';
      if (current === value) option.selected = true;
      layoutSelect.append(option);
    }
    layoutSelect.addEventListener('change', () => {
      const layout = { ...(this.config.layout ?? {}) };
      layout.mode = layoutSelect.value === 'circle' ? 'circle' : layoutSelect.value === 'straight' ? 'straight' : 'flow';
      this.config.layout = layout;
      this.commit();
      this.render();
    });

    const historyBar = this.checkbox(t('ed_show_history_bar', lang), this.config.show_history_bar !== false, (checked) => {
      if (checked) delete this.config.show_history_bar;
      else this.config.show_history_bar = false;
    });

    const animation = this.checkbox(t('ed_animation', lang), this.config.animation !== false, (checked) => {
      if (checked) delete this.config.animation;
      else this.config.animation = false;
    });

    const title = html('input', { type: 'text', autocomplete: 'off' });
    title.value = this.config.title ?? '';
    title.addEventListener('change', () => {
      if (title.value.trim()) this.config.title = title.value.trim();
      else delete this.config.title;
      this.commit();
      this.render();
    });

    const format = html('select');
    for (const [value, label] of [['w', 'W'], ['kw', 'kW'], ['auto', t('ed_power_format_auto', lang)]] as const) {
      const option = html('option', { value }, label);
      if ((this.config.power_format ?? 'w') === value) option.selected = true;
      format.append(option);
    }
    format.addEventListener('change', () => {
      if (format.value === 'w') delete this.config.power_format;
      else this.config.power_format = format.value as CardConfig['power_format'];
      this.commit();
      this.render();
    });

    const record = this.config as unknown as Record<string, unknown>;
    const speed = this.numberInput(this.config.animation_speed, (v) => this.setNumber(record, 'animation_speed', v), '0.1');
    speed.placeholder = '1';
    const maxPower = this.numberInput(this.config.max_power, (v) => this.setNumber(record, 'max_power', v), '100');
    maxPower.placeholder = '5000';

    const wrap = html(
      'div',
      { class: 'stack' },
      this.field(t('ed_title', lang), title),
      this.field(t('ed_layout', lang), layoutSelect),
      this.renderSize(),
      this.field(t('ed_power_format', lang), format),
      animation,
      this.checkbox(t('ed_focus_hierarchy', lang), this.config.focus_hierarchy === true, (checked) => {
        if (checked) this.config.focus_hierarchy = true;
        else delete this.config.focus_hierarchy;
      }),
      html('div', { class: 'row' }, this.field(t('ed_animation_speed', lang), speed), this.field(t('ed_max_power', lang), maxPower)),
      historyBar,
      this.renderColors(),
    );

    const resolved = this.resolve();
    if (typeof resolved === 'string') {
      wrap.append(this.errorBox(resolved));
    } else if (resolved.nodes.length <= 1 && !resolved.demo) {
      wrap.append(html('p', { class: 'hint' }, t('ed_add_first', lang)));
    } else {
      const card = document.createElement('energy-flow-card-pro') as HTMLElement & { hass?: Hass; setConfig(c: unknown): void };
      try {
        card.setConfig(emittableConfig(this.config, this.draftGroups));
        if (this._hass) card.hass = this._hass;
        this.preview = card;
        wrap.append(html('p', { class: 'hint' }, t('ed_preview_hint', lang)), card);
      } catch (err) {
        wrap.append(this.errorBox(err instanceof Error ? err.message : String(err)));
      }
    }
    return wrap;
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

    return html(
      'div',
      { class: 'stack' },
      this.field(t('ed_home_entity', lang), homePower),
      this.field(t('ed_home_warning_power', lang), homeWarning),
      this.field(t('ed_stale_minutes', lang), stale),
      this.checkbox(t('ed_demo', lang), this.config.demo === true, (checked) => {
        if (checked) this.config.demo = true;
        else delete this.config.demo;
      }),
      html('div', { class: 'row' }, importButton),
      html('p', { class: 'hint' }, this.importMessage ?? t('ed_import_hint', lang)),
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
    const auto = html('input', { type: 'checkbox' });
    auto.checked = this.config.auto_size === true;
    auto.addEventListener('change', () => {
      if (auto.checked) this.config.auto_size = true;
      else delete this.config.auto_size;
      this.commit();
      this.render();
    });
    return html(
      'div',
      { class: 'stack' },
      html('label', { class: 'check' }, auto, t('ed_auto_size', lang)),
      html('div', { class: 'row' }, input('width'), input('height')),
      error,
    );
  }

  private errorBox(message: string): HTMLElement {
    return html('div', { class: 'error' }, `${t('ed_fix_first', this.uiLang)} ${message}`);
  }
}
