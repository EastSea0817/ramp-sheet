// The whole plan fits in the link itself, so sharing needs no server.
export function encode(s) {
  const data = { r: s.risers.map((r) => [+r.value.toFixed(3), +r.margin.toFixed(3)]), p: s.porch ? 1 : 0, o: s.out, s: s.side, l: s.layout, u: s.units };
  return btoa(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const num = (v, max) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
export function decode(text) {
  try {
    const d = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/')));
    const risers = d.r.slice(0, 12).map(([v, m]) => ({ value: num(v, 60), margin: num(m, 20) }));
    if (!risers.length || risers.some((r) => !r.value || r.margin === null)) return null;
    return { risers, porch: d.p === 1, out: num(d.o, 1e4), side: num(d.s, 1e4),
      layout: ['straight', 'wall', 'turn', 'switchback'].includes(d.l) ? d.l : null, units: d.u === 'metric' ? 'metric' : 'imperial' };
  } catch { return null; }
}
