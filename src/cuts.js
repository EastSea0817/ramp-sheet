// Cutting stock: fit the pieces onto store-length boards and buy as little as possible.

export const STOCK = {
  imperial: [96, 120, 144, 192],                          // 8, 10, 12, 16 ft
  metric: [2400, 3000, 3600, 4800].map((mm) => mm / 25.4),
};
export const KERF = 0.125; // width of one saw cut
const EPS = 1e-6;

export const expand = (list) => list.flatMap(({ part, len, qty }) =>
  Array.from({ length: qty }, () => ({ part, len })));

const need = (cuts, kerf) => cuts.reduce((s, c) => s + c.len, 0) + kerf * Math.max(0, cuts.length - 1);
const shrink = (cuts, stock, kerf) => ({ cuts, stock: stock.find((s) => s + EPS >= need(cuts, kerf)) });
const total = (boards) => boards.reduce((s, b) => s + b.stock, 0);

/** First fit into boards of one length, then swap each board for the shortest that holds its pieces. */
function firstFit(items, size, stock, kerf) {
  const bins = [];
  for (const it of items) {
    const bin = bins.find((b) => need([...b, it], kerf) <= size + EPS);
    if (bin) bin.push(it); else bins.push([it]);
  }
  return bins.map((b) => shrink(b, stock, kerf));
}

/** Fill one board at a time with the combination that leaves the smallest share of offcut. */
function bestPattern(items, stock, kerf) {
  const left = [...items].sort((a, b) => b.len - a.len);
  const boards = [];
  while (left.length) {
    let best = null;
    for (const size of stock) {
      if (left[0].len > size + EPS) continue;
      let budget = 4000;
      const search = (from, chosen, used) => {
        const waste = (size - used) / size;
        if (!best || waste < best.waste - 1e-9) best = { waste, size, chosen: [...chosen] };
        let last = null;
        for (let i = from; i < left.length && budget > 0; i++) {
          if (left[i].len === last) continue; // same length, same result
          const next = used + kerf + left[i].len;
          if (next > size + EPS) continue;
          last = left[i].len;
          budget--;
          chosen.push(i);
          search(i + 1, chosen, next);
          chosen.pop();
        }
      };
      search(1, [0], left[0].len); // always place the longest remaining piece
    }
    const set = new Set(best.chosen);
    boards.push({ stock: best.size, cuts: left.filter((_, i) => set.has(i)) });
    for (let i = left.length - 1; i >= 0; i--) if (set.has(i)) left.splice(i, 1);
  }
  return boards;
}

export function optimise(list, stock, kerf = KERF) {
  const items = expand(list).sort((a, b) => b.len - a.len);
  if (!items.length) return summary([]);
  const max = stock[stock.length - 1];
  if (items[0].len > max + EPS) throw new Error('piece longer than stock');
  const tries = [bestPattern(items, stock, kerf)];
  for (const size of stock) if (items[0].len <= size + EPS) tries.push(firstFit(items, size, stock, kerf));
  tries.sort((a, b) => total(a) - total(b) || a.length - b.length);
  return summary(tries[0]);
}

/** What you buy when you cut in list order from the shortest board that holds the longest piece. */
export function inListOrder(list, stock, kerf = KERF) {
  const items = expand(list);
  if (!items.length) return summary([]);
  const size = stock.find((s) => s + EPS >= Math.max(...items.map((i) => i.len)));
  const bins = [];
  for (const it of items) {
    const bin = bins[bins.length - 1];
    if (bin && need([...bin, it], kerf) <= size + EPS) bin.push(it); else bins.push([it]);
  }
  return summary(bins.map((cuts) => ({ cuts, stock: size })));
}

function summary(boards) {
  const bought = total(boards);
  const used = boards.reduce((s, b) => s + b.cuts.reduce((t, c) => t + c.len, 0), 0);
  return { boards, bought, used, waste: bought ? 1 - used / bought : 0 };
}
