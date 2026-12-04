import { createConnection, defaultConnections } from '../models/Connection';
import { clampHours, clampSecondsPerHour, DEFAULT_HISTORY_HOURS, DEFAULT_SECONDS_PER_HOUR, EVENT_KINDS, isBarStyle, isEventKind, type HistoryBarConfig } from '../helpers/historyBar';
import type { Connection, ConnectionConfig } from '../models/Connection';
import { createNode, generateId } from '../models/Node';
import type { EnergyNode, NodeConfig } from '../models/Node';
import type { Point } from '../layout/AutoLayout';
import { DIMENSION_UNITS, parseDimension, type Dimension } from '../helpers/cardSize';
import { documentLanguage, t } from '../helpers/i18n';
import type { PowerFormat } from '../helpers/stateHelper';
import { NODE_TYPES, normalizeType } from '../types/NodeType';
import type { NodeType } from '../types/NodeType';



export type PricingMode = 'none' | 'fixed' | 'entities';

export interface PricingConfig {
  mode?: PricingMode;
  /** Currency used for display. EUR is the default. */
  currency?: string;
  /** Fixed all-in prices in currency/kWh. */
  import_price?: number;
  export_price?: number;
  /** HA entities whose current state is a price per kWh. */
  import_price_entity?: string;
  export_price_entity?: string;
  /** Fixed gas price in currency/m³ (or per kWh for gas meters in kWh). */
  gas_price?: number;
  /** HA entity whose state is the current gas price. */
  gas_price_entity?: string;
  /**
   * Optional entities with today's/tomorrow's hourly prices in their attributes
   * (Nord Pool, ENTSO-e, Tibber, Zonneplan, ...). Defaults to import_price_entity.
   */
  price_forecast_entity?: string;
}

export interface ResolvedPricingConfig {
  mode: PricingMode;
  currency: string;
  importPrice?: number;
  exportPrice?: number;
  importPriceEntity?: string;
  exportPriceEntity?: string;
  gasPrice?: number;
  gasPriceEntity?: string;
  forecastEntity?: string;
}

export interface ColorConfig {
  gas?: string;
  solar?: string;
  grid?: string;
  battery?: string;
  home?: string;
  consumer?: string;
  ev?: string;
  backup?: string;
  generator?: string;
  producer?: string;
}

export interface ResolvedColorConfig {
  gas?: string;
  solar?: string;
  grid?: string;
  battery?: string;
  home?: string;
  consumer?: string;
  ev?: string;
  backup?: string;
  generator?: string;
  producer?: string;
}

export interface DeviceGroupConfig {
  id?: string;
  name: string;
  icon?: string;
  /** grouped = één totaalnode tonen; individual = leden los laten staan. */
  display?: 'grouped' | 'individual';
  /** Node-id of naam van ieder groepslid. */
  members: string[];
}

export interface ResolvedDeviceGroup {
  id: string;
  name: string;
  icon?: string;
  display: 'grouped' | 'individual';
  memberIds: string[];
  type: NodeType;
  parentId: string;
}

/** De configuratie zoals de gebruiker die in YAML schrijft. */
export interface CardConfig {
  type: string;
  title?: string;
  /** Optional card width: pixels (number) or a `px` / `%` value. Never wider than the dashboard column. */
  width?: number | string;
  /** Optional card height: pixels (number) or a `px` / `vh` value. */
  height?: number | string;
  /** Let the graph grow with the card instead of stopping at 860px, without exceeding the screen height. */
  auto_size?: boolean;
  /** Show only the top level on wide cards too; a click on a parent reveals its devices (as on mobile). */
  focus_hierarchy?: boolean;
  demo?: boolean;
  animation?: boolean;
  /** Show the main 24-hour replay/history bar. Defaults to true. */
  show_history_bar?: boolean;
  /** Options of the history bar: what the area shows, which events are marked and the playback speed. */
  history_bar?: { series?: string; events?: string[]; seconds_per_hour?: number; hours?: number; style?: string; height?: number };
  /** Show the import price in the card header. Defaults to true. */
  show_import_price?: boolean;
  /** Show the export price in the card header. Defaults to true. */
  show_export_price?: boolean;
  power_format?: PowerFormat;
  max_power?: number;
  animation_speed?: number;
  /** Optionele echte vermogenssensor voor de Woning-node. Zonder deze sensor wordt Woning berekend. */
  home_power_entity?: string;
  nodes?: NodeConfig[];
  /** Optionele weergavegroepen. De apparaten blijven echte nodes; alleen de presentatie wordt gegroepeerd. */
  groups?: DeviceGroupConfig[];
  connections?: ConnectionConfig[];
  layout?: { mode?: 'flow' | 'circle' | 'straight' | 'auto' | 'eniris' | 'arc' | 'sankey'; positions?: Record<string, Point> };
  /** Optional energy price configuration. */
  pricing?: PricingConfig;
  /** Optional color overrides for node/flow categories. Any valid CSS color can be used. */
  colors?: ColorConfig;
  /** Optional CO₂ intensity (gCO₂eq/kWh) or fossil-fuel percentage sensor, shown on the Grid node. */
  co2_entity?: string;
  /** Warn on the Home node when the computed/measured Home power exceeds this many watts. */
  home_warning_power?: number;
  /** Minutes without a change before a sensor is reported as not updated (default 15, 0 = off). */
  stale_minutes?: number;
}

