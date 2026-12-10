export interface YearPairLike {
  a: string;
  b: string;
}

export interface CategoryBarRow {
  label: string;
  values: ReadonlyArray<number | null>;
}

export interface GapStatRow {
  year: string;
  min: number;
  minName: string;
  avg: number;
  max: number;
  maxName: string;
}

/**
 * Apportions percentages into exact integer counts summing to 100
 * using the largest-remainder (Hamilton) method.
 */
export function allocateWaffle100(pcts: readonly number[]): number[] {
  const raw = pcts.map((p) => (Number.isFinite(p) && p > 0 ? p : 0));
  const sum = raw.reduce((a, b) => a + b, 0);
  if (sum <= 0) return pcts.map(() => 0);

  const exact = raw.map((p) => (p / sum) * 100);
  const floors = exact.map((v) => Math.floor(v));
  const rem = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < rem && k < order.length; k++) {
    floors[order[k].i] += 1;
  }
  return floors;
}

const MATERIAL_SHORT_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/^Material \w+ /i, ''],
  [/Bloque, ladrillo o adobe frisado/i, 'Bloque frisado'],
  [/Bloque, ladrillo o adobe sin frisar/i, 'Bloque sin frisar'],
  [/Bloque, ladrillo o adobe obra limpia/i, 'Obra limpia'],
  [/Tapia o bahareque frisado/i, 'Bahareque frisado'],
  [/Tapia o bahareque sin frisar/i, 'Bahareque s/frisar'],
  [/Láminas metálicas \(zinc, aluminio\)/i, 'Láminas de zinc'],
  [/Cerámica, mosaico, terracota, vinil/i, 'Cerámica / vinil'],
  [/Porcelanato, granito, parquet/i, 'Granito / parquet'],
  [/Asbesto y similares/i, 'Asbesto / sim.'],
  [/Láminas asfálticas/i, 'Lám. asfálticas'],
];

export function shortenMaterialLabel(raw: string): string {
  let s = raw;
  for (const [pattern, replacement] of MATERIAL_SHORT_MAP) {
    s = s.replace(pattern, replacement);
  }
  s = s.trim();
  return s.length > 20 ? `${s.slice(0, 19)}…` : s;
}

/**
 * Aggregates top-N categorical columns across census years (sorted by latest year),
 * grouping remaining columns into "Otros" and returning null for zero-denominator years.
 */
export function buildTopCategoryRows(
  sumsByYear: Record<string, Record<string, number>>,
  allYears: readonly string[],
  rawKeys: readonly string[],
  labelForKey: (key: string) => string,
  maxRows: number
): CategoryBarRow[] {
  const latest = allYears[allYears.length - 1] || '';
  const refSum = sumsByYear[latest] || {};
  const sorted = [...rawKeys].sort((a, b) => (refSum[b] || 0) - (refSum[a] || 0));
  const topCols = sorted.slice(0, maxRows);
  const otherCols = sorted.slice(maxRows);

  const totalsByYear = allYears.map((y) => {
    const s = sumsByYear[y] || {};
    let total = 0;
    for (const k of rawKeys) total += s[k] || 0;
    return total;
  });

  const rows: CategoryBarRow[] = topCols.map((k) => ({
    label: labelForKey(k),
    values: allYears.map((y, idx) =>
      totalsByYear[idx] > 0 ? ((sumsByYear[y]?.[k] || 0) / totalsByYear[idx]) * 100 : null
    ),
  }));

  if (otherCols.length > 0) {
    const otherVals = allYears.map((y, idx) => {
      if (totalsByYear[idx] <= 0) return null;
      const s = sumsByYear[y] || {};
      let sumOther = 0;
      for (const k of otherCols) sumOther += s[k] || 0;
      return (sumOther / totalsByYear[idx]) * 100;
    });
    if (otherVals.some((v) => v !== null && v >= 0.1)) {
      rows.push({ label: 'Otros', values: otherVals });
    }
  }

  return rows;
}

/**
 * Single-pass O(n) min/avg/max gap computation per census year (avoids sorting).
 */
export function computeGapStats<T extends { year: string }>(
  items: ReadonlyArray<{ name: string; points: readonly T[] }>,
  allYears: readonly string[],
  pick: (pt: T) => number
): GapStatRow[] {
  const out: GapStatRow[] = [];
  for (const y of allYears) {
    let min = Infinity;
    let minName = '';
    let max = -Infinity;
    let maxName = '';
    let sum = 0;
    let count = 0;

    for (const it of items) {
      const pt = it.points.find((p) => p.year === y);
      if (!pt) continue;
      const v = pick(pt);
      if (!Number.isFinite(v)) continue;
      if (v < min) {
        min = v;
        minName = it.name;
      }
      if (v > max) {
        max = v;
        maxName = it.name;
      }
      sum += v;
      count += 1;
    }

    if (count > 0) {
      out.push({ year: y, min, minName, avg: sum / count, max, maxName });
    }
  }
  return out;
}

/**
 * Guarantees a strictly chronological pair (a < b) when changing either endpoint.
 */
export function resolveValidYearPair(
  allYears: readonly string[],
  current: YearPairLike,
  changed: 'a' | 'b',
  nextVal: string
): YearPairLike {
  if (allYears.length < 2) return current;
  if (changed === 'a') {
    if (Number(nextVal) >= Number(current.b)) {
      const nextB = allYears.find((y) => Number(y) > Number(nextVal)) || allYears[allYears.length - 1];
      return { a: nextVal, b: nextB };
    }
    return { a: nextVal, b: current.b };
  }
  if (Number(nextVal) <= Number(current.a)) {
    const prevA = [...allYears].reverse().find((y) => Number(y) < Number(nextVal)) || allYears[0];
    return { a: prevA, b: nextVal };
  }
  return { a: current.a, b: nextVal };
}
