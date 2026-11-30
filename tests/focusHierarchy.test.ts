import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig } from '../src/config/CardConfig';
import { buildMobileFocusGraph } from '../src/helpers/mobileFocusHelper';

test('focus_hierarchy is off unless set', () => {
  assert.equal(normalizeConfig({ demo: true }, 'en').focusHierarchy, false);
  assert.equal(normalizeConfig({ demo: true, focus_hierarchy: true }, 'en').focusHierarchy, true);
});

test('the overview hides children until their parent is focused', () => {
  const cfg = normalizeConfig({ nodes: [
    { id: 'room', name: 'Room', type: 'consumer' },
    { id: 'lamp', name: 'Lamp', type: 'consumer', connected_to: 'room' },
  ] }, 'en');
  const ids = (focus?: string) => buildMobileFocusGraph(cfg.nodes, cfg.connections, focus).nodes.map((n) => n.id).sort();
  assert.deepEqual(ids(), ['home', 'room']);
  assert.deepEqual(ids('room'), ['lamp', 'room']);
});
