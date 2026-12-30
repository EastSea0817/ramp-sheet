import test from 'node:test';
import assert from 'node:assert/strict';
import { homography, project, measure, isConvex, REFERENCES } from '../src/geometry.js';
import { ADA, layouts, pick, pieces } from '../src/ramp.js';
import { optimise, inListOrder, expand, STOCK, KERF } from '../src/cuts.js';
import { buildPlan } from '../src/plan.js';

const ref = REFERENCES.letterHalf;
// A made-up camera: paper-plane inches to photo pixels, with strong perspective.
const camera = [92, 11, 400, -7, 88, 300, 0.012, 0.02, 1];
const seen = (pts) => pts.map((p) => project(camera, p));
const paper = [{ x: 0, y: 0 }, { x: ref.w, y: 0 }, { x: ref.w, y: ref.h }, { x: 0, y: ref.h }];

test('homography sends each corner to its target', () => {
  const H = homography(seen(paper), paper);
  seen(paper).forEach((p, i) => {
    const q = project(H, p);
    assert.ok(Math.hypot(q.x - paper[i].x, q.y - paper[i].y) < 1e-8);
  });
});

test('measures a known height through perspective', () => {
  const pts = seen([...paper, { x: 3, y: -1.5 }, { x: 5, y: 5.5 }]);
  const { value, margin } = measure(pts, ref);
  assert.ok(Math.abs(value - 7) < 1e-6);
  assert.ok(margin > 0 && margin < 0.5);
});

test('margin covers the error from imprecise taps about 95% of the time', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const pts = seen([...paper, { x: 3, y: -1.5 }, { x: 5, y: 5.5 }]);
  let inside = 0;
  for (let i = 0; i < 2000; i++) {
    const noisy = pts.map((p) => ({ x: p.x + 1.5 * gauss(), y: p.y + 1.5 * gauss() }));
    const m = measure(noisy, ref, { sigma: 1.5 });
    if (Math.abs(m.value - 7) <= m.margin) inside++;
  }
  assert.ok(inside / 2000 > 0.93 && inside / 2000 < 0.975, `coverage ${inside / 2000}`);
});

test('rejects corners placed in the wrong order', () => {
  const p = seen(paper);
  assert.equal(isConvex([p[0], p[2], p[1], p[3]]), false);
  assert.throws(() => measure([p[0], p[2], p[1], p[3], p[0], p[3]], ref), /corners/);
});

test('every layout keeps the ADA limits', () => {
  for (let rise = 1; rise <= 60; rise += 0.5) for (const porch of [true, false]) {
    for (const l of layouts({ rise, porch, out: 200, side: 300 })) {
      const sum = l.runs.reduce((s, r) => s + r.rise, 0);
      assert.ok(Math.abs(sum - rise) < 1e-9, `${l.id} ${rise}`);
      for (const r of l.runs) {
        assert.ok(r.rise > 0 && r.rise <= ADA.maxRunRise + 1e-9, `${l.id} ${rise} run ${r.rise}`);
        assert.ok(r.length / r.rise >= ADA.slope - 1e-9);
      }
      for (const a of l.landings) assert.ok(a.d >= 60);
      assert.ok(l.width - 3 >= ADA.clearWidth);
    }
  }
});

test('picks a layout that fits, and none when nothing does', () => {
  assert.equal(pick(layouts({ rise: 14, porch: true })).id, 'straight');
  assert.equal(pick(layouts({ rise: 14, porch: false, out: 72, side: 400 })).id, 'wall');
  assert.equal(pick(layouts({ rise: 24, porch: true, out: 260, side: 100 })).id, 'switchback');
  assert.equal(pick(layouts({ rise: 24, porch: true, out: 60, side: 60 })), null);
});

test('rise over 60 inches is refused', () => {
  assert.throws(() => layouts({ rise: 61 }), /tall/);
});

test('cut plan places every piece once and never overfills a board', () => {
  for (const units of ['imperial', 'metric']) for (let rise = 2; rise <= 60; rise += 3.7) {
    const parts = pieces(layouts({ rise, porch: false })[0]);
    for (const list of Object.values(parts)) {
      const { boards, bought } = optimise(list, STOCK[units]);
      const placed = boards.flatMap((b) => b.cuts.map((c) => c.len)).sort();
      assert.deepEqual(placed, expand(list).map((c) => c.len).sort());
      for (const b of boards) {
        const need = b.cuts.reduce((s, c) => s + c.len, 0) + KERF * (b.cuts.length - 1);
        assert.ok(need <= b.stock + 1e-5);
      }
      assert.ok(bought <= inListOrder(list, STOCK[units]).bought + 1e-6);
    }
  }
});

test('full plan for a 13.5 inch rise', () => {
  const p = buildPlan({ rise: 13.5, porch: true, units: 'imperial' });
  assert.equal(p.chosen.id, 'straight');
  assert.equal(p.chosen.runs[0].length, 162);
  assert.ok(p.waste < 0.15, `waste ${p.waste}`);
});

test('forty rendered photos with a known step height', async () => {
  const { readFile } = await import('node:fs/promises');
  const poses = JSON.parse(await readFile(new URL('./poses.json', import.meta.url)));
  let seed = 99;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const errors = poses.map(({ height, points }) => {
    const noisy = points.map((p) => ({ x: p.x + 2 * gauss(), y: p.y + 2 * gauss() }));
    return Math.abs(measure(noisy, ref).value - height);
  }).sort((a, b) => a - b);
  console.log(`median error ${errors[20].toFixed(3)} in, worst ${errors[39].toFixed(3)} in`);
  assert.ok(errors[20] < 0.15);
  for (const { height, points } of poses) assert.ok(Math.abs(measure(points, ref).value - height) < 0.08);
});

test('every language has every message', async () => {
  const { messages } = await import('../src/i18n.js');
  const keys = Object.keys(messages.en).sort();
  for (const lang of ['es', 'ko']) assert.deepEqual(Object.keys(messages[lang]).sort(), keys);
});

test('share link round trip, and junk is refused', async () => {
  const { encode, decode } = await import('../src/share.js');
  const s = { risers: [{ value: 7, margin: 0.1 }], porch: true, out: 240, side: null, layout: 'turn', units: 'metric' };
  assert.deepEqual(decode(encode(s)), s);
  for (const junk of ['', '%%%', btoa('{}'), btoa('{"r":[["<b>",1]]}'), btoa('{"r":[[-4,0]]}')]) assert.equal(decode(junk), null);
});
