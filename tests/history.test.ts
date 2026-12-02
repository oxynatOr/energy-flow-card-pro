import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bucketize, fetchHistory, fetchHistoryBatch, fetchSeriesBatch, unitFactor } from '../src/helpers/historyHelper';
import type { Hass } from '../src/types/hass';

describe('history helper', () => {
  it('vraagt compacte significante geschiedenis op', async () => {
    let requested = '';
    const hass: Hass = {
      states: {},
      callApi: async (_method, path) => {
        requested = path;
        return [[{ entity_id: 'sensor.test_power', state: '1', last_changed: '2026-09-19T12:00:00Z' }]] as never;
      },
    };
    await fetchHistory(hass, 'sensor.test_power', 24, 1000, false, Date.parse('2026-09-19T20:00:00Z'));
    assert.match(requested, /minimal_response/);
    assert.match(requested, /no_attributes/);
    assert.match(requested, /significant_changes_only/);
    assert.match(requested, /filter_entity_id=sensor.test_power/);
  });

  it('haalt meerdere sensoren in één request op en rekent eenheden naar W', async () => {
    let requested = '';
    const hass: Hass = {
      states: {
        'sensor.grid': { state: '0', attributes: { unit_of_measurement: 'W' } },
        'sensor.pv': { state: '0', attributes: { unit_of_measurement: 'kW' } },
      },
      callApi: async (_method, path) => {
        requested = path;
        return [
          [{ entity_id: 'sensor.grid', state: '500', last_changed: '2026-09-19T12:00:00Z' }],
          [{ entity_id: 'sensor.pv', state: '1.5', last_changed: '2026-09-19T12:00:00Z' }],
        ] as never;
      },
    };
    const out = await fetchHistoryBatch(hass, ['sensor.grid', 'sensor.pv'], 24, Date.parse('2026-09-19T20:00:00Z'));
    assert.match(requested, /sensor.grid%2Csensor.pv/);
    assert.equal(out.get('sensor.grid')?.[0]?.v, 500);
    assert.equal(out.get('sensor.pv')?.[0]?.v, 1500);
  });

  it('bucketizeert naar maximaal het gevraagde aantal punten', () => {
    const points = Array.from({ length: 500 }, (_, i) => ({ t: i * 1000, v: i }));
    const out = bucketize(points, 0, 499_000, 96);
    assert.equal(out.length, 96);
    assert.equal(out.at(-1)?.v, 499);
  });

  it('rekent kW naar W om', () => {
    assert.equal(unitFactor('kW'), 1000);
  });
  it('uses statistics first and the state history only for sensors without statistics', async () => {
    const calls: string[] = [];
    const hass: Hass = {
      states: {
        'sensor.pv': { state: '0', attributes: { unit_of_measurement: 'kW' } },
        'sensor.plain': { state: '0', attributes: { unit_of_measurement: 'W' } },
      },
      callWS: (async (message: Record<string, unknown>) => {
        calls.push(`ws:${String(message.period)}`);
        return { 'sensor.pv': [{ start: 1_000_000, mean: 1.5 }, { start: 1_300_000, mean: 2 }] };
      }) as never,
      callApi: (async (_m: string, path: string) => {
        calls.push(`api:${decodeURIComponent(path.split('filter_entity_id=')[1] ?? '').split('&')[0]}`);
        return [[{ entity_id: 'sensor.plain', state: '7', last_changed: '2026-09-19T12:00:00Z' }]] as never;
      }) as never,
    };
    const out = await fetchSeriesBatch(hass, ['sensor.pv', 'sensor.plain'], 24, Date.parse('2026-09-19T20:00:00Z'));
    assert.deepEqual(calls, ['ws:5minute', 'api:sensor.plain']);
    assert.equal(out.get('sensor.pv')?.[0]?.v, 1500);
    assert.equal(out.get('sensor.plain')?.[0]?.v, 7);
  });

  it('falls back to the state history when statistics are not available', async () => {
    const hass: Hass = {
      states: {},
      callWS: (async () => { throw new Error('unknown command'); }) as never,
      callApi: (async () => [[{ entity_id: 'sensor.a', state: '3', last_changed: '2026-09-19T12:00:00Z' }]]) as never,
    };
    const out = await fetchSeriesBatch(hass, ['sensor.a'], 24, Date.parse('2026-09-19T20:00:00Z'));
    assert.equal(out.get('sensor.a')?.[0]?.v, 3);
  });
});
