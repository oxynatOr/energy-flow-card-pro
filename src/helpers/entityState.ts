import type { Hass } from '../types/hass';

/** The state of an entity as readable text (translated by Home Assistant where possible), if it has one. */
export function entityStateText(hass: Hass | undefined, entityId: string): string | undefined {
  const entity = hass?.states[entityId];
  if (!entity || entity.state === 'unavailable' || entity.state === 'unknown') return undefined;
  return hass!.formatEntityState?.(entity) ?? entity.state;
}

export const DEFAULT_MODE_ICON = 'mdi:cog-outline';

/** Icon and text for a mode entity. `icons` maps a raw or translated state to an icon name. */
export function modeBadge(hass: Hass | undefined, entityId: string, icons: Record<string, string> = {}): { icon: string; text: string } | undefined {
  const text = entityStateText(hass, entityId);
  if (text === undefined) return undefined;
  const raw = hass!.states[entityId]!.state;
  const own = (key: string) => (Object.prototype.hasOwnProperty.call(icons, key) ? icons[key] : undefined);
  return { icon: own(raw) ?? own(text) ?? DEFAULT_MODE_ICON, text };
}
