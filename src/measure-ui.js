// The photo stage: place six points by tapping, then fine-tune by dragging, arrow keys or buttons.
import { $, h } from './dom.js';
import { REFERENCES, isConvex, measure } from './geometry.js';
import { svg } from './draw.js';

export function createStage({ t, onChange }) {
  const img = $('#img'), stage = $('#stage'), layer = $('#points'), loupe = $('#loupe'), lines = $('#lines');
  let points = [], active = -1, truth = null, mode = 'step', url = null;

  const scale = () => img.naturalWidth / (img.clientWidth || 1);
  const clamp = (p) => ({ x: Math.min(img.naturalWidth, Math.max(0, p.x)), y: Math.min(img.naturalHeight, Math.max(0, p.y)) });
  const fromEvent = (e) => { const r = img.getBoundingClientRect(); return clamp({ x: (e.clientX - r.left) * scale(), y: (e.clientY - r.top) * scale() }); };

  function read() {
    if (points.length < 6) return points.length >= 4 && !isConvex(points.slice(0, 4)) ? { error: true } : null;
    try {
      // The magnifier shows three times the detail, so assume a point lands within about one screen pixel.
      const r = measure(points, REFERENCES[$('#ref').value], { axis: mode === 'door' ? 'x' : 'y', sigma: Math.max(1.5, scale()) });
      return Number.isFinite(r.value) && Number.isFinite(r.margin) ? r : { error: true };
    } catch { return { error: true }; }
  }

  function draw() {
    const s = 1 / scale();
    const list = points.map((p, i) => {
      const b = h('button', { type: 'button', className: `pt${i === active ? ' on' : ''}` }, h('span', {}, String(i + 1)));
      b.style.left = `${p.x * s}px`; b.style.top = `${p.y * s}px`;
      b.setAttribute('aria-label', `${t('point')} ${i + 1} ${t('of')} 6`);
      b.addEventListener('focus', () => { if (active !== i) { active = i; mark(); } });
      b.addEventListener('keydown', (e) => {
        const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
        if (d) { e.preventDefault(); nudge(d[0] * (e.shiftKey ? 10 : 1), d[1] * (e.shiftKey ? 10 : 1)); }
      });
      b.addEventListener('pointerdown', (e) => drag(e, i));
      return b;
    });
    const focused = layer.contains(document.activeElement) ? active : -1;
    layer.replaceChildren(...list);
    if (focused >= 0) list[focused]?.focus({ preventScroll: true });
    outline();
    onChange();
  }
  const mark = () => [...layer.children].forEach((b, i) => b.classList.toggle('on', i === active));
  function outline() {
    const s = 1 / scale();
    const at = (p) => `${p.x * s} ${p.y * s}`;
    let d = points.slice(0, 4).map((p, i) => `${i ? 'L' : 'M'}${at(p)}`).join('') + (points.length >= 4 ? 'Z' : '');
    if (points.length === 6) d += `M${at(points[4])}L${at(points[5])}`;
    lines.replaceChildren(svg('path', { d }), svg('path', { d }));
  }
  function nudge(dx, dy) {
    if (active < 0) return;
    points[active] = clamp({ x: points[active].x + dx * scale(), y: points[active].y + dy * scale() });
    draw();
  }
  function showLoupe(p) {
    const g = loupe.getContext('2d'), z = 3, view = (150 / z) * scale(), r = 24;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 150, 150);
    g.drawImage(img, p.x - view / 2, p.y - view / 2, view, view, 0, 0, 150, 150);
    for (const [c, w] of [['#fff', 5], ['#0a4f8f', 2]]) {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath();
      g.moveTo(75 - r, 75); g.lineTo(75 + r, 75); g.moveTo(75, 75 - r); g.lineTo(75, 75 + r); g.stroke();
    }
    const x = p.x / scale(), y = p.y / scale();
    loupe.style.display = 'block';
    loupe.style.left = `${Math.min(Math.max(0, x - 75), img.clientWidth - 150)}px`;
    loupe.style.top = `${y > 190 ? y - 190 : y + 45}px`;
  }
  function drag(e, i) {
    if (e.button) return;
    e.preventDefault(); e.stopPropagation();
    active = i;
    const start = fromEvent(e), origin = { ...points[i] };
    layer.children[i]?.focus({ preventScroll: true });
    mark(); showLoupe(points[i]);
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const now = fromEvent(ev);
      points[i] = clamp({ x: origin.x + now.x - start.x, y: origin.y + now.y - start.y });
      const b = layer.children[i];
      b.style.left = `${points[i].x / scale()}px`; b.style.top = `${points[i].y / scale()}px`;
      outline(); showLoupe(points[i]); onChange();
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      loupe.style.display = 'none'; draw();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  stage.addEventListener('click', (e) => {
    if (e.target.closest('.pt') || points.length >= 6 || !img.naturalWidth) return;
    points.push(fromEvent(e)); active = points.length - 1; draw();
  });
  $('#pad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) nudge(+b.dataset.dx, +b.dataset.dy); });
  $('#undo').addEventListener('click', () => { points.pop(); active = points.length - 1; draw(); });
  $('#restart').addEventListener('click', () => { points = []; active = -1; draw(); });
  $('#auto').addEventListener('click', () => { if (truth) { points = truth.map((p) => ({ ...p })); active = 5; draw(); } });
  $('#ref').addEventListener('change', () => onChange());
  new ResizeObserver(() => { if (points.length) draw(); }).observe(img);

  return {
    read,
    get count() { return points.length; },
    get isSample() { return !!truth; },
    setMode(m) { mode = m; points = []; active = -1; draw(); },
    redraw: draw,
    async load(src, known = null) {
      const next = new Image();
      next.src = src;
      await next.decode();
      if (url && url !== src) URL.revokeObjectURL(url);
      url = src.startsWith('blob:') ? src : null;
      img.src = src; await img.decode();
      truth = known; points = []; active = -1;
      $('#work').hidden = false; draw();
    },
    close() { points = []; active = -1; truth = null; $('#work').hidden = true; onChange(); },
  };
}