/** Layout blijft los van Node en Connection: "waar staat het?" Posities zijn percentages (0-100). */
export interface LayoutConfig {
  /** "flow": energiestroom-weergave (standaard). "circle" en "straight" blijven beschikbaar. */
  mode?: 'flow' | 'circle' | 'straight' | 'arc' | 'sankey';
  positions?: Record<string, Point>;
}

/** De gevalideerde configuratie: Nodes, Connections en Layout. */
export interface ResolvedConfig {
  title?: string;
  width?: string;
  height?: string;
  autoSize: boolean;
  focusHierarchy: boolean;
  demo: boolean;
  animation: boolean;
  showHistoryBar: boolean;
  historyBar: HistoryBarConfig;
  showImportPrice: boolean;
  showExportPrice: boolean;
  powerFormat: PowerFormat;
  maxPower: number;
  animationSpeed: number;
  nodes: EnergyNode[];
  groups: ResolvedDeviceGroup[];
  connections: Connection[];
  layout: LayoutConfig;
  pricing: ResolvedPricingConfig;
  colors: ResolvedColorConfig;
  co2Entity?: string;
  homeWarningPower?: number;
  staleMinutes?: number;
}

export class ConfigError extends Error {
  constructor(
    readonly key: string,
    readonly params?: Record<string, string | number>,
    language?: string,
  ) {
    super(t(key, language, params));
    this.name = 'ConfigError';
  }
}

/** Nodes for demo mode when the user defines none. The ids are the same in every language. */
function demoNodes(language: string | undefined): NodeConfig[] {
  const node = (id: string, type: string, key: string, extra: Partial<NodeConfig> = {}): NodeConfig =>
    ({ id, name: t(key, language), type, ...extra });
  return [
    node('net', 'grid', 'grid'),
    node('zonnepanelen', 'solar', 'type_solar'),
    node('batterij', 'battery', 'battery', { capacity_kwh: 10 }),
    node('laadpaal', 'ev_charger', 'type_ev_charger'),
    node('warmtepomp', 'heat_pump', 'type_heat_pump'),
    node('bureau', 'consumer', 'demo_desk'),
    node('computer', 'consumer', 'demo_computer', { connected_to: 'bureau' }),
    node('3d_printer', 'consumer', 'demo_printer', { connected_to: 'bureau' }),
    node('backup', 'backup', 'type_backup'),
    node('server', 'consumer', 'demo_server', { connected_to: 'backup' }),
    node('gas', 'gas', 'type_gas'),
  ];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads `history_bar`; unknown event names are ignored so a typo does not stop the card. */
function parseHistoryBar(raw: unknown): HistoryBarConfig {
  const value = isRecord(raw) ? raw : {};
  const series = typeof value.series === 'string' && value.series.trim() ? value.series.trim() : 'home';
  const events = Array.isArray(value.events) ? [...new Set(value.events.filter(isEventKind))] : [...EVENT_KINDS];
  const secondsPerHour = clampSecondsPerHour(positiveNumber(value.seconds_per_hour, DEFAULT_SECONDS_PER_HOUR, 'history_bar.seconds_per_hour'));
  const hours = clampHours(positiveNumber(value.hours, DEFAULT_HISTORY_HOURS, 'history_bar.hours'));
  const style = isBarStyle(value.style) ? value.style : 'full';
  const height = value.height === undefined || value.height === null
    ? undefined
    : Math.min(200, Math.max(10, positiveNumber(value.height, 0, 'history_bar.height')));
  return { series, events, secondsPerHour, hours, style, ...(height !== undefined ? { height } : {}) };
}

function positiveNumber(value: unknown, fallback: number, key: string): number {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ConfigError('err_positive', { key });
  }
  return value;
}

