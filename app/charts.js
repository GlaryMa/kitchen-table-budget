// Small SVG charts, drawn by hand — no chart library, no network.
// Every chart is a pure function of numbers, so the same data always draws
// the same picture.

const PALETTE = ['#b23a1e', '#4a7c59', '#c98a1b', '#3f6d8e', '#7a5a8e', '#b06a3b', '#5b8a72', '#8a8f98'];

// Donut: [{label, value}] -> svg string. The biggest slices get the warm
// colours first; the rest fall through the palette in order.
export function donut(data, size = 220, thickness = 34) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - thickness) / 2;
  let angle = -Math.PI / 2;
  const slices = data.map((d, i) => {
    const frac = d.value / total;
    const a0 = angle;
    const a1 = angle + frac * Math.PI * 2;
    angle = a1;
    const large = frac > 0.5 ? 1 : 0;
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const color = PALETTE[i % PALETTE.length];
    return `<path d="M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${thickness}"/>`;
  }).join('');
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Spending by category chart">${slices}</svg>`;
}

// Grouped bars: [{label, income, spent}] -> svg string with a legend.
// `highlight` marks one label (the current month) with full colour.
export function bars(data, width = 640, height = 240, highlight = null) {
  const max = Math.max(...data.flatMap((d) => [d.income, d.spent])) * 1.08;
  const padL = 46;
  const padB = 26;
  const padT = 12;
  const iw = width - padL - 8;
  const ih = height - padT - padB;
  const n = data.length;
  const slot = iw / n;
  const bw = Math.min(22, (slot - 14) / 2);
  const y = (v) => padT + ih - (v / max) * ih;
  const grid = [0.25, 0.5, 0.75, 1].map((f) => {
    const gy = padT + ih - f * ih;
    return `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${width - 8}" y2="${gy.toFixed(1)}" stroke="#e3ddd2" stroke-width="1"/><text x="${padL - 6}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#8a8378">$${Math.round(max * f / 100) * 100}</text>`;
  }).join('');
  const cols = data.map((d, i) => {
    const x = padL + i * slot + (slot - bw * 2 - 4) / 2;
    const hot = highlight !== null && d.label === highlight;
    const op = hot ? 1 : 0.45;
    return `<g opacity="${op}"><rect x="${x.toFixed(1)}" y="${y(d.income).toFixed(1)}" width="${bw}" height="${(padT + ih - y(d.income)).toFixed(1)}" rx="2" fill="#4a7c59"/><rect x="${(x + bw + 4).toFixed(1)}" y="${y(d.spent).toFixed(1)}" width="${bw}" height="${(padT + ih - y(d.spent)).toFixed(1)}" rx="2" fill="#b23a1e"/><text x="${(x + bw + 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="11" fill="#5c554b">${d.label}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Monthly income and spending chart">${grid}${cols}</svg>`;
}

// Horizontal bars for one list of values: [{label, value, max}] -> rows of divs.
// (Kept as HTML, not SVG, so the numbers stay selectable text.)
export function hbars(rows) {
  return rows.map((r) => {
    const pct = Math.min(100, (r.value / r.max) * 100);
    return `<div class="hbar-row"><span class="hbar-label">${r.label}</span><span class="hbar-track"><span class="hbar-fill" style="width:${pct.toFixed(1)}%;background:${r.color || '#4a7c59'}"></span></span><span class="hbar-value">${r.text}</span></div>`;
  }).join('');
}

export function money(n) {
  const v = Math.abs(n);
  const s = '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? '−' + s : s;
}

export function money0(n) {
  const v = Math.abs(Math.round(n));
  const s = '$' + v.toLocaleString('en-US');
  return n < 0 ? '−' + s : s;
}
