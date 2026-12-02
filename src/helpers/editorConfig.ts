import type { CardConfig, DeviceGroupConfig, ResolvedConfig } from '../config/CardConfig';
import type { ConnectionConfig } from '../models/Connection';
import type { NodeConfig } from '../models/Node';
import { normalizeType, roleOf } from '../types/NodeType';

/** Pure operations on the card configuration for the visual editor. */

const sameName = (a: string | undefined, b: string | undefined): boolean =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Does `ref` point to `node` through the name `name`? An id always wins (as when reading the YAML),
 * and with duplicate names the first node with that name wins.
 */
function refersByName(config: CardConfig, node: NodeConfig, ref: string | undefined, name: string): boolean {
  if (!ref || !sameName(ref, name)) return false;
  const nodes = config.nodes ?? [];
  if (nodes.some((n) => n.id === ref.trim())) return false;
  return nodes.find((n) => n === node || sameName(n.name, name)) === node;
}

/** After a rename: references to the old name (connected_to, connections, groups) move to the stable id. */
export function replaceNameReferences(config: CardConfig, node: NodeConfig, oldName: string | undefined): void {
  const id = node.id;
  if (!id || !oldName?.trim() || oldName.trim() === node.name?.trim()) return;
  const matches = (ref: string | undefined) => refersByName(config, node, ref, oldName);
  for (const other of config.nodes ?? []) if (other !== node && matches(other.connected_to)) other.connected_to = id;
  for (const conn of config.connections ?? []) {
    if (matches(conn.from)) conn.from = id;
    if (matches(conn.to)) conn.to = id;
  }
  for (const group of config.groups ?? []) {
    if (group.members) group.members = group.members.map((ref) => (matches(ref) ? id : ref));
  }
}

/** Removes a device from all groups and returns the groups that changed because of it. */
export function removeFromGroups(config: CardConfig, node: NodeConfig): DeviceGroupConfig[] {
  const changed: DeviceGroupConfig[] = [];
  for (const group of config.groups ?? []) {
    const members = group.members ?? [];
    const keep = members.filter((ref) => ref !== node.id && !sameName(ref, node.name));
    if (keep.length !== members.length) {
      group.members = keep;
      changed.push(group);
    }
  }
  return changed;
}

/**
 * The configuration as sent to Home Assistant. Groups edited in the editor that (still) have fewer than
 * two devices stay in the editor only: the card would fail on them otherwise.
 * Untouched groups from the YAML are left as they are.
 */
export function emittableConfig(config: CardConfig, drafts: ReadonlySet<DeviceGroupConfig>): CardConfig {
  const groups = config.groups;
  if (!groups) return config;
  const keep = groups.filter((group) => !drafts.has(group) || (group.members?.length ?? 0) >= 2);
  if (keep.length === groups.length) return config;
  const result: CardConfig = { ...config, groups: keep };
  if (keep.length === 0) delete result.groups;
  return result;
}

/** A plain consumer is fed by exactly one parent; sources and backups may have several connections. */
export function hasSingleFeed(type: string): boolean {
  const known = normalizeType(type) ?? 'consumer';
  return roleOf(known) === 'consumer' && known !== 'backup';
}

/**
 * Makes `parentId` (Home, a backup or a consumer) the only feed of `node`. With a manual connection list the old
 * feeds are removed, so a device never ends up connected twice.
 */
export function setFeed(config: CardConfig, resolved: ResolvedConfig, node: NodeConfig, parentId: string): void {
  // Look up before changing `connected_to`: `resolved` describes the configuration as it was.
  const me = resolved.nodes.find((n) => n.config === node);
  if (parentId === 'home') delete node.connected_to;
  else node.connected_to = parentId;
  if (!config.connections || !me) return;
  const parent = resolved.nodes.find((n) => (parentId === 'home' ? n.role === 'home' : n.id === parentId));
  if (!parent) return;
  const keep: ConnectionConfig[] = [];
  resolved.connections.forEach((c, i) => {
    const raw = config.connections![i];
    if (!raw) return;
    const from = resolved.nodes.find((n) => n.id === c.from);
    const isFeed = c.to === me.id && !!from && (from.role === 'home' || from.type === 'backup' || from.role === 'consumer');
    if (!isFeed) keep.push(raw);
  });
  keep.push({ from: parent.id, to: me.id });
  config.connections = keep;
}

export type DeviceCategory = 'grid' | 'battery' | 'sources' | 'consumers' | 'gas';

export const DEVICE_CATEGORIES: readonly DeviceCategory[] = ['grid', 'battery', 'sources', 'consumers', 'gas'];

export function deviceCategory(type: string): DeviceCategory {
  const known = normalizeType(type) ?? 'consumer';
  if (known === 'grid' || known === 'battery' || known === 'gas') return known;
  return roleOf(known) === 'source' ? 'sources' : 'consumers';
}

/** Orders devices so that each child follows its parent, with the nesting depth for indentation. */
export function deviceTree(devices: readonly NodeConfig[], resolved: ResolvedConfig | undefined): { node: NodeConfig; depth: number }[] {
  const parentOf = (node: NodeConfig): NodeConfig | undefined => {
    const me = resolved?.nodes.find((n) => n.config === node);
    if (!me) return undefined;
    const feed = resolved!.connections.find((c) => c.to === me.id && devices.some((d) => d !== node && d.id === c.from));
    return feed && devices.find((d) => d.id === feed.from);
  };
  const parents = new Map(devices.map((d) => [d, parentOf(d)]));
  const result: { node: NodeConfig; depth: number }[] = [];
  const seen = new Set<NodeConfig>();
  const visit = (node: NodeConfig, depth: number) => {
    if (seen.has(node)) return;
    seen.add(node);
    result.push({ node, depth });
    for (const child of devices) if (parents.get(child) === node) visit(child, depth + 1);
  };
  for (const device of devices) if (!parents.get(device)) visit(device, 0);
  for (const device of devices) visit(device, 0); // devices in a loop
  return result;
}

/** Unit shown behind an editor field label, where the label alone does not say which sensor is expected. */
export function fieldUnit(field: string): 'V' | 'A' | undefined {
  if (field.endsWith('voltage_entity')) return 'V';
  return field.endsWith('current_entity') ? 'A' : undefined;
}

/** States offered for `mode_icons`: the entity's options, its current state and any already configured ones. */
export function modeStates(
  entity: { state: string; attributes?: Record<string, unknown> } | undefined,
  icons: Record<string, string> | undefined,
): string[] {
  const options = Array.isArray(entity?.attributes?.options) ? (entity!.attributes!.options as unknown[]).map(String) : [];
  const current = entity && entity.state !== 'unavailable' && entity.state !== 'unknown' ? [entity.state] : [];
  return [...new Set([...options, ...current, ...Object.keys(icons ?? {})])];
}

/** Power in watts from a sensor state with a W, kW or MW unit; anything else (or no number) gives undefined. */
export function powerWatts(entity: { state: string; attributes?: Record<string, unknown> } | undefined): number | undefined {
  if (!entity || entity.state.trim() === '') return undefined;
  const value = Number(entity.state);
  const factor = { w: 1, kw: 1000, mw: 1_000_000 }[String(entity.attributes?.unit_of_measurement ?? '').toLowerCase()];
  return Number.isFinite(value) && factor ? value * factor : undefined;
}

/** Short power text for a category header: whole watts below 1 kW, otherwise kW with one decimal. */
export function formatSumPower(watts: number, language?: string): string {
  if (Math.abs(watts) < 1000) return `${Math.round(watts)} W`;
  return `${(watts / 1000).toLocaleString(language || 'en', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kW`;
}
