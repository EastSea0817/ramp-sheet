// SVG drawings, built as DOM nodes.
import { ADA } from './ramp.js';
import { length } from './format.js';

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}
const label = (x, y, text, cls = '', anchor = 'middle') =>
  svg('text', { x, y, class: cls, 'text-anchor': anchor }, text);

/** Unfolded side view, true to scale, from the door down to the ground. */
export function sideView(plan, units, t) {
  const top = plan.landings.find((l) => l.kind === 'top');
  const middle = plan.landings.filter((l) => l.kind !== 'top');
  const pts = [];
  let x = 0, h = plan.rise;
  pts.push([x, h]);
  if (top) { x += top.d; pts.push([x, h]); } else { x += 44; pts.push([x, h]); }
  const start = x;
  const marks = [];
  plan.runs.forEach((r, i) => {
    marks.push({ x: x + r.length / 2, h: h - r.rise / 2, r });
    x += r.length; h -= r.rise; pts.push([x, h]);
    if (middle[i]) { x += middle[i].d; pts.push([x, h]); }
  });
  const total = x;
  const W = 1000, pad = 40, k = (W - 2 * pad) / (total + 40);
  const rail = plan.rise > ADA.handrailRise ? ADA.handrailHeight : 0;
  const wall = Math.max(rail + 12, 34);
  const H = (plan.rise + wall) * k + 74;
  const base = H - 52;
  const X = (v) => pad + v * k, Y = (v) => base - v * k;
  const d = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a)} ${Y(b)}`).join('');
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img',
    'aria-label': `${t('sideView')}: ${t('totalRise')} ${length(plan.rise, units)}, ${t('rampLen')} ${length(total - start, units, { long: true })}` });
  el.append(
    svg('rect', { x: 0, y: 0, width: X(0), height: base, class: 'house' }),
    svg('line', { x1: 0, x2: W, y1: base, y2: base, class: 'ground' }),
    svg('path', { d: `${d}L${X(total)} ${base}L${X(0)} ${base}Z`, class: 'ramp' }),
    svg('path', { d, class: 'deckline' }));
  if (rail) {
    const from = pts.slice(1);
    el.append(svg('path', { d: from.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a)} ${Y(b + rail)}`).join(''), class: 'railline' }));
    from.forEach(([a, b]) => el.append(svg('line', { x1: X(a), x2: X(a), y1: Y(b), y2: Y(b + rail), class: 'railline' })));
  }
  const dim = base + 22;
  el.append(svg('line', { x1: X(start), x2: X(total), y1: dim, y2: dim, class: 'dim' }),
    svg('line', { x1: X(start), x2: X(start), y1: dim - 7, y2: dim + 7, class: 'dim' }),
    svg('line', { x1: X(total), x2: X(total), y1: dim - 7, y2: dim + 7, class: 'dim' }),
    label((X(start) + X(total)) / 2, dim + 24, `${length(total - start, units, { long: true })}   1:${plan.slope}`),
    label(X(0) + 8, Y(plan.rise) - 10, `↕ ${length(plan.rise, units)}`, '', 'start'));
  return el;
}

/** Rectangles for the view from above. x runs away from the house, y along it. */
export function footprint(plan) {
  const L = ADA.landing, w = plan.width, rects = [];
  const top = plan.porch ? 0 : L;
  const lane = plan.porch ? w : L;
  const add = (kind, x, y, dx, dy, dir) => rects.push({ kind, x, y, dx, dy, dir });
  if (!plan.porch) add('landing', 0, 0, L, Math.max(L, w));
  const inset = (lane - w) / 2;
  if (plan.id === 'straight' || plan.id === 'wall') {
    let p = plan.id === 'wall' ? L : top;
    plan.runs.forEach((r, i) => {
      if (plan.id === 'wall') add('run', inset, p, w, r.length, 'down'); else add('run', p, inset, r.length, w, 'right');
      p += r.length;
      const kind = i < plan.runs.length - 1 ? 'landing' : 'clear';
      if (plan.id === 'wall') add(kind, inset, p, w, L); else add(kind, p, inset, L, w);
      p += L;
    });
  } else if (plan.id === 'turn') {
    const [a, b] = plan.runs;
    add('run', top, (L - w) / 2, a.length, w, 'right');
    add('landing', top + a.length, 0, L, L);
    add('run', top + a.length + (L - w) / 2, L, w, b.length, 'down');
    add('clear', top + a.length + (L - w) / 2, L + b.length, w, L);
  } else {
    const [a, b] = plan.runs;
    const far = top + a.length;
    const y2 = plan.landings.at(-1).w - w;
    add('run', top, 0, a.length, w, 'right');
    add('landing', far, 0, L, plan.landings.at(-1).w);
    add('run', far - b.length, y2, b.length, w, 'left');
    add('clear', far - b.length - L, y2, L, w);
  }
  return rects;
}

export function topView(plan, units, t) {
  const rects = footprint(plan);
  const mx = Math.max(...rects.map((r) => r.x + r.dx)), my = Math.max(...rects.map((r) => r.y + r.dy));
  const k = Math.min(900 / mx, 460 / my), pad = 50;
  const W = 1000, H = my * k + 56;
  const X = (v) => pad + v * k, Y = (v) => 12 + v * k;
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img',
    'aria-label': `${t('topView')}: ${t(plan.id)}, ${length(plan.out, units, { long: true })} × ${length(plan.side, units, { long: true })}` });
  el.append(svg('rect', { x: 0, y: 0, width: X(0) - 3, height: H - 40, class: 'house' }));
  const houseText = label(22, (H - 40) / 2, t('house'));
  houseText.setAttribute('transform', `rotate(-90 22 ${(H - 40) / 2})`);
  el.append(houseText);
  for (const r of rects) {
    el.append(svg('rect', { x: X(r.x), y: Y(r.y), width: r.dx * k, height: r.dy * k, class: r.kind }));
    const cx = X(r.x + r.dx / 2), cy = Y(r.y + r.dy / 2);
    if (r.kind === 'run') {
      const half = Math.max(r.dx, r.dy) * k * 0.36;
      const sign = r.dir === 'left' ? 1 : -1; // arrow points uphill
      const [ex, ey, sx, sy] = r.dir === 'down' ? [cx, cy - half, cx, cy + half] : [cx + sign * half, cy, cx - sign * half, cy];
      const a = Math.atan2(ey - sy, ex - sx);
      const wing = (q) => `${ex - 13 * Math.cos(a + q)} ${ey - 13 * Math.sin(a + q)}`;
      el.append(svg('path', { d: `M${sx} ${sy}L${ex} ${ey}M${wing(0.5)}L${ex} ${ey}L${wing(-0.5)}`, class: 'arrow' }));
      if (r.dir !== 'down') el.append(label(cx, cy - 8, t('up2')));
      else if (r.dx * k > 110) el.append(label(cx + 8, cy, t('up2'), '', 'start'));
    } else if (Math.min(r.dx, r.dy) * k > 62 || r.dx * k > 84) {
      const text = t(r.kind === 'clear' ? 'keepClear' : 'landing');
      const rows = r.dx * k < 120 ? text.split(' ') : [text];
      rows.forEach((row, i) => el.append(label(cx, cy + 6 + (i - (rows.length - 1) / 2) * 22, row)));
    }
  }
  el.append(label(X(0), H - 10, `${length(plan.out, units, { long: true })} × ${length(plan.side, units, { long: true })}`, '', 'start'));
  return el;
}
