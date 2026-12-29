// Графіки прогресу. Один ряд – один колір. Дотик до точки або стовпчика показує значення в рядку над графіком.
const W = 340, H = 168, L = 34, R = 14, T = 16, B = 24;
const r1 = (n) => Math.round(n * 10) / 10;
export const num = (n) => String(r1(Number(n))).replace(".", ",");

function scale(min, max) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / 3, p = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max([1, 2, 5, 10].map((x) => x * p).find((x) => x >= raw), 0.5);
  const lo = Math.max(0, Math.floor(min / step) * step), hi = Math.ceil(max / step) * step;
  return { lo, hi, ticks: Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step) };
}
const svg = (label, body) => `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${body}</svg>`;

/** points: [{ t: номер дня, v: число, label: "4 січня" }] за зростанням t */
export function lineChart(points, name, unit) {
  const { lo, hi, ticks } = scale(Math.min(...points.map((p) => p.v)), Math.max(...points.map((p) => p.v)));
  const t0 = points[0].t, span = points.at(-1).t - t0 || 1;
  const x = (p) => (points.length === 1 ? (L + W - R) / 2 : r1(L + 12 + ((p.t - t0) / span) * (W - L - R - 24)));
  const y = (v) => r1(T + (1 - (v - lo) / (hi - lo)) * (H - T - B));
  const path = points.map((p) => `${x(p)} ${y(p.v)}`).join("L"), last = points.length - 1;
  const grid = ticks.map((v) => `<path class="grid" d="M${L} ${y(v)}H${W - R}"/><text class="axis" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join("");
  const line = points.length > 1 ? `<path class="line" d="M${path}"/>` : "";
  const marks = points.map((p, i) => {
    const a = i ? (x(points[i - 1]) + x(p)) / 2 : L, b = i < last ? (x(p) + x(points[i + 1])) / 2 : W - R;
    return `<g class="mark" tabindex="0" role="button" aria-label="${p.label}: ${num(p.v)} ${unit}" data-tip="${p.label}: ${num(p.v)} ${unit}"><rect x="${a}" y="0" width="${b - a}" height="${H}"/><path class="cross" d="M${x(p)} ${T}V${H - B}"/><circle cx="${x(p)}" cy="${y(p.v)}" r="5"/></g>`;
  }).join("");
  const dates = [...new Set([0, last])].map((i) => `<text class="axis" x="${x(points[i])}" y="${H - 6}" text-anchor="${points.length === 1 ? "middle" : i ? "end" : "start"}">${points[i].label}</text>`).join("");
  return svg(`Графік: ${name}, ${unit}`, grid + line + marks + dates);
}

/** weeks: [{ name: "Тиждень 1", short: "1", done: 5, state }] */
export function weekBars(weeks) {
  const slot = (W - L - R) / weeks.length, bw = Math.min(18, slot - 4), y = (v) => r1(T + (1 - v / 7) * (H - T - B));
  const grid = [0, 3, 7].map((v) => `<path class="grid" d="M${L} ${y(v)}H${W - R}"/><text class="axis" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("");
  const bars = weeks.map((w, i) => {
    const cx = L + slot * (i + 0.5), h = y(0) - y(w.done), x = r1(cx - bw / 2), k = Math.min(4, h);
    const bar = w.done ? `<path class="bar" d="M${x} ${y(0)}v${-(h - k)}q0 ${-k} ${k} ${-k}h${r1(bw - 2 * k)}q${k} 0 ${k} ${k}v${h - k}Z"/>` : "";
    return `<g class="mark" tabindex="0" role="button" aria-label="${w.name}: ${w.done} з 7 днів" data-tip="${w.name}: ${w.done} з 7 днів"><rect x="${r1(L + slot * i)}" y="0" width="${r1(slot)}" height="${H}"/>${bar}<text class="axis" x="${r1(cx)}" y="${H - 6}" text-anchor="middle">${w.short}</text></g>`;
  }).join("");
  return svg("Скільки днів зроблено за кожен тиждень", grid + bars);
}
