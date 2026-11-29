/** Optional card dimensions from the configuration. */

const MIN_HEIGHT_PX = 300;
/** Room kept for the dashboard header, card title and history bar when the graph is sized automatically. */
const SCREEN_RESERVE_PX = 220;

export type Dimension = 'width' | 'height';

/** Units per dimension. A percentage height has no effect in most dashboard views, so it is not offered. */
export const DIMENSION_UNITS: Record<Dimension, readonly string[]> = {
  width: ['px', '%'],
  height: ['px', 'vh'],
};

/**
 * Turns a configured value into a safe CSS length: a plain number means pixels. Returns undefined when nothing is
 * set and null when the value is not allowed.
 */
export function parseDimension(value: unknown, dimension: Dimension): string | undefined | null {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const match = /^(\d+(?:\.\d+)?)\s*(px|%|vh)?$/.exec(String(value).trim().toLowerCase());
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2] ?? 'px';
  return amount > 0 && DIMENSION_UNITS[dimension].includes(unit) ? `${amount}${unit}` : null;
}

/** CSS for the card's shadow root. Only pass values returned by `parseDimension`. */
export function sizeCss(width?: string, height?: string, autoSize = false): string {
  const host: string[] = [];
  if (width) host.push(`width: ${width} !important; max-width: 100%; margin-inline: auto;`);
  if (height) host.push(`height: ${height} !important; min-height: ${MIN_HEIGHT_PX}px;`);
  const rules = host.length ? [`:host { ${host.join(' ')} }`] : [];
  const flow: string[] = [];
  if (width || autoSize) flow.push('max-width: none;');
  if (autoSize && !height) flow.push(`max-height: max(${MIN_HEIGHT_PX}px, calc(100vh - ${SCREEN_RESERVE_PX}px));`);
  if (flow.length) rules.push(`.flow { ${flow.join(' ')} }`);
  return rules.join('\n');
}