/**
 * Validates the YAML configuration and turns it into Nodes, Connections and Layout. Throws a ConfigError on errors,
 * with a message in `language`.
 */
export function normalizeConfig(raw: unknown, language: string | undefined = documentLanguage()): ResolvedConfig {
  try {
    return parseConfig(raw, language);
  } catch (err) {
    if (err instanceof ConfigError) throw new ConfigError(err.key, err.params, language);
    throw err;
  }
}

function parseConfig(raw: unknown, language: string | undefined): ResolvedConfig {
  if (!isRecord(raw)) throw new ConfigError('err_config_empty');
  const demo = raw.demo === true;
  const rawNodes = raw.nodes;
  if (rawNodes !== undefined && rawNodes !== null && !Array.isArray(rawNodes)) {
    throw new ConfigError('err_list', { key: 'nodes' });
  }
  const list: unknown[] = Array.isArray(rawNodes) ? rawNodes : [];
  // Custom connections or groups on the demo nodes may refer to the original (Dutch) names.
  const demoLanguage = raw.connections || raw.groups ? 'nl' : language;
  const nodeInput = demo && list.length === 0 ? demoNodes(demoLanguage) : list;

  const nodes = parseNodes(nodeInput);
  // Copy: the Home settings below must not end up in the caller's configuration.
  for (const node of nodes) if (node.role === 'home') node.config = { ...node.config };
  const homeLimit = raw.home_warning_power;
  if (homeLimit !== undefined && homeLimit !== null && homeLimit !== '') {
    const home = nodes.find((n) => n.role === 'home');
    if (home) home.config.warning_power = positiveNumber(homeLimit, 0, 'home_warning_power');
  }
  for (const node of nodes) {
    const limit = node.config.warning_power as unknown;
    if (limit !== undefined && limit !== null && limit !== '' && node.role !== 'home') positiveNumber(limit, 0, `${node.name ?? node.id}.warning_power`);
    const icons = node.config.mode_icons as unknown;
    if (icons !== undefined && icons !== null && (!isRecord(icons) || Object.values(icons).some((v) => typeof v !== 'string'))) {
      throw new ConfigError('err_object', { key: `${node.name ?? node.id}.mode_icons` });
    }
    const cap = node.config.capacity_kwh as unknown;
    if (cap !== undefined && cap !== null && cap !== '') positiveNumber(cap, 0, `${node.name ?? node.id}.capacity_kwh`);
  }
  const homePower = typeof raw.home_power_entity === 'string' ? raw.home_power_entity.trim() : '';
  if (homePower) {
    const home = nodes.find((n) => n.role === 'home');
    if (home) home.config.power_entity = homePower;
  }
  checkConnectedTo(nodes);
  const connections = parseConnections(raw.connections, nodes);
  const groups = parseGroups(raw.groups, nodes, connections);
  const layout = parseLayout(raw.layout);
  const pricing = parsePricing(raw.pricing ?? (demo ? { mode: 'fixed', import_price: 0.31, export_price: 0.09, gas_price: 1.35 } : undefined));
  const colors = parseColors(raw.colors);

  const powerFormat = (raw.power_format ?? 'w') as PowerFormat;
  if (powerFormat !== 'w' && powerFormat !== 'kw' && powerFormat !== 'auto') {
    throw new ConfigError('err_power_format');
  }

  return {
    title: typeof raw.title === 'string' ? raw.title : undefined,
    width: cardDimension(raw.width, 'width'),
    height: cardDimension(raw.height, 'height'),
    autoSize: raw.auto_size === true,
    focusHierarchy: raw.focus_hierarchy === true,
    demo,
    animation: raw.animation !== false,
    showHistoryBar: raw.show_history_bar !== false,
    historyBar: parseHistoryBar(raw.history_bar),
    showImportPrice: raw.show_import_price !== false,
    showExportPrice: raw.show_export_price !== false,
    powerFormat,
    maxPower: positiveNumber(raw.max_power, 5000, 'max_power'),
    animationSpeed: positiveNumber(raw.animation_speed, 1, 'animation_speed'),
    nodes,
    groups,
    connections,
    layout,
    pricing,
    colors,
    co2Entity: typeof raw.co2_entity === 'string' && raw.co2_entity.trim() ? raw.co2_entity.trim() : undefined,
    staleMinutes: optionalPrice(raw.stale_minutes, 'stale_minutes'),
    homeWarningPower: raw.home_warning_power === undefined || raw.home_warning_power === null || raw.home_warning_power === ''
      ? undefined
      : positiveNumber(raw.home_warning_power, 0, 'home_warning_power'),
  };
}


