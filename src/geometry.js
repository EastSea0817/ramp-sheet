// Photo measurement: a sheet of paper of known size gives the scale and the
// perspective of the surface it lies on. All lengths are in inches.

export const REFERENCES = {
  letterHalf: { w: 8.5, h: 5.5 },
  a4Half: { w: 210 / 25.4, h: 148.5 / 25.4 },
  letter: { w: 11, h: 8.5 },
  a4: { w: 297 / 25.4, h: 210 / 25.4 },
  card: { w: 85.6 / 25.4, h: 53.98 / 25.4 }, // ISO/IEC 7810 ID-1
};

/** Solve A x = b by Gaussian elimination with partial pivoting. */
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) throw new Error('degenerate');
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

/** Homography that maps the four `src` points onto the four `dst` points. */
export function homography(src, dst) {
  const A = [];
  const b = [];
  src.forEach(({ x, y }, i) => {
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  });
  return [...solve(A, b), 1];
}

export function project(H, { x, y }) {
  const w = H[6] * x + H[7] * y + H[8];
  return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w };
}

/** True when the points, in order, form a convex quadrilateral. */
export function isConvex(q) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(z) < 1e-6) return false;
    if (sign && Math.sign(z) !== sign) return false;
    sign = Math.sign(z);
  }
  return true;
}

function distance(points, ref, axis) {
  const paper = [{ x: 0, y: 0 }, { x: ref.w, y: 0 }, { x: ref.w, y: ref.h }, { x: 0, y: ref.h }];
  const H = homography(points.slice(0, 4), paper);
  const a = project(H, points[4]);
  const b = project(H, points[5]);
  return Math.abs(axis === 'x' ? b.x - a.x : b.y - a.y);
}

/**
 * Measure along one paper axis.
 * points: paper top-left, top-right, bottom-right, bottom-left, then the two ends,
 *         all in photo pixels.
 * sigma:  how far off a placed point is likely to be, in photo pixels.
 * Returns the value and a two-sigma margin, found by moving each point a little
 * and adding the effects in quadrature.
 */
export function measure(points, ref, { axis = 'y', sigma = 1.5 } = {}) {
  if (!isConvex(points.slice(0, 4))) throw new Error('corners');
  const value = distance(points, ref, axis);
  let variance = 0;
  points.forEach((p, i) => {
    for (const k of ['x', 'y']) {
      const plus = points.map((q, j) => (j === i ? { ...q, [k]: q[k] + sigma } : q));
      const minus = points.map((q, j) => (j === i ? { ...q, [k]: q[k] - sigma } : q));
      variance += ((distance(plus, ref, axis) - distance(minus, ref, axis)) / 2) ** 2;
    }
  });
  return { value, margin: 2 * Math.sqrt(variance) };
}
