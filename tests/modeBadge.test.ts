import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigError, normalizeConfig } from '../src/config/CardConfig';
import { DEFAULT_MODE_ICON, modeBadge } from '../src/helpers/entityState';
import type { Hass } from '../src/types/hass';

const hass = (state: string, translated?: string): Hass => ({
  states: { 'sensor.mode': { state, attributes: {} } },
  ...(translated ? { formatEntityState: () => translated } : {}),
});

test('the mode badge picks the icon by raw or translated state', () => {
  assert.deepEqual(modeBadge(hass('External control'), 'sensor.mode', { 'External control': 'mdi:remote' }), { icon: 'mdi:remote', text: 'External control' });
  assert.deepEqual(modeBadge(hass('keep', 'Geladen halten'), 'sensor.mode', { 'Geladen halten': 'mdi:lock' }), { icon: 'mdi:lock', text: 'Geladen halten' });
  assert.equal(modeBadge(hass('other'), 'sensor.mode', { keep: 'mdi:lock' })?.icon, DEFAULT_MODE_ICON);
  assert.equal(modeBadge(hass('toString'), 'sensor.mode', {})?.icon, DEFAULT_MODE_ICON);
  assert.equal(modeBadge(hass('unavailable'), 'sensor.mode'), undefined);
});

test('mode_icons must be a mapping', () => {
  const node = (mode_icons: unknown) => ({ nodes: [{ name: 'B', type: 'battery', power_entity: 'sensor.b', mode_icons }] });
  assert.doesNotThrow(() => normalizeConfig(node({ a: 'mdi:lock' }), 'en'));
  assert.throws(() => normalizeConfig(node('mdi:lock'), 'en'), ConfigError);
  assert.throws(() => normalizeConfig(node({ a: 5 }), 'en'), ConfigError);
});
