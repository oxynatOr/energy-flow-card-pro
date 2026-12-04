import { setAttr, setText, svg } from './dom';

/** One device in the Sankey view. `type` picks its color (the `type-*` classes of the card). */
export interface SankeyNodeIn {
  id: string;
  name: string;
  type: string;
}

/** Energy flowing from one node to another, in W. Only positive values are drawn. */
export interface SankeyEdgeIn {
  from: string;
  to: string;
  value: number;
}

export interface SankeyBox {
  id: string;
  name: string;
  type: string;
  layer: number;
  column: number;
  x: number;
  y: number;
  h: number;
  /** Total power through the box, in W. */
  value: number;
  /** Several small devices of one parent, merged. Not clickable. */
  other: boolean;
  /** Two lines (name and value), one line, or none when the boxes are too close together. */
  label: 'two' | 'one' | 'none';
  /** Where the label goes: left of the first column, right of the last one, above the bars in between. */
  side: 'left' | 'right' | 'above';
}

export interface SankeyLink {
  from: string;
  to: string;
  fromType: string;
  toType: string;
  /** Color of a solid ribbon: the device side, not the home. */
  colorType: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  h: number;
  value: number;
}

export interface SankeyLayout {
  width: number;
  height: number;
  barWidth: number;
  leftLabel: number;
  labelWidth: number;
  boxes: SankeyBox[];
  links: SankeyLink[];
}

export interface SankeyOptions {
  homeId: string;
  width: number;
  height: number;
  /** Space right of the last column, for its labels. */
  labelWidth: number;
  /** Space left of the first column, for its labels. */
  leftLabel?: number;
  /** The height follows the number of boxes between this and `height`. */
  minHeight?: number;
  /** Name of the merged box for small devices. */
  otherLabel: string;
  /** Leaf devices below this share of the home power are merged (when there are at least two under one parent). */
  minShare?: number;
  barWidth?: number;
  gap?: number;
}

const MIN_FLOW_W = 0.5;

/**
 * Lays the flows out as a Sankey diagram: columns by distance from the home (sources on the left,
 * devices on the right), box heights in proportion to the power, boxes ordered to keep the ribbons apart.
 * Pure function, so it can be tested without a browser.
 */
