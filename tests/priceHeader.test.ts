import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig } from '../src/config/CardConfig';

const shown = (raw: Record<string, unknown>) => {
  const cfg = normalizeConfig({ demo: true, ...raw }, 'en');
  return [cfg.showImportPrice, cfg.showExportPrice];
};

test('both header prices are shown unless switched off', () => {
  assert.deepEqual(shown({}), [true, true]);
  assert.deepEqual(shown({ show_import_price: false }), [false, true]);
  assert.deepEqual(shown({ show_export_price: false }), [true, false]);
  assert.deepEqual(shown({ show_import_price: false, show_export_price: false }), [false, false]);
});
