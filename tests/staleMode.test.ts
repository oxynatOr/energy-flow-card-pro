import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigError, normalizeConfig } from '../src/config/CardConfig';
import { computeDiagnostics, type DiagnosticOptions } from '../src/helpers/diagnosticsHelper';
import { entityStateText } from '../src/helpers/entityState';
import { advancedFieldsFor } from '../src/models/Node';
import type { Hass } from '../src/types/hass';

const NOW = Date.parse('2026-06-01T12:00:00Z');
const entity = (state: string, minutesAgo = 120) => ({ state, attributes: {}, last_updated: new Date(NOW - minutesAgo * 60_000).toISOString() });

function staleNodes(states: Hass['states'], options: DiagnosticOptions = {}): string[] {
  const cfg = normalizeConfig({ nodes: [
    { id: 'pv', name: 'PV', type: 'solar', power_entity: 'sensor.pv' },
    { id: 'pc', name: 'PC', type: 'consumer', power_entity: 'sensor.pc' },
  ] }, 'en');
  const report = computeDiagnostics(cfg.nodes, cfg.connections, new Map(), new Map(), { states }, options, NOW);
  return [...report.byNode].filter(([, items]) => items.some((i) => i.code === 'sensor_stale')).map(([id]) => id).sort();
}

test('an unchanged value of 0 W is not stale', () => {
  assert.deepEqual(staleNodes({ 'sensor.pv': entity('0'), 'sensor.pc': entity('0.0') }), []);
  assert.deepEqual(staleNodes({ 'sensor.pv': entity('5'), 'sensor.pc': entity('5') }), ['pc', 'pv']);
});

test('solar is not stale after sunset, other devices still are', () => {
  const states = { 'sensor.pv': entity('3'), 'sensor.pc': entity('3') };
  assert.deepEqual(staleNodes({ ...states, 'sun.sun': entity('below_horizon') }), ['pc']);
  assert.deepEqual(staleNodes({ ...states, 'sun.sun': entity('above_horizon') }), ['pc', 'pv']);
});

test('stale_minutes changes the limit and 0 switches the warning off', () => {
  const states = { 'sensor.pv': entity('5', 30), 'sensor.pc': entity('5', 30) };
  assert.deepEqual(staleNodes(states, { staleMinutes: 60 }), []);
  assert.deepEqual(staleNodes(states, { staleMinutes: 0 }), []);
  assert.equal(normalizeConfig({ demo: true }, 'en').staleMinutes, undefined);
  assert.equal(normalizeConfig({ demo: true, stale_minutes: 0 }, 'en').staleMinutes, 0);
  assert.equal(normalizeConfig({ demo: true, stale_minutes: 45 }, 'en').staleMinutes, 45);
  assert.throws(() => normalizeConfig({ demo: true, stale_minutes: -1 }, 'en'), ConfigError);
});

test('battery has a mode entity, shown as the translated state', () => {
  assert.ok(advancedFieldsFor('battery').includes('mode_entity'));
  const states = { 'sensor.mode': entity('optimized'), 'sensor.gone': entity('unavailable') };
  assert.equal(entityStateText({ states }, 'sensor.mode'), 'optimized');
  assert.equal(entityStateText({ states, formatEntityState: () => 'Optimiert' }, 'sensor.mode'), 'Optimiert');
  assert.equal(entityStateText({ states }, 'sensor.gone'), undefined);
  assert.equal(entityStateText({ states }, 'sensor.none'), undefined);
  assert.equal(entityStateText(undefined, 'sensor.mode'), undefined);
});
