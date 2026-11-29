import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigError, normalizeConfig } from '../src/config/CardConfig';
import { sizeCss } from '../src/helpers/cardSize';

const size = (raw: Record<string, unknown>) => {
  const { width, height } = normalizeConfig({ demo: true, ...raw }, 'en');
  return { width, height };
};

test('width and height are optional', () => {
  assert.deepEqual(size({}), { width: undefined, height: undefined });
  assert.deepEqual(size({ width: '', height: null }), { width: undefined, height: undefined });
  assert.equal(sizeCss(undefined, undefined), '');
});

test('numbers are pixels, supported units are kept', () => {
  assert.deepEqual(size({ width: 600, height: '400' }), { width: '600px', height: '400px' });
  assert.deepEqual(size({ width: '80%', height: '60vh' }), { width: '80%', height: '60vh' });
  assert.deepEqual(size({ width: ' 500PX ' }), { width: '500px', height: undefined });
});

test('anything else is rejected, so no arbitrary CSS gets through', () => {
  for (const bad of [0, -5, Number.NaN, true, '0px', 'wide', '10em', 'calc(100% - 1px)', '1px;color:red', '1px}*{x:y']) {
    assert.throws(() => size({ width: bad }), ConfigError, `width ${String(bad)}`);
    assert.throws(() => size({ height: bad }), ConfigError, `height ${String(bad)}`);
  }
  // A percentage height has no effect in most dashboard views.
  assert.throws(() => size({ height: '50%' }), ConfigError);
});

test('size css targets the host and keeps limits', () => {
  assert.equal(sizeCss('600px', undefined), ':host { width: 600px !important; max-width: 100%; margin-inline: auto; }\n.flow { max-width: none; }');
  assert.equal(sizeCss(undefined, '400px'), ':host { height: 400px !important; min-height: 300px; }');
});

test('auto_size lets the graph grow, limited to the screen height', () => {
  assert.equal(normalizeConfig({ demo: true }, 'en').autoSize, false);
  assert.equal(normalizeConfig({ demo: true, auto_size: true }, 'en').autoSize, true);
  assert.equal(sizeCss(undefined, undefined, true), '.flow { max-width: none; max-height: max(300px, calc(100vh - 220px)); }');
  // An explicit height wins: the graph then fills that height.
  assert.equal(sizeCss(undefined, '400px', true), ':host { height: 400px !important; min-height: 300px; }\n.flow { max-width: none; }');
});
