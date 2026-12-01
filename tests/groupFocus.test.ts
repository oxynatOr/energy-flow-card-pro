import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig } from '../src/config/CardConfig';
import { computeFlows, type NodeReading } from '../src/helpers/flowHelper';
import { buildDisplayGraph, expandGroup } from '../src/helpers/groupHelper';
import { buildMobileFocusGraph, isExpandable } from '../src/helpers/mobileFocusHelper';
import { EntityStatus } from '../src/types/EntityStatus';

function setup(type: 'solar' | 'consumer') {
  const cfg = normalizeConfig({
    nodes: [{ id: 'a', name: 'A', type }, { id: 'b', name: 'B', type }],
    groups: [{ id: 'g', name: 'G', display: 'grouped', members: ['a', 'b'] }],
  }, 'en');
  const display = buildDisplayGraph(cfg);
  return { cfg, display, group: display.groupNodes.get('group_g')! };
}

const reading = (watts: number): NodeReading => ({ status: EntityStatus.Valid, watts, charging: false });

for (const type of ['solar', 'consumer'] as const) {
  test(`a grouped ${type} node can be opened to show its members with their own flow`, () => {
    const { cfg, display, group } = setup(type);
    assert.equal(isExpandable(group.id, display.nodes, display.connections), true);
    assert.deepEqual(buildMobileFocusGraph(display.nodes, display.connections).nodes.map((n) => n.id).sort(), ['group_g', 'home']);

    const open = expandGroup(display, group, cfg.nodes);
    const focus = buildMobileFocusGraph(open.nodes, open.connections, group.id);
    assert.deepEqual(focus.nodes.map((n) => n.id).sort(), ['a', 'b', 'group_g']);
    assert.equal(focus.connections.length, 2);
    assert.equal(focus.parentId === undefined || focus.parentId === 'home', true);

    const flows = computeFlows(open.nodes, focus.connections, new Map([['a', reading(100)], ['b', reading(40)], ['group_g', reading(140)]]), undefined);
    assert.deepEqual(focus.connections.map((c) => Math.abs(flows.get(c.id)!)).sort((x, y) => x - y), [40, 100]);
  });
}

test('opening a group leaves the original graph untouched', () => {
  const { cfg, display, group } = setup('solar');
  const before = display.nodes.length;
  expandGroup(display, group, cfg.nodes);
  assert.equal(display.nodes.length, before);
});
