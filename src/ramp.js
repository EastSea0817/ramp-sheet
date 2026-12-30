// Ramp layout. Limits follow the 2010 ADA Standards, sections 404.2.3 and 405.
// Those limits are written for public buildings; here they are a safe target for homes.
// All lengths are in inches.

export const ADA = {
  slope: 12,          // 405.2  one inch up needs twelve inches along
  maxRunRise: 30,     // 405.6  then a level landing
  clearWidth: 36,     // 405.5  between handrails
  landing: 60,        // 405.7
  handrailRise: 6,    // 405.8  handrails when the rise is greater than this
  handrailHeight: 36, // 505.4  allowed range is 34 to 38
  handrailExtension: 12, // 505.10
  doorway: 32,        // 404.2.3
};
export const RAIL = 1.5;  // thickness of each curb and handrail inside the deck edge
export const MAX_RISE = 60;
const SECTION = 95.5;     // longest frame section, so two people can carry it
const BOARD = 5.5;        // face width of a 2x6 or a deck board
const GAP = 0.125;        // gap between deck boards
const TURN_GAP = 6;       // space between the two lanes of a switchback

function makeRun(rise, slope) {
  const length = rise * slope;
  return { rise, length, surface: Math.hypot(rise, length) };
}

/** Build every layout for this rise and mark the ones that fit the yard. */
export function layouts({ rise, slope = ADA.slope, width = 39.5, porch = false, out = Infinity, side = Infinity }) {
  if (!(rise > 0)) throw new Error('rise');
  if (rise > MAX_RISE) throw new Error('tall');
  const L = ADA.landing;
  const top = porch ? 0 : L;
  const n = Math.ceil(rise / ADA.maxRunRise - 1e-9);
  const even = Array.from({ length: n }, () => makeRun(rise / n, slope));
  const along = even.reduce((s, r) => s + r.length, 0) + (n - 1) * L;
  const topLanding = porch ? [] : [{ kind: 'top', d: L, w: Math.max(L, width), height: rise }];
  const midStraight = Array.from({ length: n - 1 }, (_, i) => (
    { kind: 'mid', d: L, w: width, height: rise - (rise / n) * (i + 1) }));
  const list = [];

  list.push({ id: 'straight', runs: even, landings: [...topLanding, ...midStraight],
    out: top + along + L, side: Math.max(width, porch ? 0 : L) });

  // Along the wall: step out onto the landing, turn, and go down beside the house.
  if (!porch) {
    list.push({ id: 'wall', runs: even, landings: [...topLanding, ...midStraight],
      out: L, side: L + along + L });
  }

  // One turn: use as much of the space straight out as there is, within the run limit.
  const minFirst = Math.max(rise - ADA.maxRunRise, rise * 0.25);
  const maxFirst = Math.min(ADA.maxRunRise, rise * 0.75);
  const roomFirst = (out - top - L) / slope;
  const first = Math.min(maxFirst, Math.max(minFirst, Number.isFinite(roomFirst) ? roomFirst : rise / 2));
  const lRuns = [makeRun(first, slope), makeRun(rise - first, slope)];
  list.push({ id: 'turn', runs: lRuns,
    landings: [...topLanding, { kind: 'turn', d: L, w: L, height: rise - first }],
    out: top + lRuns[0].length + L, side: L + lRuns[1].length + L });

  // Switchback: the lower run returns beside the upper one and still ends with
  // a clear 60 inches before the porch wall.
  const extra = Math.max(0, L - top) / slope;
  const upper = Math.min(ADA.maxRunRise, (rise + extra) / 2);
  if (upper < rise && rise - upper <= ADA.maxRunRise) {
    const sRuns = [makeRun(upper, slope), makeRun(rise - upper, slope)];
    const w = 2 * width + TURN_GAP;
    list.push({ id: 'switchback', runs: sRuns,
      landings: [...topLanding, { kind: 'turn', d: L, w, height: rise - upper }],
      out: top + sRuns[0].length + L, side: w });
  }
  return list.map((l) => ({ ...l, rise, slope, width, porch,
    fits: l.out <= out + 1e-6 && l.side <= side + 1e-6 }));
}

/** First layout that fits, or null. Simpler layouts come first. */
export const pick = (list) => list.find((l) => l.fits) ?? null;

/** Gentlest whole-number slope is safer; report what a too-short ramp would do. */
export const slopeIfShort = (rise, error, slope = ADA.slope) => ((rise - error) * slope) / rise;

/** Every piece to cut, grouped by material. */
export function pieces(plan) {
  const { width, runs, landings, rise } = plan;
  const rails = rise > ADA.handrailRise;
  const out = { frame: [], deck: [], post: [], rail: [] };
  const add = (m, part, len, qty) => { if (qty > 0) out[m].push({ part, len, qty }); };

  let base = 0; // height of the bottom of the current run, counting up from the ground
  [...runs].reverse().forEach((run) => {
    const n = Math.ceil(run.surface / SECTION);
    const s = run.surface / n;
    add('frame', 'joist', s - 3, 3 * n);
    add('frame', 'header', width, 2 * n);
    add('frame', 'curb', s, 2 * n);
    add('deck', 'deckBoard', width, Math.ceil(run.surface / (BOARD + GAP)));
    for (let i = 0; i < n; i++) {
      const h = base + (run.rise * i) / n;
      if (rails) add('post', 'post', h + ADA.handrailHeight, 2);
      else if (h > BOARD) add('post', 'post', h, 2);
    }
    if (rails) {
      if (n === 1) add('rail', 'handrail', s + 2 * ADA.handrailExtension, 2);
      else {
        add('rail', 'handrail', s + ADA.handrailExtension, 4);
        add('rail', 'handrail', s, 2 * (n - 2));
      }
    }
    base += run.rise;
  });

  for (const { d, w, height } of landings) {
    add('frame', 'landingHeader', w, 2);
    add('frame', 'landingJoist', d - 3, Math.ceil(w / 16) + 1);
    add('deck', 'landingBoard', w, Math.ceil(d / (BOARD + GAP)));
    const posts = w > 96 ? 6 : 4;
    add('post', 'landingPost', height + (rails ? ADA.handrailHeight : 0), posts);
    if (rails) { add('rail', 'landingRail', w, 1); add('rail', 'landingRail', d, 1); }
  }
  return out;
}
