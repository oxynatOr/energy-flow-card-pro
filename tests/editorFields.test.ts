import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatSumPower, modeStates, powerWatts } from '../src/helpers/editorConfig';

test('mode icon rows cover the entity options, the current state and configured states', () => {
  assert.deepEqual(modeStates({ state: 'b', attributes: { options: ['a', 'b'] } }, { old: 'mdi:lock' }), ['a', 'b', 'old']);
  assert.deepEqual(modeStates({ state: 'keep', attributes: {} }, undefined), ['keep']);
  assert.deepEqual(modeStates({ state: 'unavailable', attributes: {} }, { a: 'mdi:lock' }), ['a']);
  assert.deepEqual(modeStates(undefined, undefined), []);
});

test('power sums for the device list understand W, kW and MW and ignore other units', () => {
  assert.equal(powerWatts({ state: '141', attributes: { unit_of_measurement: 'W' } }), 141);
  assert.equal(powerWatts({ state: '1.5', attributes: { unit_of_measurement: 'kW' } }), 1500);
  assert.equal(powerWatts({ state: '2', attributes: { unit_of_measurement: 'MW' } }), 2_000_000);
  assert.equal(powerWatts({ state: '5', attributes: { unit_of_measurement: '%' } }), undefined);
  assert.equal(powerWatts({ state: 'unavailable', attributes: { unit_of_measurement: 'W' } }), undefined);
  assert.equal(powerWatts(undefined), undefined);
  assert.equal(formatSumPower(468.4), '468 W');
  assert.equal(formatSumPower(1234, 'de'), '1,2 kW');
  assert.equal(formatSumPower(-2500, 'en'), '-2.5 kW');
});
