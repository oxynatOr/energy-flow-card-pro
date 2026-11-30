import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig, type CardConfig } from '../src/config/CardConfig';
import { deviceCategory, fieldUnit, deviceTree, hasSingleFeed, setFeed } from '../src/helpers/editorConfig';

const config = (): CardConfig => ({
  type: 'custom:energy-flow-card-pro',
  nodes: [
    { id: 'grid', name: 'Grid', type: 'grid' },
    { id: 'pv', name: 'PV', type: 'solar' },
    { id: 'lamp', name: 'Lamp', type: 'consumer' },
    { id: 'room', name: 'Room', type: 'consumer' },
    { id: 'pc', name: 'PC', type: 'consumer' },
  ],
  connections: [
    { from: 'grid', to: 'home' }, { from: 'pv', to: 'home' },
    { from: 'home', to: 'lamp' }, { from: 'home', to: 'room' }, { from: 'home', to: 'pc' },
  ],
});

const feeds = (cfg: CardConfig, to: string) => cfg.connections!.filter((c) => c.to === to).map((c) => c.from);

test('giving a device a new parent removes its old feed', () => {
  const cfg = config();
  const lamp = cfg.nodes![2]!;
  setFeed(cfg, normalizeConfig(cfg, 'en'), lamp, 'room');
  assert.deepEqual(feeds(cfg, 'lamp'), ['room']);
  assert.equal(lamp.connected_to, 'room');
  setFeed(cfg, normalizeConfig(cfg, 'en'), lamp, 'home');
  assert.deepEqual(feeds(cfg, 'lamp'), ['home']);
  assert.equal(lamp.connected_to, undefined);
});

test('an existing double feed is cleaned up for that device only', () => {
  const cfg = config();
  cfg.connections!.push({ from: 'room', to: 'lamp' }, { from: 'room', to: 'pc' });
  setFeed(cfg, normalizeConfig(cfg, 'en'), cfg.nodes![2]!, 'room');
  assert.deepEqual(feeds(cfg, 'lamp'), ['room']);
  assert.deepEqual(feeds(cfg, 'pc'), ['home', 'room']);
});

test('without a connection list only connected_to changes', () => {
  const cfg = config();
  delete cfg.connections;
  setFeed(cfg, normalizeConfig(cfg, 'en'), cfg.nodes![2]!, 'room');
  assert.equal(cfg.connections, undefined);
  assert.equal(cfg.nodes![2]!.connected_to, 'room');
});

test('only plain consumers have a single feed', () => {
  assert.equal(hasSingleFeed('consumer'), true);
  assert.equal(hasSingleFeed('ev_charger'), true);
  for (const type of ['backup', 'grid', 'solar', 'battery'] as const) assert.equal(hasSingleFeed(type), false, type);
});

test('devices are sorted into categories, children behind their parent', () => {
  assert.deepEqual(['grid', 'battery', 'solar', 'generator', 'gas', 'consumer', 'backup'].map((t) => deviceCategory(t)),
    ['grid', 'battery', 'sources', 'sources', 'gas', 'consumers', 'consumers']);
  const cfg = config();
  const resolved = (() => { cfg.nodes![2]!.connected_to = 'room'; delete cfg.connections; return normalizeConfig(cfg, 'en'); })();
  const consumers = cfg.nodes!.filter((n) => n.type === 'consumer');
  assert.deepEqual(deviceTree(consumers, resolved).map((e) => [e.node.id, e.depth]), [['room', 0], ['lamp', 1], ['pc', 0]]);
  // A configuration with errors still lists every device.
  assert.deepEqual(deviceTree(consumers, undefined).map((e) => e.node.id), ['lamp', 'room', 'pc']);
});

test('voltage and current fields name their unit', () => {
  assert.equal(fieldUnit('voltage_entity'), 'V');
  assert.equal(fieldUnit('phase_l2_voltage_entity'), 'V');
  assert.equal(fieldUnit('current_entity'), 'A');
  assert.equal(fieldUnit('phase_l3_current_entity'), 'A');
  assert.equal(fieldUnit('soc_entity'), undefined);
});
