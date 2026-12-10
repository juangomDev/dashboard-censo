import { memo } from 'react';
import type { CensusYear } from '../../../config/env';

const YEAR_COLORS = ['var(--series-3)', 'var(--series-2)', 'var(--series-0)', 'var(--series-4)'] as const;

export interface GroupedBarRow {
  label: string;
  values: ReadonlyArray<number | null>;
}

interface GroupedCensusBarsProps {
  years: readonly CensusYear[];
  rows: readonly GroupedBarRow[];
  hideLegend?: boolean;
}

/**
 * Horizontal grouped bars comparing multiple census years (e.g. 2001, 2011, 2024)
 * per category, with exact % labels and net pp change badge.
 */
export const GroupedCensusBars = memo(function GroupedCensusBars({
  years,
  rows,
  hideLegend = false,
}: GroupedCensusBarsProps) {
  let maxVal = 1;
  for (const r of rows) {
    for (const v of r.values) {
      if (v !== null && v > maxVal) maxVal = v;
    }
  }
  const scaleMax = Math.max(maxVal, 1);

  return (
    <div className="gcb-wrap">
      {!hideLegend && (
        <div className="gcb-legend">
          {years.map((y, idx) => (
            <span key={y} className="gcb-leg-item">
              <span className="gcb-dot" style={{ background: YEAR_COLORS[idx % YEAR_COLORS.length] }} />
              <span>Censo {y}</span>
            </span>
          ))}
        </div>
      )}

      <div className="gcb-list">
        {rows.map((row) => {
          const firstValid = row.values.find((v) => v !== null) ?? null;
          const lastValid = [...row.values].reverse().find((v) => v !== null) ?? null;
          const delta = firstValid !== null && lastValid !== null && years.length >= 2 ? lastValid - firstValid : null;
          const deltaTone = delta === null || Math.abs(delta) < 0.05 ? '' : delta > 0 ? 'is-pos' : 'is-neg';

          return (
            <div key={row.label} className="gcb-row">
              <div className="gcb-row-head">
                <span className="gcb-row-lbl" title={row.label}>
                  {row.label}
                </span>
                {delta !== null && (
                  <span className={`gcb-delta mono ${deltaTone}`}>
                    {`${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pp`}
                  </span>
                )}
              </div>
              <div className="gcb-bars">
                {years.map((y, idx) => {
                  const v = row.values[idx] ?? null;
                  const col = YEAR_COLORS[idx % YEAR_COLORS.length];
                  const pctWidth = v !== null && v > 0 ? Math.max(1.5, (v / scaleMax) * 100) : 0;
                  return (
                    <div
                      key={y}
                      className="gcb-bar-line"
                      title={`${row.label} · Censo ${y}: ${v !== null ? `${v.toFixed(1)}%` : 'N/D'}`}
                    >
                      <span className="gcb-yr mono">{y}</span>
                      <div className="gcb-track">
                        {v !== null && (
                          <div className="gcb-fill" style={{ width: `${pctWidth}%`, background: col }} />
                        )}
                      </div>
                      <span className="gcb-val mono">{v !== null ? `${v.toFixed(1)}%` : 'N/D'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
