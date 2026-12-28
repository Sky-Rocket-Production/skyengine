// report.js — builds the cost-vs-profit chart image via QuickChart (free, no key).
// Data: revenue (recorded payment events) + cost (manual via /cost), aggregated per month.

export const QUICKCHART = 'https://quickchart.io/chart';

/** Month key YYYY-MM from unix seconds (UTC). */
export function monthKey(ts) {
  const d = new Date(ts * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** List of n month keys ending at the current month. */
export function lastMonths(n = 6, now = Date.now()) {
  const out = [];
  const d = new Date(now);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push(`${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

const round2 = (x) => Math.round(x * 100) / 100;

/**
 * @param {Array<{key:string, revenueUsd:number, costUsd:number}>} months
 * @returns {string} QuickChart image URL.
 */
export function buildChartUrl(months) {
  const cfg = {
    type: 'bar',
    data: {
      labels: months.map((m) => m.key),
      datasets: [
        { type: 'bar', label: 'Revenue (USD)', data: months.map((m) => round2(m.revenueUsd)), backgroundColor: 'rgba(46,204,113,0.6)' },
        { type: 'bar', label: 'Cost (USD)', data: months.map((m) => round2(m.costUsd)), backgroundColor: 'rgba(231,76,60,0.6)' },
        { type: 'line', label: 'Net (USD)', data: months.map((m) => round2(m.revenueUsd - m.costUsd)), borderColor: '#3498db', backgroundColor: '#3498db' },
      ],
    },
    options: {
      plugins: { title: { display: true, text: 'Revenue vs Cost (USD)' } },
      scales: { y: { beginAtZero: true } },
    },
  };
  return `${QUICKCHART}?w=700&h=350&bkg=white&c=${encodeURIComponent(JSON.stringify(cfg))}`;
}