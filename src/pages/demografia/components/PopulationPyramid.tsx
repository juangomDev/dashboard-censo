import { memo } from 'react';
import { fmtCompact, fmtInt, fmtPct, type DemografiaStats } from '../../../services/data/aggregator';
import { AGE_LABELS } from '../../../services/data/types';

interface PopulationPyramidProps {
  cur: DemografiaStats;
  nat: DemografiaStats;
  mode: 'pct' | 'abs';
  isNational: boolean;
}

export const PopulationPyramid = memo(function PopulationPyramid({
  cur,
  nat,
  mode,
  isNational,
}: PopulationPyramidProps) {
  const isPct = mode === 'pct';
  const showRef = isPct && !isNational;
  const valsH = cur.edadH.map((v) => (isPct ? (v / (cur.total || 1)) * 100 : v));
  const valsM = cur.edadM.map((v) => (isPct ? (v / (cur.total || 1)) * 100 : v));
  const natH = nat.edadH.map((v) => (v / (nat.total || 1)) * 100);
  const natM = nat.edadM.map((v) => (v / (nat.total || 1)) * 100);

  const maxValRaw = Math.max(...valsH, ...valsM, ...(showRef ? [...natH, ...natM] : [0]), 1);
  const axisMax = isPct ? Math.max(2, Math.ceil(maxValRaw)) : maxValRaw;
  const axisMid = axisMax / 2;

  // Dead-center symmetrical pyramid (midX = 380) with generous height, bottom scale, and clean right stage gutter
  const svgW = 760;
  const midX = 380;
  const rowH = 23.5;
  const topPad = 24;
  const leftCenter = midX - 34;
  const rightCenter = midX + 34;
  const maxBarW = 218;
  const axisY = topPad + 18 * rowH + 6;
  const svgH = axisY + 20;

  const refPtsH: string[] = [];
  const refPtsM: string[] = [];
  if (showRef) {
    for (let i = 17; i >= 0; i--) {
      const y = topPad + (17 - i) * rowH + (rowH - 5) / 2;
      refPtsH.push(`${leftCenter - (natH[i] / axisMax) * maxBarW},${y}`);
      refPtsM.push(`${rightCenter + (natM[i] / axisMax) * maxBarW},${y}`);
    }
  }

  const yDivSenior = topPad + 5 * rowH - 2.5;
  const yDivYouth = topPad + 15 * rowH - 2.5;

  return (
    <>
      <div className="pyramid-legend">
        <span className="legend-dot">
          <span className="swatch swatch-male" /> Hombres ({fmtPct(cur.hombres / (cur.total || 1))})
        </span>
        <span className="legend-dot">
          <span className="swatch swatch-female" /> Mujeres ({fmtPct(cur.mujeres / (cur.total || 1))})
        </span>
        {showRef && (
          <span className="legend-dot">
            <span className="swatch-dashed" /> Perfil Nacional
          </span>
        )}
      </div>

      <svg className="pyramid-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label="Pirámide poblacional por edad y sexo">
        {/* Subtle horizontal stage dividers */}
        <line x1="16" y1={yDivSenior} x2={svgW - 12} y2={yDivSenior} stroke="var(--hairline-strong)" strokeWidth="1" strokeDasharray="3 3" />
        <line x1="16" y1={yDivYouth} x2={svgW - 12} y2={yDivYouth} stroke="var(--hairline-strong)" strokeWidth="1" strokeDasharray="3 3" />

        {/* Stage annotations cleanly in the right gutter */}
        <text x={svgW - 10} y={topPad + 2.3 * rowH} textAnchor="end" className="pyr-stage-tag">
          65+ · ADULTO MAYOR
        </text>
        <text x={svgW - 10} y={topPad + 2.3 * rowH + 13} textAnchor="end" className="pyr-stage-pct">
          {fmtPct(cur.pctMayores)}
        </text>

        <text x={svgW - 10} y={topPad + 9.5 * rowH} textAnchor="end" className="pyr-stage-tag">
          15–64 · EDAD ACTIVA
        </text>
        <text x={svgW - 10} y={topPad + 9.5 * rowH + 13} textAnchor="end" className="pyr-stage-pct">
          {fmtPct(cur.pctAdultos)}
        </text>

        <text x={svgW - 10} y={topPad + 16.1 * rowH} textAnchor="end" className="pyr-stage-tag">
          0–14 · INFANCIA
        </text>
        <text x={svgW - 10} y={topPad + 16.1 * rowH + 13} textAnchor="end" className="pyr-stage-pct">
          {fmtPct(cur.pctJovenes)}
        </text>

        <text x={leftCenter - 8} y="14" textAnchor="end" fontSize="11" fontWeight="800" fill="var(--male-color)">
          HOMBRES
        </text>
        <text x={midX} y="14" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--ink-tertiary)">
          EDAD
        </text>
        <text x={rightCenter + 8} y="14" textAnchor="start" fontSize="11" fontWeight="800" fill="var(--female-color)">
          MUJERES
        </text>

        {Array.from({ length: 18 }, (_, idx) => 17 - idx).map((i) => {
          const y = topPad + (17 - i) * rowH;
          const wH = (valsH[i] / axisMax) * maxBarW;
          const wM = (valsM[i] / axisMax) * maxBarW;
          const lblH = isPct ? valsH[i].toFixed(1) : fmtCompact(cur.edadH[i]);
          const lblM = isPct ? valsM[i].toFixed(1) : fmtCompact(cur.edadM[i]);
          const isModal = i === cur.modalIdx;

          return (
            <g key={AGE_LABELS[i]}>
              <text x={leftCenter - wH - 6} y={y + 13} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="10" fontWeight="500" fill="var(--ink-secondary)">
                {lblH}
              </text>
              <rect className="pyr-bar" x={leftCenter - wH} y={y} width={wH} height={rowH - 5} rx="2.5" fill="var(--male-color)">
                <title>{`Hombres ${AGE_LABELS[i]}: ${fmtInt(cur.edadH[i])} (${fmtPct(cur.edadH[i] / (cur.total || 1))})`}</title>
              </rect>
              <text
                x={midX}
                y={y + 13.5}
                textAnchor="middle"
                fontFamily="IBM Plex Mono"
                fontSize="11"
                fontWeight={isModal ? '800' : '500'}
                fill={isModal ? 'var(--accent-ink)' : 'var(--ink-secondary)'}
              >
                {AGE_LABELS[i]}
              </text>
              <rect className="pyr-bar" x={rightCenter} y={y} width={wM} height={rowH - 5} rx="2.5" fill="var(--female-color)">
                <title>{`Mujeres ${AGE_LABELS[i]}: ${fmtInt(cur.edadM[i])} (${fmtPct(cur.edadM[i] / (cur.total || 1))})`}</title>
              </rect>
              <text x={rightCenter + wM + 6} y={y + 13} textAnchor="start" fontFamily="IBM Plex Mono" fontSize="10" fontWeight="500" fill="var(--ink-secondary)">
                {lblM}
              </text>
            </g>
          );
        })}

        {/* Bottom horizontal scale axis */}
        <line x1={leftCenter - maxBarW} y1={axisY} x2={leftCenter} y2={axisY} stroke="var(--hairline-strong)" strokeWidth="1" />
        <line x1={rightCenter} y1={axisY} x2={rightCenter + maxBarW} y2={axisY} stroke="var(--hairline-strong)" strokeWidth="1" />
        {[
          { x: leftCenter - maxBarW, lbl: isPct ? `${axisMax}%` : fmtCompact(axisMax) },
          { x: leftCenter - maxBarW / 2, lbl: isPct ? `${axisMid.toFixed(axisMid % 1 === 0 ? 0 : 1)}%` : fmtCompact(axisMid) },
          { x: leftCenter, lbl: isPct ? '0%' : '0' },
          { x: rightCenter, lbl: isPct ? '0%' : '0' },
          { x: rightCenter + maxBarW / 2, lbl: isPct ? `${axisMid.toFixed(axisMid % 1 === 0 ? 0 : 1)}%` : fmtCompact(axisMid) },
          { x: rightCenter + maxBarW, lbl: isPct ? `${axisMax}%` : fmtCompact(axisMax) },
        ].map((tk, idx) => (
          <g key={idx}>
            <line x1={tk.x} y1={axisY} x2={tk.x} y2={axisY + 4} stroke="var(--hairline-strong)" strokeWidth="1" />
            <text x={tk.x} y={axisY + 15} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
              {tk.lbl}
            </text>
          </g>
        ))}

        {showRef && (
          <>
            <polyline fill="none" stroke="var(--ink-primary)" strokeWidth="1.6" strokeDasharray="4 3" points={refPtsH.join(' ')} />
            <polyline fill="none" stroke="var(--ink-primary)" strokeWidth="1.6" strokeDasharray="4 3" points={refPtsM.join(' ')} />
          </>
        )}
      </svg>
    </>
  );
});
