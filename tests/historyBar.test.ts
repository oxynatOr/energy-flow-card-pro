import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceReplay, areaShape, clampSecondsPerHour, clampToRange, detectEvents, fromLocalInputValue, sumSeries, toLocalInputValue } from '../src/helpers/historyBar';

const H = 3_600_000;
const line = (values: number[], start = 0) => values.map((v, i) => ({ t: start + i * H, v }));

test('series sums line up by timestamp', () => {
  const sum = sumSeries([line([1, 2, 3]), line([10, 20, 30]), []]);
  assert.deepEqual(sum.map((p) => p.v), [11, 22, 33]);
  assert.deepEqual(sumSeries([]), []);
});

test('the solar peak is only marked when it is worth it', () => {
  assert.deepEqual(detectEvents({ solar: line([0, 500, 4200, 900]) }, ['solar_peak']).map((e) => [e.kind, e.t, e.value]), [['solar_peak', 2 * H, 4200]]);
  assert.equal(detectEvents({ solar: line([0, 20, 50]) }, ['solar_peak']).length, 0);
});

test('battery events need a state of charge and come in the order they happen', () => {
  const events = detectEvents({ soc: line([50, 80, 100, 60, 4]) }, ['battery']);
  assert.deepEqual(events.map((e) => [e.variant, e.t]), [['full', 2 * H], ['empty', 4 * H]]);
  assert.equal(detectEvents({}, ['battery']).length, 0);
});

test('grid flips ignore noise around zero and say which way it flipped', () => {
  const events = detectEvents({ grid: line([200, 30, -10, -400, -20, 300]) }, ['grid_flip']);
  assert.deepEqual(events.map((e) => [e.variant, e.t]), [['export', 3 * H], ['import', 5 * H]]);
});

test('a high home load is marked when it crosses the limit, and only with a limit', () => {
  const home = line([500, 3500, 4000, 800, 3600]);
  assert.deepEqual(detectEvents({ home, loadLimit: 3000 }, ['load_high']).map((e) => e.t), [1 * H, 4 * H]);
  assert.equal(detectEvents({ home }, ['load_high']).length, 0);
});

test('kinds that are not asked for are not detected', () => {
  assert.equal(detectEvents({ solar: line([0, 5000]), grid: line([100, -100]) }, []).length, 0);
});

test('playback runs 1 hour per N seconds and stops at the end', () => {
  // 5 s per hour: one real second moves the axis by 12 minutes.
  const one = advanceReplay(0, 1000, 5, 24 * H);
  assert.equal(one.t, 720_000);
  assert.equal(one.finished, false);
  assert.deepEqual(advanceReplay(23 * H, 10_000, 5, 24 * H), { t: 24 * H, finished: true });
  assert.equal(clampSecondsPerHour(0), 0.5);
  assert.equal(clampSecondsPerHour(1000), 120);
});

test('the area scale starts at zero and marks the zero line when values go negative', () => {
  const positive = areaShape(line([0, 50, 100]), 0, 2 * H)!;
  assert.equal(positive.zeroY, undefined);
  assert.equal(positive.y(100), 0);
  assert.equal(positive.y(0), 100);
  const mixed = areaShape(line([-100, 0, 100]), 0, 2 * H)!;
  assert.equal(mixed.zeroY, 50);
  assert.equal(areaShape(line([1]), 0, 1), undefined);
});

test('the date and time field round-trips and is kept inside the history', () => {
  const ms = new Date(2026, 11, 2, 14, 32).getTime();
  assert.equal(toLocalInputValue(ms), '2026-12-02T14:32');
  assert.equal(fromLocalInputValue('2026-12-02T14:32'), ms);
  assert.equal(fromLocalInputValue(''), undefined);
  assert.equal(clampToRange(5, { start: 10, end: 20 }), 10);
  assert.equal(clampToRange(25, { start: 10, end: 20 }), 20);
});