export function layoutSankey(nodes: readonly SankeyNodeIn[], edgesIn: readonly SankeyEdgeIn[], options: SankeyOptions): SankeyLayout {
  const { homeId, width, labelWidth } = options;
  const leftLabel = options.leftLabel ?? 96;
  const barWidth = options.barWidth ?? 12;
  const gap = options.gap ?? 16;
  const info = new Map(nodes.map((n) => [n.id, { ...n, other: false }]));
  let edges = edgesIn.filter((e) => e.value > MIN_FLOW_W && info.has(e.from) && info.has(e.to) && e.from !== e.to).map((e) => ({ ...e }));

  // Merge small leaf devices of the same parent into one box.
  const minShare = options.minShare ?? 0.03;
  const homeTotal = edges.filter((e) => e.from === homeId).reduce((s, e) => s + e.value, 0) || edges.filter((e) => e.to === homeId).reduce((s, e) => s + e.value, 0);
  if (homeTotal > 0 && minShare > 0) {
    const hasOut = new Set(edges.map((e) => e.from));
    const smallByParent = new Map<string, typeof edges>();
    for (const e of edges) {
      if (e.to === homeId || hasOut.has(e.to) || e.value >= homeTotal * minShare) continue;
      smallByParent.set(e.from, [...(smallByParent.get(e.from) ?? []), e]);
    }
    for (const [parent, list] of smallByParent) {
      if (list.length < 2) continue;
      const id = `${parent}::other`;
      info.set(id, { id, name: options.otherLabel, type: 'consumer', other: true });
      edges = edges.filter((e) => !list.includes(e));
      edges.push({ from: parent, to: id, value: list.reduce((s, e) => s + e.value, 0) });
    }
  }

  // Columns: the home is 0, what feeds a node is one to the left, what it feeds one to the right.
  const layer = new Map<string, number>([[homeId, 0]]);
  const queue = [homeId];
  while (queue.length) {
    const id = queue.shift()!;
    const l = layer.get(id)!;
    for (const e of edges) {
      if (e.from === id && !layer.has(e.to)) { layer.set(e.to, l + 1); queue.push(e.to); }
      if (e.to === id && !layer.has(e.from)) { layer.set(e.from, l - 1); queue.push(e.from); }
    }
  }
  edges = edges.filter((e) => layer.has(e.from) && layer.has(e.to) && layer.get(e.from)! < layer.get(e.to)!);

  const inSum = new Map<string, number>();
  const outSum = new Map<string, number>();
  for (const e of edges) {
    outSum.set(e.from, (outSum.get(e.from) ?? 0) + e.value);
    inSum.set(e.to, (inSum.get(e.to) ?? 0) + e.value);
  }
  const ids = [...layer.keys()].filter((id) => (inSum.get(id) ?? 0) + (outSum.get(id) ?? 0) > 0 || id === homeId);
  const value = (id: string) => Math.max(inSum.get(id) ?? 0, outSum.get(id) ?? 0);

  const layers = [...new Set(ids.map((id) => layer.get(id)!))].sort((a, b) => a - b);
  const columns = layers.map((l) => ids.filter((id) => layer.get(id) === l));
  const order = new Map(nodes.map((n, i) => [n.id, i]));
  for (const column of columns) column.sort((a, b) => (order.get(a) ?? 1e6) - (order.get(b) ?? 1e6) || a.localeCompare(b));

  // Where each label goes: left of the first column, right of the last, above the bars that have ribbons
  // leaving to the right, and right of the other bars in between.
  const sideOf = (index: number, id: string): SankeyBox['side'] => {
    const first = index === 0 && layer.get(columns[0]![0]!) !== 0;
    const last = index === columns.length - 1 && columns.length > 1;
    return first ? 'left' : last ? 'right' : (outSum.get(id) ?? 0) > 0 ? 'above' : 'right';
  };
  const SLOT = 28;
  const PAD = 15;
  const sides = new Map<string, SankeyBox['side']>();
  columns.forEach((column, index) => { for (const id of column) sides.set(id, sideOf(index, id)); });
  // A box is given room for its label: a free line above it, or at least two lines of height.
  const padOf = (id: string) => (sides.get(id) === 'above' ? PAD : 0);
  const blockOf = (id: string, h: number) => padOf(id) + (sides.get(id) === 'above' ? h : Math.max(h, SLOT));

  const maxCount = Math.max(1, ...columns.map((c) => c.length));
  const height = Math.round(Math.min(options.height, Math.max(options.minHeight ?? 260, 56 + maxCount * (SLOT + gap))));
  const top = 30;
  const bottom = height - 14;
  const available = bottom - top;
  let scale = Infinity;
  for (const column of columns) {
    const sum = column.reduce((acc, id) => acc + value(id), 0);
    if (sum > 0) scale = Math.min(scale, (available - gap * (column.length - 1)) / sum);
  }
  if (!Number.isFinite(scale) || scale <= 0) scale = 0.01;
  const heightOf = (id: string) => Math.max(3, value(id) * scale);
  const columnExtent = () => Math.max(...columns.map((column) => column.reduce((acc, id) => acc + blockOf(id, heightOf(id)), 0) + gap * (column.length - 1)));
  for (let i = 0; i < 40 && columnExtent() > available; i++) scale *= 0.93;

  const left = leftLabel;
  const span = Math.max(1, width - left - labelWidth - barWidth);
  const xOf = (index: number) => (columns.length === 1 ? left + span / 2 : left + (span * index) / (columns.length - 1));

  const pos = new Map<string, { y: number; h: number; column: number }>();
  columns.forEach((column, index) => {
    const total = column.reduce((acc, id) => acc + blockOf(id, heightOf(id)), 0) + gap * (column.length - 1);
    let y = top + (available - total) / 2;
    for (const id of column) {
      pos.set(id, { y: y + padOf(id), h: heightOf(id), column: index });
      y += blockOf(id, heightOf(id)) + gap;
    }
  });

  // Pull each box towards the boxes it is connected to, then push overlaps apart again.
  const center = (id: string) => pos.get(id)!.y + pos.get(id)!.h / 2;
  const relax = (index: number, towards: number) => {
    const column = columns[index]!;
    const wanted = new Map<string, number>();
    for (const id of column) {
      let weight = 0;
      let sum = 0;
      for (const e of edges) {
        const other = e.from === id ? e.to : e.to === id ? e.from : undefined;
        if (other === undefined || pos.get(other)!.column !== towards) continue;
        weight += e.value;
        sum += center(other) * e.value;
      }
      wanted.set(id, weight > 0 ? sum / weight : center(id));
    }
    const sorted = [...column].sort((a, b) => wanted.get(a)! - wanted.get(b)!);
    columns[index] = sorted;
    // p.y is the top of the bar; its block starts `pad` higher and is `block` tall.
    let cursor = top;
    for (const id of sorted) {
      const p = pos.get(id)!;
      p.y = Math.max(cursor + padOf(id), wanted.get(id)! - p.h / 2);
      cursor = p.y - padOf(id) + blockOf(id, p.h) + gap;
    }
    let limit = bottom;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const id = sorted[i]!;
      const p = pos.get(id)!;
      p.y = Math.min(p.y, limit - blockOf(id, p.h) + padOf(id));
      limit = p.y - padOf(id) - gap;
    }
    let floor = top;
    for (const id of sorted) {
      const p = pos.get(id)!;
      p.y = Math.max(p.y, floor + padOf(id));
      floor = p.y - padOf(id) + blockOf(id, p.h) + gap;
    }
  };
  const homeColumn = pos.get(homeId)?.column ?? 0;
  for (let iteration = 0; iteration < 6; iteration++) {
    for (let i = homeColumn - 1; i >= 0; i--) relax(i, i + 1);
    for (let i = homeColumn + 1; i < columns.length; i++) relax(i, i - 1);
  }

  const boxes: SankeyBox[] = [];
  for (const column of columns) {
    for (const id of column) {
      const p = pos.get(id)!;
      const n = info.get(id)!;
      const side = sides.get(id)!;
      // There is room for every label; only a very crowded column can still run out of it.
      boxes.push({ id, name: n.name, type: n.type, layer: layer.get(id)!, column: p.column, x: xOf(p.column), y: p.y, h: p.h, value: value(id), other: n.other, label: side === 'above' ? 'one' : 'two', side });
    }
  }

  // Ribbons: leave a box at the height of the place they are going to.
  const links: SankeyLink[] = [];
  const outOffset = new Map<string, number>();
  const inOffset = new Map<string, number>();
  const byTarget = [...edges].sort((a, b) => center(a.to) - center(b.to));
  for (const e of byTarget) {
    const y0 = pos.get(e.from)!.y + (outOffset.get(e.from) ?? 0);
    outOffset.set(e.from, (outOffset.get(e.from) ?? 0) + e.value * scale);
    links.push({ from: e.from, to: e.to, fromType: info.get(e.from)!.type, toType: info.get(e.to)!.type, colorType: e.from === homeId ? info.get(e.to)!.type : info.get(e.from)!.type, x0: 0, x1: 0, y0, y1: 0, h: e.value * scale, value: e.value });
  }
  const bySource = [...links].sort((a, b) => center(a.from) - center(b.from));
  for (const link of bySource) {
    link.y1 = pos.get(link.to)!.y + (inOffset.get(link.to) ?? 0);
    inOffset.set(link.to, (inOffset.get(link.to) ?? 0) + link.h);
    link.x0 = xOf(pos.get(link.from)!.column) + barWidth;
    link.x1 = xOf(pos.get(link.to)!.column);
  }
  return { width, height, barWidth, leftLabel, labelWidth, boxes, links };
}

