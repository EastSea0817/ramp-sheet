import { h } from './dom.js';
import { MAX_RISE, slopeIfShort } from './ramp.js';
import { buildPlan } from './plan.js';
import { sideView, topView } from './draw.js';
import { length, stockName } from './format.js';
import { letter } from './letter.js';

const partName = (p) => (p === 'post' ? 'postPart' : p);

export function combine(risers) {
  const value = risers.reduce((s, r) => s + r.value, 0);
  const margin = Math.hypot(...risers.map((r) => r.margin));
  return { value, margin, plan: value + margin };
}

export function renderResult(root, state, t, { setLayout, link }) {
  const { units, risers } = state;
  if (!risers.length) return root.replaceChildren(h('p', {}, t('empty')));
  const rise = combine(risers);
  if (rise.plan > MAX_RISE) return root.replaceChildren(h('p', {}, t('tall')));
  const long = (v) => length(v, units, { long: true });
  const input = { rise: rise.plan, porch: state.porch, units, layout: state.layout,
    out: state.out ?? Infinity, side: state.side ?? Infinity };
  const plan = buildPlan(input);

  const shapes = h('fieldset', { className: 'seg noprint' }, h('legend', {}, t('shape')),
    ...plan.all.map((l) => h('label', {},
      h('input', { type: 'radio', name: 'shape', value: l.id, checked: l.id === plan.chosen?.id, onchange: () => setLayout(l.id) }),
      h('span', {}, t(l.id), h('small', {}, l.fits ? t('fits') : t('noFit', { a: long(l.out), b: long(l.side) }))))));
  if (!plan.chosen) return root.replaceChildren(h('p', {}, t('none')), shapes);

  const c = plan.chosen;
  const run = c.runs.reduce((s, r) => s + r.length, 0);
  const count = Object.values(plan.cuts).reduce((s, m) => s + m.boards.length, 0);
  const saved = 1 - plan.bought / plan.plain;
  const fact = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v));
  const percent = (v) => `${Math.round(v * 100)}%`;

  const materials = Object.entries(plan.cuts).filter(([, m]) => m.boards.length).map(([name, m]) => {
    // Identical boards are drawn once with a count.
    const groups = new Map();
    for (const b of m.boards) {
      const key = `${b.stock}|${b.cuts.map((x) => x.part + x.len.toFixed(3)).join()}`;
      if (groups.has(key)) groups.get(key).n++; else groups.set(key, { ...b, n: 1 });
    }
    const buy = new Map();
    for (const b of m.boards) buy.set(b.stock, (buy.get(b.stock) ?? 0) + 1);
    return h('div', { className: 'mat' }, h('h4', {}, t(name)),
      h('p', {}, [...buy].sort((a, b) => a[0] - b[0]).map(([s, n]) => t('times', { n, x: stockName(s, units) })).join(', ')),
      ...[...groups.values()].map((b) => {
        const used = b.cuts.reduce((s, x) => s + x.len, 0);
        const text = b.cuts.map((x) => `${t(partName(x.part))} ${length(x.len, units, { cut: true })}`).join(', ');
        return h('div', { className: 'board' }, h('span', {}, `${b.n} × ${stockName(b.stock, units)}`),
          h('div', { className: `strip${b.stock - used < 1 ? ' full' : ''}`, role: 'img', 'aria-label': `${text}, ${t('offcutLabel')} ${length(Math.max(0, b.stock - used), units)}` },
            ...b.cuts.map((x, i) => {
              const s = h('span', { className: i % 2 ? 'alt' : '', title: t(partName(x.part)) }, length(x.len, units, { cut: true }));
              s.style.flex = `0 0 ${(x.len / b.stock) * 100}%`;
              return s;
            })));
      }),
      h('table', {}, h('tbody', {}, ...merge(plan.parts[name], units).map((p) => h('tr', {},
        h('td', {}, t(partName(p.part))), h('td', {}, `${p.qty} ×`), h('td', {}, p.text))))));
  });

  const area = h('textarea', { readOnly: true, hidden: true, 'aria-label': t('share') });
  const status = h('p', { role: 'status' });
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); status.textContent = t('copied'); area.hidden = true; }
    catch { area.hidden = false; area.value = text; area.select(); status.textContent = t('copyFail'); }
  };

  root.replaceChildren(
    h('p', {}, t('planUses', { x: length(rise.plan, units) })), shapes,
    h('dl', { className: 'facts' }, fact(t('rampLen'), long(run)), fact(t('slope'), `1:${c.slope}`), fact(t('clear'), length(c.width - 3, units)),
      fact(t('boards'), String(count)), fact(t('offcut'), percent(plan.waste))),
    saved > 0.005 ? h('p', {}, `${t('saved', { x: percent(saved) })}.`) : null,
    h('figure', {}, h('figcaption', {}, t('sideView')), h('div', { className: 'draw' }, sideView(c, units, t))),
    rise.plan > 2 ? h('p', {}, t('short', { x: slopeIfShort(rise.plan, 1).toFixed(1) })) : null,
    h('figure', {}, h('figcaption', {}, t('topView')), h('div', { className: 'draw' }, topView(c, units, t))),
    h('h3', {}, t('cutList')), h('p', {}, t('cutHelp')), ...materials,
    h('div', { className: 'note' }, h('h3', {}, t('caution')), h('p', {}, t('cautionText'))),
    h('div', { className: 'noprint' }, h('h3', {}, t('share')),
      h('div', { className: 'row' },
        h('button', { className: 'btn primary', type: 'button', onclick: () => print() }, t('print')),
        h('button', { className: 'btn', type: 'button', onclick: () => copy(link()) }, t('link')),
        h('button', { className: 'btn', type: 'button', onclick: () => copy(letter(c, units, link())) }, t('letter2'))),
      status, h('p', {}, t('letterNote')), area));
}

function merge(list, units) {
  const out = new Map();
  for (const p of list) {
    const text = length(p.len, units, { cut: true });
    const key = p.part + text;
    if (out.has(key)) out.get(key).qty += p.qty; else out.set(key, { part: p.part, text, qty: p.qty });
  }
  return [...out.values()];
}
