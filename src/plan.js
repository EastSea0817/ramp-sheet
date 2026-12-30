// Joins layout and cutting: picks the deck width that wastes the least decking.
import { ADA, RAIL, layouts, pick, pieces } from './ramp.js';
import { STOCK, optimise, inListOrder } from './cuts.js';

export function bestWidth(input, stock) {
  let best = null;
  const narrowest = ADA.clearWidth + 2 * RAIL;
  for (let width = narrowest; width <= narrowest + 3; width += 0.25) {
    const list = layouts({ ...input, width });
    const layout = list.find((l) => l.id === input.layout) ?? pick(list) ?? list[0];
    const { bought, waste } = optimise(pieces(layout).deck, stock);
    if (!best || waste < best.waste - 1e-6) best = { width, waste, bought };
  }
  return best.width;
}

export function buildPlan(input) {
  const stock = STOCK[input.units ?? 'imperial'];
  const width = bestWidth(input, stock);
  const all = layouts({ ...input, width });
  const chosen = all.find((l) => l.id === input.layout) ?? pick(all);
  if (!chosen) return { all, chosen: null };
  const parts = pieces(chosen);
  const cuts = {};
  let bought = 0, used = 0, plain = 0;
  for (const m of Object.keys(parts)) {
    cuts[m] = optimise(parts[m], stock);
    bought += cuts[m].bought;
    used += cuts[m].used;
    plain += inListOrder(parts[m], stock).bought;
  }
  return { all, chosen, parts, cuts, bought, used, waste: 1 - used / bought, plain };
}