export interface SankeyDrawOptions {
  formatValue: (watts: number) => string;
  onOpen: (id: string) => void;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Draws a layout into an `<svg>` (replaces what was there). */
export function drawSankey(root: SVGSVGElement, layout: SankeyLayout, options: SankeyDrawOptions): void {
  root.replaceChildren();
  root.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
  const defs = svg('defs');
  const linkLayer = svg('g', { class: 'sk-links' });
  const boxLayer = svg('g', { class: 'sk-boxes' });
  root.append(defs, linkLayer, boxLayer);

  for (const link of layout.links) {
    const mid = (link.x0 + link.x1) / 2;
    const d = `M${link.x0} ${link.y0} C${mid} ${link.y0} ${mid} ${link.y1} ${link.x1} ${link.y1} L${link.x1} ${link.y1 + link.h} C${mid} ${link.y1 + link.h} ${mid} ${link.y0 + link.h} ${link.x0} ${link.y0 + link.h}Z`;
    linkLayer.append(svg('path', { class: `sk-link type-${link.colorType}`, d }));
  }

  for (const box of layout.boxes) {
    const g = svg('g', { class: `sk-box type-${box.type}${box.other ? ' other' : ''}`, 'data-node': box.id });
    const bar = svg('rect', { class: 'sk-bar', x: String(box.x), y: String(box.y), width: String(layout.barWidth), height: String(box.h), rx: '0' });
    g.append(bar);
    const text = `${box.name} ${options.formatValue(box.value)}`;
    g.append(svg('title', {}, text));
    if (box.label !== 'none') {
      const mid = box.y + box.h / 2;
      const left = box.side === 'left';
      const above = box.side === 'above';
      const x = above ? box.x : left ? box.x - 6 : box.x + layout.barWidth + 6;
      const anchor = left ? 'end' : 'start';
      const two = box.label === 'two';
      const y = above ? box.y - 4 : two ? mid - 1 : mid + 4;
      const name = svg('text', { class: 'sk-name', x: String(x), y: String(y), 'text-anchor': anchor });
      const room = box.side === 'left' ? layout.leftLabel - 10 : box.side === 'right' ? layout.labelWidth - 12 : 200;
      setText(name, truncate(box.name, Math.max(6, Math.floor(room / 7.2))));
      if (two) {
        const value = svg('text', { class: 'sk-value', x: String(x), y: String(mid + 12), 'text-anchor': anchor });
        setText(value, options.formatValue(box.value));
        g.append(name, value);
      } else {
        name.append(svg('tspan', { class: 'sk-inline', dx: '6' }, options.formatValue(box.value)));
        g.append(name);
      }
    }
    if (!box.other) {
      setAttr(g, 'role', 'button');
      setAttr(g, 'tabindex', '0');
      setAttr(g, 'aria-label', `${box.name} ${options.formatValue(box.value)}`);
      g.addEventListener('click', () => options.onOpen(box.id));
      g.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); options.onOpen(box.id); }
      });
    }
    boxLayer.append(g);
  }
}
