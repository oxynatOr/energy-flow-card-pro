import type { HistoryPoint } from './historyHelper';

/** Kinds of events that can be marked on the history bar. */
export const EVENT_KINDS = ['solar_peak', 'battery', 'grid_flip', 'load_high'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** What the area behind the slider draws: one of these shortcuts or the id of a device. */
export const SERIES_SHORTCUTS = ['home', 'grid', 'solar', 'battery'] as const;

export const PLAY_SPEEDS = [2, 5, 10, 20] as const;
export const DEFAULT_SECONDS_PER_HOUR = 5;

export const BAR_STYLES = ['full', 'compact', 'minimal'] as const;
export type BarStyle = (typeof BAR_STYLES)[number];
export const HISTORY_HOUR_CHOICES = [24, 48, 72, 168] as const;
export const DEFAULT_HISTORY_HOURS = 24;

export interface HistoryBarConfig {
  series: string;
  events: EventKind[];
  secondsPerHour: number;
  /** How far back the history reaches (also used by the popup graphs). */
  hours: number;
  style: BarStyle;
  /** Height of the graph in px; undefined = the default of the style. */
  height?: number;
}

export function isBarStyle(value: unknown): value is BarStyle {
  return typeof value === 'string' && (BAR_STYLES as readonly string[]).includes(value);
}

/** Whole hours between 1 and 7 days. */
export function clampHours(value: number): number {
  return Math.min(168, Math.max(1, Math.round(value)));
}

/** About 15 minutes per point, but never more than 336 points (30 minutes at 7 days). */
export function historyBuckets(hours: number): number {
  return Math.min(336, Math.max(96, Math.round(hours * 4)));
}

export interface BarEvent {
  t: number;
  kind: EventKind;
  /** Which variant of the kind: "full"/"empty" for the battery, "import"/"export" for the grid. */
  variant?: 'full' | 'empty' | 'import' | 'export';
  /** Value in W for the solar peak and the home load; the state of charge (%) for the battery. */
  value?: number;
}

export function isEventKind(value: unknown): value is EventKind {
  return typeof value === 'string' && (EVENT_KINDS as readonly string[]).includes(value);
}

/** Playback speed in seconds of real time per hour on the axis, kept within a sensible range. */
export function clampSecondsPerHour(value: number): number {
  return Math.min(120, Math.max(0.5, value));
}

/** Sums series that share the same timeline (the card builds all of them from one list of timestamps). */
export function sumSeries(series: readonly (readonly HistoryPoint[])[]): HistoryPoint[] {
  const usable = series.filter((points) => points.length > 0);
  if (usable.length === 0) return [];
  const totals = new Map<number, number>();
  for (const points of usable) for (const p of points) totals.set(p.t, (totals.get(p.t) ?? 0) + p.v);
  return [...totals].sort((a, b) => a[0] - b[0]).map(([t, v]) => ({ t, v }));
}

export interface EventInput {
  solar?: readonly HistoryPoint[];
  /** Grid power: positive = import, negative = export. */
  grid?: readonly HistoryPoint[];
  home?: readonly HistoryPoint[];
  /** State of charge in percent. */
  soc?: readonly HistoryPoint[];
  /** Home load above which `load_high` is marked; no limit, no events. */
  loadLimit?: number;
  /** Below this the solar peak is not worth marking. */
  minSolarPeak?: number;
}

const MAX_PER_KIND = 5;
const FLIP_DEADBAND_W = 50;

/** Derives events from the history that is already loaded; no extra requests. Sorted by time. */
export function detectEvents(input: EventInput, kinds: readonly EventKind[]): BarEvent[] {
  const events: BarEvent[] = [];
  const wanted = new Set(kinds);

  if (wanted.has('solar_peak') && input.solar?.length) {
    let peak = input.solar[0]!;
    for (const p of input.solar) if (p.v > peak.v) peak = p;
    if (peak.v >= (input.minSolarPeak ?? 100)) events.push({ t: peak.t, kind: 'solar_peak', value: peak.v });
  }

  if (wanted.has('battery') && input.soc?.length) {
    // The first time the battery gets full and the first time it gets (almost) empty.
    const full = input.soc.find((p) => p.v >= 99.5);
    const empty = input.soc.find((p) => p.v <= 5);
    if (full) events.push({ t: full.t, kind: 'battery', variant: 'full', value: full.v });
    if (empty) events.push({ t: empty.t, kind: 'battery', variant: 'empty', value: empty.v });
  }

  if (wanted.has('grid_flip') && input.grid?.length) {
    let mode: 'import' | 'export' | undefined;
    const flips: BarEvent[] = [];
    for (const p of input.grid) {
      const next = p.v > FLIP_DEADBAND_W ? 'import' : p.v < -FLIP_DEADBAND_W ? 'export' : mode;
      if (next && next !== mode) {
        if (mode) flips.push({ t: p.t, kind: 'grid_flip', variant: next, value: p.v });
        mode = next;
      }
    }
    events.push(...flips.slice(0, MAX_PER_KIND));
  }

  if (wanted.has('load_high') && input.home?.length && input.loadLimit && input.loadLimit > 0) {
    let above = false;
    const crossings: BarEvent[] = [];
    for (const p of input.home) {
      if (p.v > input.loadLimit && !above) crossings.push({ t: p.t, kind: 'load_high', value: p.v });
      above = p.v > input.loadLimit;
    }
    events.push(...crossings.slice(0, MAX_PER_KIND));
  }

  return events.sort((a, b) => a.t - b.t);
}

/** Moves a playback position forward: `deltaMs` of real time at `secondsPerHour` seconds per hour on the axis. */
export function advanceReplay(current: number, deltaMs: number, secondsPerHour: number, end: number): { t: number; finished: boolean } {
  const factor = 3_600 / clampSecondsPerHour(secondsPerHour);
  const next = current + deltaMs * factor;
  return next >= end ? { t: end, finished: true } : { t: next, finished: false };
}

export interface AreaShape {
  /** Closed polygon for the fill, in a 0..100 by 0..100 box (y grows downward). */
  fill: string;
  /** Open line for the outline. */
  line: string;
  /** Vertical position of the zero line in percent, or undefined if the series never goes below zero. */
  zeroY?: number;
  min: number;
  max: number;
  /** Position in percent (0 = top) of a value. */
  y(value: number): number;
}

/** Turns a series into SVG path data. The scale runs from 0 (or the lowest value) to the highest value. */
export function areaShape(points: readonly HistoryPoint[], start: number, end: number): AreaShape | undefined {
  if (points.length < 2 || end <= start) return undefined;
  const min = Math.min(0, ...points.map((p) => p.v));
  const max = Math.max(0, ...points.map((p) => p.v));
  const span = max - min || 1;
  const y = (value: number) => 100 - ((value - min) / span) * 100;
  const x = (t: number) => Math.max(0, Math.min(100, ((t - start) / (end - start)) * 100));
  const coords = points.map((p) => `${x(p.t).toFixed(2)} ${y(p.v).toFixed(2)}`);
  const baseline = y(0).toFixed(2);
  const first = x(points[0]!.t).toFixed(2);
  const last = x(points[points.length - 1]!.t).toFixed(2);
  return {
    fill: `M${first} ${baseline} L${coords.join(' L')} L${last} ${baseline}Z`,
    line: `M${coords.join(' L')}`,
    zeroY: min < 0 ? y(0) : undefined,
    min,
    max,
    y,
  };
}

/** Local `YYYY-MM-DDTHH:mm`, the format of an `<input type="datetime-local">`. */
export function toLocalInputValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Parses the value of a datetime-local input; undefined when empty or invalid. */
export function fromLocalInputValue(value: string): number | undefined {
  if (!value) return undefined;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : undefined;
}

/** Keeps a timestamp inside the window the history covers. */
export function clampToRange(ms: number, range: { start: number; end: number }): number {
  return Math.min(range.end, Math.max(range.start, ms));
}
