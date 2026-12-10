import type { CensusYear } from '../../../config/env';
import { resolveValidYearPair } from '../logic/compararMetrics';

export interface YearPair {
  a: CensusYear;
  b: CensusYear;
}

export function getDefaultYearPair(allYears: readonly CensusYear[]): YearPair {
  const b = allYears[allYears.length - 1] || '2024';
  const a = allYears[Math.max(0, allYears.length - 2)] || b;
  return { a, b };
}

interface PeriodPillsProps {
  allYears: readonly CensusYear[];
  value: YearPair;
  onChange: (next: YearPair) => void;
  ariaLabel?: string;
}

/**
 * Compact constant-width pair selector (Año A ▾ → Año B ▾).
 * Scales cleanly to any number of censuses (O(1) width instead of O(n²)).
 */
export function PeriodPills({ allYears, value, onChange, ariaLabel = 'Período intercensal' }: PeriodPillsProps) {
  if (allYears.length < 2) return null;

  const handleChangeA = (nextA: CensusYear) => {
    onChange(resolveValidYearPair(allYears, value, 'a', nextA));
  };

  const handleChangeB = (nextB: CensusYear) => {
    onChange(resolveValidYearPair(allYears, value, 'b', nextB));
  };

  return (
    <div className="ic-pair-picker" role="group" aria-label={ariaLabel}>
      <select
        aria-label="Censo base"
        value={value.a}
        onChange={(e) => handleChangeA(e.target.value)}
      >
        {allYears.slice(0, -1).map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <span className="ic-pair-arrow" aria-hidden="true">→</span>
      <select
        aria-label="Censo final"
        value={value.b}
        onChange={(e) => handleChangeB(e.target.value)}
      >
        {allYears.slice(1).map((y) => (
          <option key={y} value={y} disabled={Number(y) <= Number(value.a)}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}
