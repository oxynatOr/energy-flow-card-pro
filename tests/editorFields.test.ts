import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modeStates } from '../src/helpers/editorConfig';

test('mode icon rows cover the entity options, the current state and configured states', () => {
  assert.deepEqual(modeStates({ state: 'b', attributes: { options: ['a', 'b'] } }, { old: 'mdi:lock' }), ['a', 'b', 'old']);
  assert.deepEqual(modeStates({ state: 'keep', attributes: {} }, undefined), ['keep']);
  assert.deepEqual(modeStates({ state: 'unavailable', attributes: {} }, { a: 'mdi:lock' }), ['a']);
  assert.deepEqual(modeStates(undefined, undefined), []);
});
