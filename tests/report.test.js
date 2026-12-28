import test from 'node:test';
import assert from 'node:assert';
import { monthKey, lastMonths, buildChartUrl } from '../src/lib/report.js';

test('monthKey: UTC YYYY-MM', () => {
  assert.equal(monthKey(Date.UTC(2026, 11, 28) / 1000), '2026-12');
  assert.equal(monthKey(0), '1970-01');
});

test('lastMonths: 6 months ending at current month', () => {
  const now = Date.UTC(2026, 11, 28) / 1000;
  const m = lastMonths(6, now * 1000);
  assert.deepEqual(m, ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
});

test('buildChartUrl: QuickChart URL with all datasets', () => {
  const url = buildChartUrl([
    { key: '2026-12', revenueUsd: 10, costUsd: 4 },
  ]);
  assert.ok(url.startsWith('https://quickchart.io/chart?'));
  const decoded = decodeURIComponent(url.split('c=')[1]);
  assert.ok(decoded.includes('Revenue (USD)'));
  assert.ok(decoded.includes('Cost (USD)'));
  assert.ok(decoded.includes('Net (USD)'));
  assert.ok(decoded.includes('2026-12'));
});