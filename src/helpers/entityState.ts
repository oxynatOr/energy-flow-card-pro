import type { Hass } from '../types/hass';

/** The state of an entity as readable text (translated by Home Assistant where possible), if it has one. */
export function entityStateText(hass: Hass | undefined, entityId: string): string | undefined {
  const entity = hass?.states[entityId];
  if (!entity || entity.state === 'unavailable' || entity.state === 'unknown') return undefined;
  return hass!.formatEntityState?.(entity) ?? entity.state;
}
