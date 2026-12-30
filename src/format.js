const FRACTIONS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'];

function eighths(inches, round) {
  const n = round(inches * 8);
  const whole = Math.floor(n / 8);
  const f = FRACTIONS[n % 8];
  return whole || !f ? `${whole}${f}` : f;
}

/** A length for people: feet and inches, or metric. Cuts round down so pieces always fit. */
export function length(inches, units, { long = false, cut = false } = {}) {
  if (units === 'metric') {
    if (cut) return `${Math.floor(inches * 25.4 + 1e-6)} mm`;
    return long ? `${(inches * 0.0254).toFixed(2)} m` : `${(inches * 2.54).toFixed(1)} cm`;
  }
  if (long) {
    const total = Math.ceil(inches * 2 - 1e-6) / 2;
    const ft = Math.floor(total / 12);
    const rest = eighths(total - ft * 12, Math.round);
    return rest === '0' ? `${ft} ft` : `${ft} ft ${rest} in`;
  }
  return `${eighths(inches, cut ? (x) => Math.floor(x + 1e-6) : Math.round)} in`;
}

export function reading({ value, margin }, units) {
  return units === 'metric'
    ? `${(value * 2.54).toFixed(1)} ± ${(margin * 2.54).toFixed(1)} cm`
    : `${value.toFixed(2)} ± ${margin.toFixed(2)} in`;
}

export const stockName = (inches, units) =>
  (units === 'metric' ? `${(inches * 0.0254).toFixed(1)} m` : `${Math.round(inches / 12)} ft`);