function cardDimension(value: unknown, key: Dimension): string | undefined {
  const parsed = parseDimension(value, key);
  if (parsed === null) throw new ConfigError('err_dimension', { key, units: DIMENSION_UNITS[key].join(', ') });
  return parsed;
}

function parseColors(raw: unknown): ResolvedColorConfig {
  if (raw === undefined || raw === null) return {};
  if (!isRecord(raw)) throw new ConfigError('err_object', { key: 'colors' });
  const result: ResolvedColorConfig = {};
  const keys = ['solar', 'grid', 'battery', 'home', 'consumer', 'ev', 'backup', 'generator', 'producer', 'gas'] as const;
  for (const key of keys) {
    const value = raw[key];
    if (value === undefined || value === null || value === '') continue;
    if (typeof value !== 'string' || !value.trim()) throw new ConfigError('err_color', { key: `colors.${key}` });
    result[key] = value.trim();
  }
  return result;
}

function optionalPrice(value: unknown, key: string): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new ConfigError('err_not_negative', { key });
  }
  return value;
}

function parsePricing(raw: unknown): ResolvedPricingConfig {
  if (raw === undefined || raw === null) return { mode: 'none', currency: 'EUR' };
  if (!isRecord(raw)) throw new ConfigError('err_object', { key: 'pricing' });
  const rawMode = typeof raw.mode === 'string' ? raw.mode : 'none';
  const normalizedMode: PricingMode = rawMode === 'dynamic' ? 'entities' : rawMode as PricingMode;
  if (!['none', 'fixed', 'entities'].includes(normalizedMode)) {
    throw new ConfigError('err_pricing_mode');
  }
  const currency = typeof raw.currency === 'string' && raw.currency.trim() ? raw.currency.trim().toUpperCase() : 'EUR';
  const importPriceEntity = typeof raw.import_price_entity === 'string' && raw.import_price_entity.trim() ? raw.import_price_entity.trim() : undefined;
  const exportPriceEntity = typeof raw.export_price_entity === 'string' && raw.export_price_entity.trim() ? raw.export_price_entity.trim() : undefined;
  const gasPriceEntity = typeof raw.gas_price_entity === 'string' && raw.gas_price_entity.trim() ? raw.gas_price_entity.trim() : undefined;
  const forecastEntity = typeof raw.price_forecast_entity === 'string' && raw.price_forecast_entity.trim() ? raw.price_forecast_entity.trim() : undefined;
  return {
    mode: normalizedMode,
    currency,
    importPrice: optionalPrice(raw.import_price, 'pricing.import_price'),
    exportPrice: optionalPrice(raw.export_price, 'pricing.export_price'),
    importPriceEntity,
    exportPriceEntity,
    gasPrice: optionalPrice(raw.gas_price, 'pricing.gas_price'),
    gasPriceEntity,
    forecastEntity,
  };
}

function parseNodes(raw: unknown[]): EnergyNode[] {
  const parsed: Array<{ config: NodeConfig; type: NodeType }> = [];
  raw.forEach((item, index) => {
    if (!isRecord(item)) throw new ConfigError('err_node_object', { index: index + 1 });
    const type = normalizeType(item.type);
    if (!type) {
      const types = NODE_TYPES.join(', ');
      if (typeof item.type !== 'string') throw new ConfigError('err_node_type_missing', { index: index + 1, types });
      throw new ConfigError('err_node_type', { index: index + 1, type: item.type, types });
    }
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (type !== 'home' && !name) throw new ConfigError('err_node_name', { index: index + 1, type });
    parsed.push({ config: item as unknown as NodeConfig, type });
  });

  // Iedere configuratie heeft precies één Home-node; die wordt automatisch aangemaakt.
  if (parsed.filter((p) => p.type === 'home').length > 1) throw new ConfigError('err_one_home');
  if (!parsed.some((p) => p.type === 'home')) parsed.unshift({ config: { type: 'home' }, type: 'home' });

  // De gebruiker hoeft geen id te kiezen; expliciete id's gaan voor en moeten uniek zijn.
  const taken = new Set<string>(['home']);
  const explicit = parsed.map((p) => {
    if (p.type === 'home') return 'home';
    const id = typeof p.config.id === 'string' ? p.config.id.trim() : '';
    if (!id) return undefined;
    if (taken.has(id)) throw new ConfigError('err_duplicate_id', { id });
    taken.add(id);
    return id;
  });

  return parsed.map((p, index) => {
    const id = explicit[index] ?? generateId(p.config.name ?? p.type, taken);
    taken.add(id);
    return createNode(p.config, p.type, id);
  });
}

