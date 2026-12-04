import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig } from '../src/config/CardConfig';
import { layoutSankey } from '../src/renderer/SankeyRenderer';

const nodes = [
  { id: 'solar', name: 'Solar', type: 'solar' },
  { id: 'grid', name: 'Grid', type: 'grid' },
  { id: 'home', name: 'Home', type: 'home' },
  { id: 'heater', name: 'Heater', type: 'consumer' },
  { id: 'lamp', name: 'Lamp', type: 'consumer' },
  { id: 'a', name: 'A', type: 'consumer' },
  { id: 'b', name: 'B', type: 'consumer' },
];
const options = { homeId: 'home', width: 680, height: 320, labelWidth: 150, otherLabel: 'Other' };

test('sources sit left of the home and devices right of it', () => {
  const layout = layoutSankey(nodes, [
    { from: 'solar', to: 'home', value: 1500 },
    { from: 'grid', to: 'home', value: 200 },
    { from: 'home', to: 'heater', value: 1000 },
    { from: 'home', to: 'lamp', value: 700 },
  ], options);
  const box = (id: string) => layout.boxes.find((b) => b.id === id)!;
  assert.ok(box('solar').x < box('home').x && box('home').x < box('heater').x);
  assert.equal(box('solar').x, box('grid').x);
  assert.equal(box('home').value, 1700);
  // heights are proportional to the power
  assert.ok(Math.abs(box('solar').h / box('grid').h - 7.5) < 0.01);
  for (const b of layout.boxes) assert.ok(b.y >= 0 && b.y + b.h <= layout.height);
});

test('a feed-in flips the grid to the right side', () => {
  const layout = layoutSankey(nodes, [
    { from: 'solar', to: 'home', value: 3000 },
    { from: 'home', to: 'grid', value: 1200 },
    { from: 'home', to: 'heater', value: 1800 },
  ], options);
  const box = (id: string) => layout.boxes.find((b) => b.id === id)!;
  assert.ok(box('grid').x > box('home').x);
});

test('small devices of one parent are merged and silent ones are left out', () => {
  const layout = layoutSankey(nodes, [
    { from: 'solar', to: 'home', value: 2000 },
    { from: 'home', to: 'heater', value: 1950 },
    { from: 'home', to: 'a', value: 25 },
    { from: 'home', to: 'b', value: 25 },
    { from: 'home', to: 'lamp', value: 0 },
  ], options);
  const ids = layout.boxes.map((b) => b.id);
  assert.ok(ids.includes('home::other'));
  assert.ok(!ids.includes('a') && !ids.includes('b') && !ids.includes('lamp'));
  assert.equal(layout.boxes.find((b) => b.id === 'home::other')?.value, 50);
});

test('ribbons start and end inside their boxes', () => {
  const layout = layoutSankey(nodes, [
    { from: 'solar', to: 'home', value: 1500 },
    { from: 'home', to: 'heater', value: 900 },
    { from: 'home', to: 'lamp', value: 600 },
  ], options);
  for (const link of layout.links) {
    const from = layout.boxes.find((b) => b.id === link.from)!;
    const to = layout.boxes.find((b) => b.id === link.to)!;
    assert.ok(link.y0 >= from.y - 0.01 && link.y0 + link.h <= from.y + from.h + 0.01);
    assert.ok(link.y1 >= to.y - 0.01 && link.y1 + link.h <= to.y + to.h + 0.01);
  }
});

test('the new layout modes are accepted and unknown ones are still refused', () => {
  const base = { type: 'custom:energy-flow-card-pro', demo: true };
  for (const mode of ['arc', 'sankey']) assert.equal(normalizeConfig({ ...base, layout: { mode } }, 'en').layout.mode, mode);
  assert.equal(normalizeConfig({ ...base, layout: { mode: 'live' } }, 'en').layout.mode, 'sankey');
  assert.throws(() => normalizeConfig({ ...base, layout: { mode: 'snake' } }, 'en'));
});
