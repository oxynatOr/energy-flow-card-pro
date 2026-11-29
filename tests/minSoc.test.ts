import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig } from '../src/config/CardConfig';
import { readNode } from '../src/helpers/flowHelper';
import { advancedFieldsFor } from '../src/models/Node';
import type { Hass } from '../src/types/hass';

const state = (value: string) => ({ state: value, attributes: {} });

function minutes(limit: string | undefined, fixed?: number): number | undefined {
  const cfg = normalizeConfig({ nodes: [{
    id: 'b', name: 'B', type: 'battery', power_entity: 'sensor.p', soc_entity: 'sensor.soc', capacity_kwh: 10,
    min_soc_entity: 'number.min', ...(fixed === undefined ? {} : { min_soc: fixed }),
  }] }, 'en');
  const states: Hass['states'] = { 'sensor.p': state('1000'), 'sensor.soc': state('80') };
  if (limit !== undefined) states['number.min'] = state(limit);
  return readNode(cfg.nodes.find((n) => n.id === 'b')!, { states }).minutesToTarget;
}

test('min_soc_entity limits the time to empty and wins over min_soc', () => {
  assert.ok(advancedFieldsFor('battery').includes('min_soc_entity'));
  assert.equal(minutes('50'), 180);
  assert.equal(minutes('50', 10), 180);
});

test('an unusable min_soc_entity falls back to min_soc, then to 0', () => {
  assert.equal(minutes('unavailable', 20), 360);
  assert.equal(minutes(undefined, 20), 360);
  assert.equal(minutes(undefined), 480);
});