/** `connected_to` mag alleen bij een verbruiker en kan naar Home, een backup of een andere verbruiker verwijzen. */
function checkConnectedTo(nodes: EnergyNode[]): void {
  const parentOf = (node: EnergyNode): EnergyNode | undefined => {
    const ref = node.config.connected_to;
    if (typeof ref !== 'string' || !ref.trim()) return nodes.find((n) => n.role === 'home');
    return findNode(nodes, ref);
  };

  for (const node of nodes) {
    const ref = node.config.connected_to;
    if (ref === undefined) continue;
    const label = node.name ?? node.id;
    if (typeof ref !== 'string' || !ref.trim()) throw new ConfigError('err_parent_ref', { name: label });
    if (node.role !== 'consumer' || node.type === 'backup') {
      throw new ConfigError('err_parent_consumer_only', { name: label });
    }
    const target = findNode(nodes, ref);
    if (!target) throw new ConfigError('err_parent_missing', { name: label, ref });
    if (target.id === node.id) throw new ConfigError('err_parent_self', { name: label });
    if (target.role !== 'home' && target.type !== 'backup' && target.role !== 'consumer') {
      throw new ConfigError('err_parent_target', { name: label, ref });
    }
  }

  // Volg iedere parent-keten. Zo voorkomen we A → B → A (of langere lussen).
  for (const node of nodes) {
    if (node.role !== 'consumer' || node.type === 'backup') continue;
    const seen = new Set<string>([node.id]);
    let current: EnergyNode | undefined = node;
    while (current?.config.connected_to) {
      const parent = parentOf(current);
      if (!parent || parent.role === 'home' || parent.type === 'backup') break;
      if (seen.has(parent.id)) {
        throw new ConfigError('err_parent_loop', { name: node.name ?? node.id });
      }
      seen.add(parent.id);
      current = parent;
    }
  }
}

/** Zoekt een node op id, op naam (hoofdletterongevoelig) of met het woord "home". */
function findNode(nodes: EnergyNode[], reference: string): EnergyNode | undefined {
  const ref = reference.trim();
  const lower = ref.toLowerCase();
  return (
    nodes.find((n) => n.id === ref) ??
    nodes.find((n) => n.name?.toLowerCase() === lower) ??
    (lower === 'home' ? nodes.find((n) => n.role === 'home') : undefined)
  );
}

function parseConnections(raw: unknown, nodes: EnergyNode[]): Connection[] {
  if (raw === undefined || raw === null) return defaultConnections(nodes);
  if (!Array.isArray(raw)) throw new ConfigError('err_list', { key: 'connections' });
  const taken = new Set<string>();
  return raw.map((item, index) => {
    if (!isRecord(item)) throw new ConfigError('err_conn_object', { index: index + 1 });
    const fromRef = typeof item.from === 'string' ? item.from : '';
    const toRef = typeof item.to === 'string' ? item.to : '';
    if (!fromRef || !toRef) throw new ConfigError('err_conn_ends', { index: index + 1 });
    const from = findNode(nodes, fromRef);
    const to = findNode(nodes, toRef);
    if (!from) throw new ConfigError('err_conn_missing', { index: index + 1, ref: fromRef });
    if (!to) throw new ConfigError('err_conn_missing', { index: index + 1, ref: toRef });
    if (from.id === to.id) throw new ConfigError('err_conn_self', { index: index + 1, ref: fromRef });
    const id = generateId(typeof item.id === 'string' && item.id ? item.id : `${from.id}__${to.id}`, taken);
    taken.add(id);
    return createConnection(id, from, to, item as unknown as ConnectionConfig);
  });
}

function parseGroups(raw: unknown, nodes: EnergyNode[], connections: Connection[]): ResolvedDeviceGroup[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new ConfigError('err_list', { key: 'groups' });
  const byRef = (ref: string): EnergyNode | undefined => {
    const lower = ref.trim().toLowerCase();
    return nodes.find((n) => n.id === ref.trim()) ?? nodes.find((n) => n.name?.toLowerCase() === lower);
  };
  const parentOfMember = (node: EnergyNode): string => {
    if (node.role !== 'consumer' || node.type === 'backup') return 'home';
    const incoming = connections.find((c) => c.to === node.id);
    if (incoming) {
      const parent = nodes.find((n) => n.id === incoming.from);
      if (parent && (parent.role === 'home' || parent.type === 'backup' || parent.role === 'consumer')) return parent.id;
    }
    return 'home';
  };
  const used = new Set<string>();
  const groupIds = new Set<string>();
  return raw.map((item, index) => {
    if (!isRecord(item)) throw new ConfigError('err_group_object', { index: index + 1 });
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) throw new ConfigError('err_group_name', { index: index + 1 });
    const memberRefs = Array.isArray(item.members) ? item.members.filter((v): v is string => typeof v === 'string' && !!v.trim()) : [];
    if (memberRefs.length < 2) throw new ConfigError('err_group_size', { group: name });
    const members = memberRefs.map((ref) => {
      const found = byRef(ref);
      if (!found || found.role === 'home' || found.type === 'backup') throw new ConfigError('err_group_member', { group: name, ref });
      return found;
    });
    const role = members[0]!.role;
    if (members.some((m) => m.role !== role)) throw new ConfigError('err_group_roles', { group: name });
    const parentId = parentOfMember(members[0]!);
    if (members.some((m) => parentOfMember(m) !== parentId)) throw new ConfigError('err_group_parents', { group: name });
    const display = item.display === 'individual' ? 'individual' : 'grouped';
    if (display === 'grouped') {
      for (const member of members) {
        const hasChildren = connections.some((c) => c.from === member.id && nodes.some((n) => n.id === c.to && n.role === 'consumer' && n.type !== 'backup'));
        if (hasChildren) throw new ConfigError('err_group_children', { group: name, name: member.name ?? member.id });
      }
      for (const member of members) {
        if (used.has(member.id)) throw new ConfigError('err_group_twice', { name: member.name ?? member.id });
        used.add(member.id);
      }
    }
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : generateId(name, groupIds);
    if (groupIds.has(id)) id = generateId(id, groupIds);
    groupIds.add(id);
    const sameType = members.every((m) => m.type === members[0]!.type);
    const type: NodeType = sameType ? members[0]!.type : role === 'consumer' ? 'consumer' : members[0]!.type;
    return {
      id,
      name,
      icon: typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : undefined,
      display,
      memberIds: members.map((m) => m.id),
      type,
      parentId,
    };
  });
}

function parseLayout(raw: unknown): LayoutConfig {
  if (raw === undefined || raw === null) return { mode: 'flow' };
  if (!isRecord(raw)) throw new ConfigError('err_object', { key: 'layout' });
  if (raw.mode !== undefined && raw.mode !== 'flow' && raw.mode !== 'eniris' && raw.mode !== 'circle' && raw.mode !== 'straight' && raw.mode !== 'auto' && raw.mode !== 'arc' && raw.mode !== 'sankey' && raw.mode !== 'live') {
    throw new ConfigError('err_layout_mode');
  }
  // v0.7.0 schreef nog een oudere naam weg; behandel die stil als de standaard Flow-weergave zodat bestaande kaarten blijven werken.
  // "live" was a short-lived second Sankey look; it now means the same as "sankey".
  const mode: NonNullable<LayoutConfig['mode']> = raw.mode === 'live' ? 'sankey' : raw.mode === 'circle' || raw.mode === 'straight' || raw.mode === 'arc' || raw.mode === 'sankey' ? raw.mode : 'flow';
  const positions: Record<string, Point> = {};
  if (raw.positions !== undefined) {
    if (!isRecord(raw.positions)) throw new ConfigError('err_object', { key: 'layout.positions' });
    for (const [key, value] of Object.entries(raw.positions)) {
      if (!isRecord(value) || typeof value.x !== 'number' || typeof value.y !== 'number') {
        throw new ConfigError('err_position', { key });
      }
      positions[key] = { x: Math.min(100, Math.max(0, value.x)), y: Math.min(100, Math.max(0, value.y)) };
    }
  }
  return { mode, positions };
}
