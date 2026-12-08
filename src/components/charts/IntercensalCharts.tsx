import { memo, useMemo, useState } from 'react';
import { fmtCompact, fmtInt, fmtPct, type DemografiaStats } from '../../services/data/aggregator';
import { AGE_LABELS } from '../../services/data/types';

/* ==========================================================================
   1. Arrow / Comet Chart (2 censos: dirección y magnitud del cambio)
   ========================================================================== */
export interface ArrowRow {
  label: string;
  baseVal: number | null;
  targetVal: number | null;
  note?: string;
}

export const ArrowCometChart = memo(function ArrowCometChart({
  rows,
  baseLabel,
  targetLabel,
  min = 0,
  max = 100,
  unit = '%',
  deltaUnit = ' pp',
}: {
  rows: readonly ArrowRow[];
  baseLabel: string;
  targetLabel: string;
  min?: number;
  max?: number;
  unit?: string;
  deltaUnit?: string;
}) {
  const svgW = 560;
  const padL = 132;
  const padR = 70;
  const padT = 8;
  const padB = 20;
  const rowH = 24;
  const plotW = svgW - padL - padR;
  const svgH = padT + Math.max(rows.length, 1) * rowH + padB;
  const span = Math.max(max - min, 1);
  const toX = (v: number) => padL + ((Math.min(max, Math.max(min, v)) - min) / span) * plotW;
  const ticks = [min, min + span * 0.25, min + span * 0.5, min + span * 0.75, max];

  return (
    <div className="adv-chart-wrap">
      <div className="adv-chart-legend">
        <span className="legend-dot">
          <span className="swatch-hollow" /> {baseLabel} (base)
        </span>
        <span className="legend-dot">
          <span className="swatch" style={{ background: 'var(--status-ok)' }} /> Avance → {targetLabel}
        </span>
        <span className="legend-dot">
          <span className="swatch" style={{ background: 'var(--status-danger)' }} /> Retroceso → {targetLabel}
        </span>
      </div>
      <svg className="adv-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label={`Cambio ${baseLabel} a ${targetLabel}`}>
        {ticks.map((t, tIdx) => {
          const x = toX(t);
          const anchor = tIdx === 0 ? 'start' : tIdx === ticks.length - 1 ? 'end' : 'middle';
          return (
            <g key={t}>
              <line x1={x} y1={padT} x2={x} y2={svgH - padB} stroke="var(--hairline)" strokeWidth="1" />
              <text x={x} y={svgH - 6} textAnchor={anchor} fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
                {`${Math.round(t)}${unit}`}
              </text>
            </g>
          );
        })}

        {rows.map((r, i) => {
          const y = padT + i * rowH + rowH / 2;
          if (r.baseVal === null || r.targetVal === null) {
            return (
              <g key={r.label}>
                <text x={padL - 10} y={y + 3.5} textAnchor="end" fontSize="11" fill="var(--ink-secondary)">
                  {r.label}
                </text>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="var(--hairline)" strokeDasharray="3 3" />
                <text x={padL + plotW / 2} y={y + 3.5} textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono" fill="var(--ink-tertiary)">
                  N/D en {r.baseVal === null ? baseLabel : targetLabel}
                </text>
              </g>
            );
          }

          const xa = toX(r.baseVal);
          const xb = toX(r.targetVal);
          const diff = r.targetVal - r.baseVal;
          const up = diff >= 0;
          const col = Math.abs(diff) < 0.05 ? 'var(--ink-tertiary)' : up ? 'var(--status-ok)' : 'var(--status-danger)';
          const dir = up ? 1 : -1;
          const dist = Math.abs(xb - xa);
          const tipEnd = dist > 7 ? xb - dir * 5 : xb;

          return (
            <g key={r.label}>
              <title>{`${r.label}: ${baseLabel} ${r.baseVal.toFixed(1)}${unit} → ${targetLabel} ${r.targetVal.toFixed(1)}${unit} (${up ? '+' : ''}${diff.toFixed(1)}${deltaUnit})${r.note ? ` · ${r.note}` : ''}`}</title>
              <text x={padL - 10} y={y + 3.5} textAnchor="end" fontSize="11" fill="var(--ink-primary)">
                {r.label}
              </text>
              <line x1={xa} y1={y} x2={tipEnd} y2={y} stroke={col} strokeWidth="3" strokeLinecap="round" opacity="0.88" />
              <circle cx={xa} cy={y} r="3.8" fill="var(--paper-sheet)" stroke="var(--ink-secondary)" strokeWidth="1.8" />
              {dist > 4 ? (
                <polygon points={`${xb},${y} ${xb - dir * 7},${y - 4.2} ${xb - dir * 7},${y + 4.2}`} fill={col} />
              ) : (
                <circle cx={xb} cy={y} r="4" fill={col} />
              )}
              <text
                x={svgW - padR + 8}
                y={y + 3.5}
                textAnchor="start"
                fontFamily="IBM Plex Mono"
                fontSize="10.5"
                fontWeight="600"
                fill={col}
              >
                {`${up ? '+' : ''}${diff.toFixed(1)}${deltaUnit}`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});

/* ==========================================================================
   2. Diverging Delta Bar Chart (centrado en 0)
   ========================================================================== */
export interface DivergingRow {
  label: string;
  delta: number | null;
  detail?: string;
}

export const DivergingDeltaChart = memo(function DivergingDeltaChart({
  rows,
  unit = ' pp',
}: {
  rows: readonly DivergingRow[];
  unit?: string;
}) {
  const valid = rows.filter((r) => r.delta !== null) as Array<DivergingRow & { delta: number }>;
  const sorted = [
    ...[...valid].sort((a, b) => b.delta - a.delta),
    ...rows.filter((r) => r.delta === null),
  ];

  const maxPos = Math.max(1, ...valid.map((r) => Math.max(0, r.delta)));
  const maxNeg = Math.max(1, ...valid.map((r) => Math.max(0, -r.delta)));
  const maxAbs = Math.max(maxPos, maxNeg, 2);

  const svgW = 540;
  const padL = 132;
  const negLabelGutter = 38;
  const padR = 54;
  const padT = 8;
  const padB = 20;
  const rowH = 24;
  const plotStart = padL + negLabelGutter;
  const plotW = svgW - plotStart - padR;
  const zeroRatio = Math.min(0.68, Math.max(0.24, maxNeg / (maxNeg + maxPos)));
  const zeroX = plotStart + plotW * zeroRatio;
  const posScale = (svgW - padR - zeroX) / maxAbs;
  const negScale = (zeroX - plotStart) / maxAbs;
  const svgH = padT + Math.max(sorted.length, 1) * rowH + padB;

  return (
    <div className="adv-chart-wrap">
      <svg className="adv-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label="Variación neta por indicador">
        <line x1={zeroX} y1={padT} x2={zeroX} y2={svgH - padB} stroke="var(--ink-secondary)" strokeWidth="1.2" opacity="0.55" />
        <text x={zeroX} y={svgH - 6} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
          {`0${unit}`}
        </text>
        {sorted.map((r, i) => {
          const y = padT + i * rowH + 6;
          if (r.delta === null) {
            return (
              <g key={r.label}>
                <text x={padL - 10} y={y + 12} textAnchor="end" fontSize="11" fill="var(--ink-secondary)">
                  {r.label}
                </text>
                <text x={zeroX + 8} y={y + 12} fontSize="10" fontFamily="IBM Plex Mono" fill="var(--ink-tertiary)">
                  N/D
                </text>
              </g>
            );
          }
          const up = r.delta >= 0;
          const barW = Math.max(2, Math.abs(r.delta) * (up ? posScale : negScale));
          const x = up ? zeroX : zeroX - barW;
          const col = Math.abs(r.delta) < 0.05 ? 'var(--ink-tertiary)' : up ? 'var(--status-ok)' : 'var(--status-danger)';
          const lblX = up ? x + barW + 5 : x - 5;
          const anchor = up ? 'start' : 'end';
          return (
            <g key={r.label}>
              <title>{`${r.label}: ${up ? '+' : ''}${r.delta.toFixed(1)}${unit}${r.detail ? ` (${r.detail})` : ''}`}</title>
              <text x={padL - 10} y={y + 12} textAnchor="end" fontSize="11" fill="var(--ink-primary)">
                {r.label}
              </text>
              <rect x={x} y={y} width={barW} height="14" rx="3" fill={col} opacity="0.86" />
              <text x={lblX} y={y + 11} textAnchor={anchor} fontFamily="IBM Plex Mono" fontSize="10" fontWeight="600" fill={col}>
                {`${up ? '+' : ''}${r.delta.toFixed(1)}`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});

/* ==========================================================================
   3. Overlaid Population Pyramid (barras sólidas censo final + contorno base)
   ========================================================================== */
export const CompactPyramidChart = memo(function CompactPyramidChart({
  dem,
  yearLabel,
  mode = 'pct',
  sharedAxisMax,
}: {
  dem: DemografiaStats | null;
  yearLabel: string;
  mode?: 'pct' | 'abs';
  sharedAxisMax?: number;
}) {
  if (!dem) {
    return <p className="ic-empty">Sin registro demográfico en {yearLabel}.</p>;
  }

  const isPct = mode === 'pct';
  const valsH = dem.edadH.map((v) => (isPct ? (v / (dem.total || 1)) * 100 : v));
  const valsM = dem.edadM.map((v) => (isPct ? (v / (dem.total || 1)) * 100 : v));
  const localMax = Math.max(...valsH, ...valsM, 1);
  const axisMax = sharedAxisMax ?? (isPct ? Math.max(2, Math.ceil(localMax)) : localMax);

  const svgW = 420;
  const midX = 210;
  const rowH = 21.5;
  const topPad = 16;
  const leftC = midX - 24;
  const rightC = midX + 24;
  const labelGutter = 35;
  const maxBarW = leftC - labelGutter - 5;
  const axisY = topPad + 18 * rowH + 6;
  const svgH = axisY + 20;
  const ticks = [0.5, 1];
  const yDivSenior = topPad + 5 * rowH - 1;
  const yDivYouth = topPad + 15 * rowH - 1;

  const fmtTip = (v: number) => (isPct ? `${v.toFixed(1)}%` : fmtCompact(v));

  return (
    <svg className="adv-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label={`Pirámide ${yearLabel}`}>
      {/* Vertical scale grid lines */}
      {ticks.map((t) => {
        const dx = t * maxBarW;
        const tv = axisMax * t;
        const lbl = isPct ? `${tv.toFixed(0)}%` : fmtCompact(tv);
        return (
          <g key={t}>
            <line x1={leftC - dx} y1={topPad} x2={leftC - dx} y2={axisY} stroke="var(--hairline)" strokeDasharray="2 2" />
            <line x1={rightC + dx} y1={topPad} x2={rightC + dx} y2={axisY} stroke="var(--hairline)" strokeDasharray="2 2" />
            <text x={leftC - dx} y={axisY + 13} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
              {lbl}
            </text>
            <text x={rightC + dx} y={axisY + 13} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
              {lbl}
            </text>
          </g>
        );
      })}

      {/* Vital stage dividers (65+ / 15-64 / 0-14) */}
      <line x1="6" y1={yDivSenior} x2={svgW - 6} y2={yDivSenior} stroke="var(--hairline-strong)" strokeWidth="0.9" strokeDasharray="3 3" />
      <line x1="6" y1={yDivYouth} x2={svgW - 6} y2={yDivYouth} stroke="var(--hairline-strong)" strokeWidth="0.9" strokeDasharray="3 3" />

      <line x1={leftC} y1={topPad} x2={leftC} y2={axisY} stroke="var(--hairline-strong)" />
      <line x1={rightC} y1={topPad} x2={rightC} y2={axisY} stroke="var(--hairline-strong)" />

      {AGE_LABELS.map((_, idx) => {
        const i = 17 - idx;
        const lbl = AGE_LABELS[i];
        const y = topPad + idx * rowH;
        const wH = (valsH[i] / axisMax) * maxBarW;
        const wM = (valsM[i] / axisMax) * maxBarW;
        return (
          <g key={lbl}>
            <text x={midX} y={y + 14} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fontWeight="600" fill="var(--ink-secondary)">
              {lbl}
            </text>
            <rect x={leftC - wH} y={y + 2} width={wH} height={rowH - 4} rx="1.5" fill="var(--male-color)" opacity="0.88">
              <title>{`${yearLabel} · ${lbl} Hombres: ${isPct ? `${valsH[i].toFixed(2)}%` : fmtInt(valsH[i])}`}</title>
            </rect>
            <text x={leftC - wH - 3} y={y + 14} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9" fill="var(--ink-tertiary)">
              {fmtTip(valsH[i])}
            </text>
            <rect x={rightC} y={y + 2} width={wM} height={rowH - 4} rx="1.5" fill="var(--female-color)" opacity="0.88">
              <title>{`${yearLabel} · ${lbl} Mujeres: ${isPct ? `${valsM[i].toFixed(2)}%` : fmtInt(valsM[i])}`}</title>
            </rect>
            <text x={rightC + wM + 3} y={y + 14} textAnchor="start" fontFamily="IBM Plex Mono" fontSize="9" fill="var(--ink-tertiary)">
              {fmtTip(valsM[i])}
            </text>
          </g>
        );
      })}

      <text x={leftC - 6} y={topPad - 4} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--male-color)">
        ← Hombres
      </text>
      <text x={rightC + 6} y={topPad - 4} textAnchor="start" fontSize="10" fontWeight="700" fill="var(--female-color)">
        Mujeres →
      </text>
      <text x={midX} y={axisY + 13} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9" fill="var(--ink-tertiary)">
        0
      </text>
    </svg>
  );
});

export interface LayeredPyramidSeries {
  year: string;
  dem: DemografiaStats;
  color: string;
}

/**
 * Overlapped Difference Pyramid: for each age-sex bar, draws censuses sorted from
 * largest to smallest so only the protruding differences of each census peek out
 * in its distinct color (inspired by classic demographic overlay pyramids).
 */
export const LayeredDiffPyramidChart = memo(function LayeredDiffPyramidChart({
  series,
  mode = 'pct',
}: {
  series: readonly LayeredPyramidSeries[];
  mode?: 'pct' | 'abs';
}) {
  const isPct = mode === 'pct';
  const [hiddenYears, setHiddenYears] = useState<Record<string, boolean>>({});

  const toggleYear = (year: string) => {
    setHiddenYears((prev) => {
      const nextHidden = !prev[year];
      if (nextHidden) {
        const visibleCount = series.filter((s) => !prev[s.year]).length;
        if (visibleCount <= 1) return prev; // Keep at least 1 census visible
      }
      return { ...prev, [year]: nextHidden };
    });
  };

  const computed = useMemo(() => {
    if (series.length === 0) return null;
    const norm = series.map((s) => ({
      year: s.year,
      color: s.color,
      h: s.dem.edadH.map((v) => (isPct ? (v / (s.dem.total || 1)) * 100 : v)),
      m: s.dem.edadM.map((v) => (isPct ? (v / (s.dem.total || 1)) * 100 : v)),
    }));
    const rawMax = Math.max(1, ...norm.flatMap((n) => [...n.h, ...n.m]));
    const axisMax = isPct ? Math.max(2, Math.ceil(rawMax)) : rawMax;
    return { norm, axisMax };
  }, [series, isPct]);

  if (!computed) {
    return <p className="ic-empty">Sin datos demográficos para solapar.</p>;
  }

  const { norm, axisMax } = computed;
  const visibleNorm = norm.filter((s) => !hiddenYears[s.year]);
  const svgW = 720;
  const midX = 360;
  const rowH = 22;
  const topPad = 16;
  const leftC = midX - 28;
  const rightC = midX + 28;
  const tipGutter = 40;
  const maxBarW = leftC - tipGutter - 6;
  const axisY = topPad + 18 * rowH + 6;
  const svgH = axisY + 20;
  const ticks = [0.25, 0.5, 0.75, 1];
  const fmtTip = (v: number) => (isPct ? `${v.toFixed(1)}%` : fmtCompact(v));

  return (
    <div className="adv-chart-wrap">
      <div className="pyr-layer-toggles" role="group" aria-label="Activar o desactivar censos en la pirámide">
        {norm.map((s) => {
          const isOff = Boolean(hiddenYears[s.year]);
          return (
            <button
              key={s.year}
              type="button"
              className={`pyr-layer-btn${isOff ? ' is-off' : ''}`}
              aria-pressed={!isOff}
              onClick={() => toggleYear(s.year)}
              title={isOff ? `Mostrar Censo ${s.year}` : `Ocultar Censo ${s.year}`}
            >
              <span className="swatch" style={{ background: isOff ? 'transparent' : s.color, border: `2px solid ${s.color}` }} />
              <span>Censo {s.year}</span>
            </button>
          );
        })}
      </div>

      <svg className="adv-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label="Pirámide poblacional solapada por capas">
        {ticks.map((t) => {
          const dx = t * maxBarW;
          const v = axisMax * t;
          const lbl = isPct ? `${v.toFixed(0)}%` : fmtCompact(v);
          return (
            <g key={t}>
              <line x1={leftC - dx} y1={topPad} x2={leftC - dx} y2={axisY} stroke="var(--hairline)" strokeDasharray="2 2" />
              <line x1={rightC + dx} y1={topPad} x2={rightC + dx} y2={axisY} stroke="var(--hairline)" strokeDasharray="2 2" />
              <text x={leftC - dx} y={axisY + 14} textAnchor={t === 1 ? 'start' : 'middle'} fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
                {lbl}
              </text>
              <text x={rightC + dx} y={axisY + 14} textAnchor={t === 1 ? 'end' : 'middle'} fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
                {lbl}
              </text>
            </g>
          );
        })}

        <line x1={leftC} y1={topPad} x2={leftC} y2={axisY} stroke="var(--hairline-strong)" />
        <line x1={rightC} y1={topPad} x2={rightC} y2={axisY} stroke="var(--hairline-strong)" />

        {AGE_LABELS.map((_, idx) => {
          const i = 17 - idx;
          const lbl = AGE_LABELS[i];
          const y = topPad + idx * rowH;

          // Fixed chronological layering among visible censuses: 2001 -> 2011 -> 2024
          const layersH = visibleNorm.map((s) => ({ year: s.year, color: s.color, val: s.h[i] }));
          const layersM = visibleNorm.map((s) => ({ year: s.year, color: s.color, val: s.m[i] }));
          const maxRowH = Math.max(...layersH.map((b) => b.val), 0);
          const maxRowM = Math.max(...layersM.map((b) => b.val), 0);
          const topVisibleH = layersH[layersH.length - 1]?.val ?? 0;
          const topVisibleM = layersM[layersM.length - 1]?.val ?? 0;

          const tipH = `${lbl} Hombres · ${visibleNorm.map((s) => `${s.year}: ${isPct ? `${s.h[i].toFixed(2)}%` : fmtInt(s.h[i])}`).join(' | ')}`;
          const tipM = `${lbl} Mujeres · ${visibleNorm.map((s) => `${s.year}: ${isPct ? `${s.m[i].toFixed(2)}%` : fmtInt(s.m[i])}`).join(' | ')}`;

          return (
            <g key={lbl}>
              <text x={midX} y={y + 14.5} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10" fontWeight="600" fill="var(--ink-secondary)">
                {lbl}
              </text>
              <g>
                <title>{tipH}</title>
                {layersH.map((b) => {
                  const bw = (b.val / axisMax) * maxBarW;
                  return (
                    <rect
                      key={`${lbl}-h-${b.year}`}
                      x={leftC - bw}
                      y={y + 2}
                      width={bw}
                      height={rowH - 4}
                      rx="1.5"
                      fill={b.color}
                      stroke="var(--paper-sheet)"
                      strokeWidth="0.6"
                    />
                  );
                })}
              </g>
              <text
                x={leftC - (maxRowH / axisMax) * maxBarW - 4}
                y={y + 14.5}
                textAnchor="end"
                fontFamily="IBM Plex Mono"
                fontSize="9.5"
                fill="var(--ink-tertiary)"
              >
                {fmtTip(topVisibleH)}
              </text>
              <g>
                <title>{tipM}</title>
                {layersM.map((b) => {
                  const bw = (b.val / axisMax) * maxBarW;
                  return (
                    <rect
                      key={`${lbl}-m-${b.year}`}
                      x={rightC}
                      y={y + 2}
                      width={bw}
                      height={rowH - 4}
                      rx="1.5"
                      fill={b.color}
                      stroke="var(--paper-sheet)"
                      strokeWidth="0.6"
                    />
                  );
                })}
              </g>
              <text
                x={rightC + (maxRowM / axisMax) * maxBarW + 4}
                y={y + 14.5}
                textAnchor="start"
                fontFamily="IBM Plex Mono"
                fontSize="9.5"
                fill="var(--ink-tertiary)"
              >
                {fmtTip(topVisibleM)}
              </text>
            </g>
          );
        })}

        <text x={leftC - 10} y={topPad - 4} textAnchor="end" fontSize="10.5" fontWeight="700" fill="var(--ink-secondary)">
          ← Hombres
        </text>
        <text x={rightC + 10} y={topPad - 4} textAnchor="start" fontSize="10.5" fontWeight="700" fill="var(--ink-secondary)">
          Mujeres →
        </text>
      </svg>
    </div>
  );
});

export const OverlaidPyramidChart = memo(function OverlaidPyramidChart({
  baseDem,
  targetDem,
  baseLabel,
  targetLabel,
  mode = 'pct',
}: {
  baseDem: DemografiaStats | null;
  targetDem: DemografiaStats | null;
  baseLabel: string;
  targetLabel: string;
  mode?: 'pct' | 'abs';
}) {
  if (!targetDem) {
    return <p className="ic-empty">Sin datos demográficos para {targetLabel} en este territorio.</p>;
  }

  const isPct = mode === 'pct';
  const tH = targetDem.edadH.map((v) => (isPct ? (v / (targetDem.total || 1)) * 100 : v));
  const tM = targetDem.edadM.map((v) => (isPct ? (v / (targetDem.total || 1)) * 100 : v));
  const bH = baseDem ? baseDem.edadH.map((v) => (isPct ? (v / (baseDem.total || 1)) * 100 : v)) : [];
  const bM = baseDem ? baseDem.edadM.map((v) => (isPct ? (v / (baseDem.total || 1)) * 100 : v)) : [];

  const maxRaw = Math.max(...tH, ...tM, ...(baseDem ? [...bH, ...bM] : [0]), 1);
  const axisMax = isPct ? Math.max(2, Math.ceil(maxRaw)) : maxRaw;

  const svgW = 740;
  const midX = 370;
  const rowH = 22.5;
  const topPad = 20;
  const leftC = midX - 32;
  const rightC = midX + 32;
  const maxBarW = 245;
  const axisY = topPad + 18 * rowH + 6;
  const svgH = axisY + 22;

  const basePtsH: string[] = [];
  const basePtsM: string[] = [];
  if (baseDem) {
    for (let i = 17; i >= 0; i--) {
      const y = topPad + (17 - i) * rowH + (rowH - 4) / 2;
      basePtsH.push(`${leftC - (bH[i] / axisMax) * maxBarW},${y}`);
      basePtsM.push(`${rightC + (bM[i] / axisMax) * maxBarW},${y}`);
    }
  }

  return (
    <div className="adv-chart-wrap">
      <div className="adv-chart-legend">
        <span className="legend-dot">
          <span className="swatch" style={{ background: 'var(--male-color)' }} /> Hombres {targetLabel}
        </span>
        <span className="legend-dot">
          <span className="swatch" style={{ background: 'var(--female-color)' }} /> Mujeres {targetLabel}
        </span>
        {baseDem && (
          <span className="legend-dot">
            <span className="swatch-dashed" /> Contorno {baseLabel}
          </span>
        )}
      </div>

      <svg className="adv-svg ic-svg-pyramid" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label={`Pirámide superpuesta ${baseLabel} vs ${targetLabel}`}>
        <line x1={leftC} y1={topPad} x2={leftC} y2={axisY} stroke="var(--hairline-strong)" />
        <line x1={rightC} y1={topPad} x2={rightC} y2={axisY} stroke="var(--hairline-strong)" />

        {AGE_LABELS.map((_, idx) => {
          const i = 17 - idx;
          const lbl = AGE_LABELS[i];
          const y = topPad + idx * rowH;
          const wH = (tH[i] / axisMax) * maxBarW;
          const wM = (tM[i] / axisMax) * maxBarW;
          const tipH = `${lbl} Hombres · ${targetLabel}: ${isPct ? `${tH[i].toFixed(2)}%` : fmtInt(tH[i])}${baseDem ? ` | ${baseLabel}: ${isPct ? `${bH[i].toFixed(2)}%` : fmtInt(bH[i])}` : ''}`;
          const tipM = `${lbl} Mujeres · ${targetLabel}: ${isPct ? `${tM[i].toFixed(2)}%` : fmtInt(tM[i])}${baseDem ? ` | ${baseLabel}: ${isPct ? `${bM[i].toFixed(2)}%` : fmtInt(bM[i])}` : ''}`;
          return (
            <g key={lbl}>
              <text x={midX} y={y + 13.5} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-secondary)">
                {lbl}
              </text>
              <rect x={leftC - wH} y={y + 2} width={wH} height={rowH - 5} rx="2" fill="var(--male-color)" opacity="0.82">
                <title>{tipH}</title>
              </rect>
              <rect x={rightC} y={y + 2} width={wM} height={rowH - 5} rx="2" fill="var(--female-color)" opacity="0.82">
                <title>{tipM}</title>
              </rect>
            </g>
          );
        })}

        {baseDem && (
          <>
            <polyline points={basePtsH.join(' ')} fill="none" stroke="var(--ink-primary)" strokeWidth="2" strokeDasharray="5 3" opacity="0.85" />
            <polyline points={basePtsM.join(' ')} fill="none" stroke="var(--ink-primary)" strokeWidth="2" strokeDasharray="5 3" opacity="0.85" />
          </>
        )}

        <text x={leftC - maxBarW} y={axisY + 14} textAnchor="start" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
          {isPct ? `${axisMax}%` : fmtCompact(axisMax)}
        </text>
        <text x={leftC - maxBarW / 2} y={axisY + 14} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
          Hombres
        </text>
        <text x={rightC + maxBarW / 2} y={axisY + 14} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
          Mujeres
        </text>
        <text x={rightC + maxBarW} y={axisY + 14} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
          {isPct ? `${axisMax}%` : fmtCompact(axisMax)}
        </text>
      </svg>
    </div>
  );
});

/* ==========================================================================
   4. 100% Stacked Area Chart (evolución composicional 2001 · 2011 · 2024)
   ========================================================================== */
export interface StackedAreaYear {
  year: string;
  values: number[]; // sums to ~100
}

export const StackedArea100Chart = memo(function StackedArea100Chart({
  seriesLabels,
  seriesColors,
  data,
}: {
  seriesLabels: readonly string[];
  seriesColors: readonly string[];
  data: readonly StackedAreaYear[];
}) {
  if (data.length < 2) {
    return <p className="ic-empty">Se requieren al menos 2 censos con registro.</p>;
  }

  const first = data[0];
  const last = data[data.length - 1];

  return (
    <div className="sb100-wrap">
      <div className="sb100-bars">
        {data.map((row) => (
          <div key={row.year} className="sb100-row">
            <span className="sb100-year">{row.year}</span>
            <div className="sb100-track" role="img" aria-label={`Composición ${row.year}`}>
              {seriesLabels.map((lbl, idx) => {
                const v = Math.max(0, row.values[idx] || 0);
                if (v < 0.2) return null;
                return (
                  <div
                    key={lbl}
                    className="sb100-seg"
                    style={{ width: `${v}%`, background: seriesColors[idx] }}
                    title={`${row.year} · ${lbl}: ${v.toFixed(1)}%`}
                  >
                    {v >= 11 ? <span>{`${v.toFixed(0)}%`}</span> : null}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="sb100-legend">
        {seriesLabels.map((lbl, idx) => {
          const v0 = first.values[idx] || 0;
          const v1 = last.values[idx] || 0;
          const diff = v1 - v0;
          const tone = diff > 0.05 ? 'is-pos' : diff < -0.05 ? 'is-neg' : 'is-flat';
          return (
            <div key={lbl} className="sb100-leg-item">
              <span className="sb100-leg-name">
                <span className="swatch" style={{ background: seriesColors[idx] }} />
                <span>{lbl}</span>
              </span>
              <span className="sb100-leg-vals">
                <strong>{`${v1.toFixed(1)}%`}</strong>
                <span className={`sb100-leg-diff ${tone}`}>{`${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp`}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ==========================================================================
   5. Small Multiples Grid (cuadrícula de mini-líneas 2001–2011–2024)
   ========================================================================== */
export interface SmallMultipleItem {
  label: string;
  points: Array<{ year: string; value: number | null }>;
  note?: string;
}

export const SmallMultiplesGrid = memo(function SmallMultiplesGrid({
  items,
}: {
  items: readonly SmallMultipleItem[];
}) {
  return (
    <div className="sm-grid">
      {items.map((item) => {
        const valid = item.points.filter((p): p is { year: string; value: number } => p.value !== null);
        const first = valid[0]?.value ?? null;
        const last = valid[valid.length - 1]?.value ?? null;
        const diff = first !== null && last !== null && valid.length >= 2 ? last - first : null;
        const isPos = diff !== null && diff > 0.05;
        const isNeg = diff !== null && diff < -0.05;
        const toneClass = isPos ? 'is-pos' : isNeg ? 'is-neg' : 'is-flat';
        const col = isPos ? 'var(--status-ok)' : isNeg ? 'var(--status-danger)' : 'var(--accent-ink)';

        const minRaw = valid.length ? Math.min(...valid.map((v) => v.value)) : 0;
        const maxRaw = valid.length ? Math.max(...valid.map((v) => v.value)) : 100;
        const mid = (minRaw + maxRaw) / 2;
        const halfSpan = Math.max((maxRaw - minRaw) / 2 + 6, 10);
        const yMin = Math.max(0, mid - halfSpan);
        const yMax = Math.min(100, mid + halfSpan);
        const ySpan = Math.max(yMax - yMin, 1);

        const w = 300;
        const h = 76;
        const padL = 22;
        const padR = 22;
        const padT = 18;
        const padB = 18;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        const toX = (idx: number) => padL + (item.points.length <= 1 ? plotW / 2 : (idx / (item.points.length - 1)) * plotW);
        const toY = (v: number) => padT + ((yMax - v) / ySpan) * plotH;

        const plotted = item.points
          .map((p, idx) => (p.value !== null ? { x: toX(idx), y: toY(p.value), year: p.year, value: p.value } : null))
          .filter((x): x is { x: number; y: number; year: string; value: number } => Boolean(x));

        const linePts = plotted.map((p) => `${p.x},${p.y}`).join(' ');
        const areaPts =
          plotted.length >= 2
            ? `${plotted[0].x},${padT + plotH} ${linePts} ${plotted[plotted.length - 1].x},${padT + plotH}`
            : '';

        return (
          <div key={item.label} className="sm-card" title={item.note}>
            <div className="sm-card-head">
              <span className="sm-card-title">{item.label}</span>
              <div className="sm-card-metrics">
                <span className="sm-card-hero">{last === null ? 'N/D' : `${last.toFixed(1)}%`}</span>
                <span className={`sm-card-pill ${toneClass}`}>
                  {diff === null ? 'N/D' : `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp`}
                </span>
              </div>
            </div>
            <svg className="sm-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Evolución de ${item.label}`}>
              <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="var(--hairline)" />
              {areaPts && <polygon points={areaPts} fill={col} opacity="0.11" />}
              {plotted.length >= 2 && (
                <polyline points={linePts} fill="none" stroke={col} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              )}
              {item.points.map((p, idx) => {
                const x = toX(idx);
                const isFirst = idx === 0 && item.points.length > 1;
                const isLast = idx === item.points.length - 1;
                const xAnchor = isFirst ? 'start' : isLast ? 'end' : 'middle';
                return (
                  <g key={p.year}>
                    <text x={x} y={h - 3} textAnchor={xAnchor} fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
                      {p.year}
                    </text>
                    {p.value !== null ? (
                      <>
                        <circle
                          cx={x}
                          cy={toY(p.value)}
                          r={isLast ? 4 : 3.2}
                          fill={isLast ? col : 'var(--paper-sheet)'}
                          stroke={col}
                          strokeWidth="2"
                        />
                        <text
                          x={x}
                          y={Math.max(12, toY(p.value) - 7)}
                          textAnchor={xAnchor}
                          fontFamily="IBM Plex Mono"
                          fontSize="10.5"
                          fontWeight={isLast ? 700 : 500}
                          fill={isLast ? 'var(--ink-primary)' : 'var(--ink-secondary)'}
                        >
                          {`${p.value.toFixed(1)}%`}
                        </text>
                      </>
                    ) : (
                      <text x={x} y={padT + plotH / 2 + 3} textAnchor={xAnchor} fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-muted)">
                        N/D
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
    </div>
  );
});

/* ==========================================================================
   6. Slopegraph (2 censos: entidades o municipios)
   ========================================================================== */
export interface SlopeItem {
  cod: string;
  name: string;
  vA: number;
  vB: number;
}

const SERIES_PALETTE = [
  'var(--series-0)',
  'var(--series-1)',
  'var(--series-2)',
  'var(--series-3)',
  'var(--series-4)',
  'var(--series-5)',
  'var(--series-6)',
  'var(--series-7)',
  'var(--series-8)',
  'var(--series-9)',
];

function resolveLabelCollisions(
  rawYs: number[],
  minGap: number,
  minY: number,
  maxY: number
): number[] {
  const indexed = rawYs.map((y, idx) => ({ idx, y }));
  indexed.sort((a, b) => a.y - b.y);
  for (let i = 1; i < indexed.length; i++) {
    if (indexed[i].y - indexed[i - 1].y < minGap) {
      indexed[i].y = indexed[i - 1].y + minGap;
    }
  }
  const last = indexed[indexed.length - 1];
  if (last && last.y > maxY) {
    last.y = maxY;
    for (let i = indexed.length - 2; i >= 0; i--) {
      if (indexed[i + 1].y - indexed[i].y < minGap) {
        indexed[i].y = indexed[i + 1].y - minGap;
      }
    }
  }
  if (indexed[0] && indexed[0].y < minY) {
    indexed[0].y = minY;
    for (let i = 1; i < indexed.length; i++) {
      if (indexed[i].y - indexed[i - 1].y < minGap) {
        indexed[i].y = indexed[i - 1].y + minGap;
      }
    }
  }
  const out = new Array<number>(rawYs.length);
  for (const item of indexed) out[item.idx] = item.y;
  return out;
}

function fmtSlopeCompact(v: number, formatVal: (n: number) => string): string {
  if (Math.abs(v) >= 10_000) return fmtCompact(v);
  return formatVal(v);
}

export const SlopegraphChart = memo(function SlopegraphChart({
  items,
  labelA,
  labelB,
  formatVal,
  selectedCode,
  onSelect,
}: {
  items: readonly SlopeItem[];
  labelA: string;
  labelB: string;
  formatVal: (v: number) => string;
  selectedCode?: string;
  onSelect?: (cod: string) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const w = 480;
  const h = 360;
  const x1 = 162;
  const x2 = 318;
  const padT = 36;
  const padB = 22;

  const layout = useMemo(() => {
    const visible = items.slice(0, 8);
    if (visible.length === 0) return null;
    const allVals = visible.flatMap((it) => [it.vA, it.vB]);
    const minV = Math.min(...allVals);
    const maxV = Math.max(...allVals);
    const span = Math.max(maxV - minV, 0.001);
    const plotH = h - padT - padB;
    const toY = (v: number) => padT + ((maxV - v) / span) * plotH;
    const rawLeft = visible.map((it) => toY(it.vA));
    const rawRight = visible.map((it) => toY(it.vB));
    const leftLabelYs = resolveLabelCollisions(rawLeft, 20, padT, h - padB);
    const rightLabelYs = resolveLabelCollisions(rawRight, 20, padT, h - padB);
    return { visible, rawLeft, rawRight, leftLabelYs, rightLabelYs };
  }, [items]);

  if (!layout) return <p className="ic-empty">Sin territorios comparables en este par de censos.</p>;

  const { visible, rawLeft, rawRight, leftLabelYs, rightLabelYs } = layout;
  const active = hovered ?? selectedCode ?? null;

  return (
    <svg className="adv-svg ic-svg-slope" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Slopegraph ${labelA} a ${labelB}`}>
      <text x={x1} y="18" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11.5" fontWeight="700" fill="var(--ink-primary)">
        {labelA}
      </text>
      <text x={x2} y="18" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11.5" fontWeight="700" fill="var(--ink-primary)">
        {labelB}
      </text>
      <line x1={x1} y1={padT - 6} x2={x1} y2={h - padB + 6} stroke="var(--hairline-strong)" />
      <line x1={x2} y1={padT - 6} x2={x2} y2={h - padB + 6} stroke="var(--hairline-strong)" />

      {visible.map((it, idx) => {
        const y1 = rawLeft[idx];
        const y2 = rawRight[idx];
        const ly1 = leftLabelYs[idx];
        const ly2 = rightLabelYs[idx];
        const col = SERIES_PALETTE[idx % SERIES_PALETTE.length];
        const isHi = active === it.cod;
        const isDim = Boolean(active) && !isHi;
        const opacity = isDim ? 0.18 : 0.94;
        const vAStr = fmtSlopeCompact(it.vA, formatVal);
        const vBStr = fmtSlopeCompact(it.vB, formatVal);
        const shortName = it.name.length > 13 ? `${it.name.slice(0, 12)}…` : it.name;

        return (
          <g
            key={it.cod}
            className={onSelect ? 'u-pointer' : undefined}
            onMouseEnter={() => setHovered(it.cod)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => onSelect?.(it.cod)}
          >
            <title>{`${it.name}: ${labelA} ${formatVal(it.vA)} → ${labelB} ${formatVal(it.vB)}`}</title>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={isHi ? 3.2 : 2.1} opacity={opacity} />
            <circle cx={x1} cy={y1} r={isHi ? 4.8 : 3.6} fill={col} opacity={opacity} />
            <circle cx={x2} cy={y2} r={isHi ? 4.8 : 3.6} fill={col} opacity={opacity} />
            {Math.abs(ly1 - y1) > 3 && (
              <line x1={x1 - 5} y1={y1} x2={x1 - 16} y2={ly1} stroke={col} strokeWidth="0.9" opacity={opacity * 0.55} />
            )}
            {Math.abs(ly2 - y2) > 3 && (
              <line x1={x2 + 5} y1={y2} x2={x2 + 16} y2={ly2} stroke={col} strokeWidth="0.9" opacity={opacity * 0.55} />
            )}
            <text x={x1 - 18} y={ly1 + 3.5} textAnchor="end" fontSize="10.5" fontWeight={isHi ? 700 : 500} fill="var(--ink-primary)" opacity={opacity}>
              <tspan fill="var(--ink-secondary)">{shortName} </tspan>
              <tspan fontFamily="IBM Plex Mono" fontWeight="600">{vAStr}</tspan>
            </text>
            <text x={x2 + 18} y={ly2 + 3.5} textAnchor="start" fontSize="10.5" fontWeight={isHi ? 700 : 500} fill="var(--ink-primary)" opacity={opacity}>
              <tspan fontFamily="IBM Plex Mono" fontWeight="600" fill={col}>{vBStr}</tspan>
              <tspan fill="var(--ink-secondary)"> {shortName}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
});

/* ==========================================================================
   7. Bump Chart (cambios de ranking en 2 o 3+ censos)
   ========================================================================== */
export interface BumpSeries {
  cod: string;
  name: string;
  ranks: Array<{ year: string; rank: number | null; valLabel: string }>;
}

export const BumpChart = memo(function BumpChart({
  years,
  series,
  selectedCode,
  onSelect,
}: {
  years: readonly string[];
  series: readonly BumpSeries[];
  selectedCode?: string;
  onSelect?: (cod: string) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const w = 460;
  const rowH = 29;
  const padL = 118;
  const padR = 54;
  const padT = 30;
  const padB = 14;

  const layout = useMemo(() => {
    if (series.length === 0 || years.length < 2) return null;
    const maxRank = Math.max(
      series.length,
      ...series.flatMap((s) => s.ranks.map((r) => r.rank ?? 0))
    );
    const h = padT + maxRank * rowH + padB;
    const plotW = w - padL - padR;
    const xs = years.map((_, i) => padL + (i / (years.length - 1)) * plotW);
    const toY = (rank: number) => padT + (rank - 1) * rowH + 10;
    const prepared = series.map((s) => {
      const validPts = s.ranks
        .map((r, i) => (r.rank !== null ? `${xs[i]},${toY(r.rank)}` : null))
        .filter(Boolean)
        .join(' ');
      const firstValid = s.ranks.find((r) => r.rank !== null);
      let lastValid: { year: string; rank: number | null; valLabel: string } | undefined;
      for (let i = s.ranks.length - 1; i >= 0; i--) {
        if (s.ranks[i].rank !== null) {
          lastValid = s.ranks[i];
          break;
        }
      }
      return { s, validPts, firstValid, lastValid };
    });
    return { h, xs, toY, prepared };
  }, [series, years]);

  if (!layout) {
    return <p className="ic-empty">Se requieren al menos 2 censos para trazar el ranking histórico.</p>;
  }

  const { h, xs, toY, prepared } = layout;
  const active = hovered ?? selectedCode ?? null;

  return (
    <svg className="adv-svg ic-svg-bump" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Evolución de posiciones en el ranking">
      {years.map((y, i) => (
        <g key={y}>
          <line x1={xs[i]} y1={padT - 4} x2={xs[i]} y2={h - padB} stroke="var(--hairline)" />
          <text x={xs[i]} y="16" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11.5" fontWeight="700" fill="var(--ink-primary)">
            {y}
          </text>
        </g>
      ))}

      {prepared.map(({ s, validPts, firstValid, lastValid }, idx) => {
        const col = SERIES_PALETTE[idx % SERIES_PALETTE.length];
        const isHi = active === s.cod;
        const isDim = Boolean(active) && !isHi;
        const opacity = isDim ? 0.2 : 0.94;

        return (
          <g
            key={s.cod}
            className={onSelect ? 'u-pointer' : undefined}
            onMouseEnter={() => setHovered(s.cod)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => onSelect?.(s.cod)}
          >
            <title>{`${s.name}: ${s.ranks.map((r) => `${r.year} #${r.rank ?? 'N/D'} (${r.valLabel})`).join(' → ')}`}</title>
            {validPts && <polyline points={validPts} fill="none" stroke={col} strokeWidth={isHi ? 3.5 : 2.3} opacity={opacity} />}
            {s.ranks.map((r, i) =>
              r.rank !== null ? (
                <circle key={r.year} cx={xs[i]} cy={toY(r.rank)} r={isHi ? 5 : 4} fill={col} opacity={opacity} />
              ) : null
            )}
            {firstValid?.rank && (
              <text x={xs[0] - 8} y={toY(firstValid.rank) + 3.5} textAnchor="end" fontSize="10.5" fontWeight={isHi ? 700 : 500} fill="var(--ink-primary)" opacity={opacity}>
                {`#${firstValid.rank} ${s.name.slice(0, 13)}`}
              </text>
            )}
            {lastValid?.rank && (
              <text x={xs[xs.length - 1] + 8} y={toY(lastValid.rank) + 3.5} textAnchor="start" fontFamily="IBM Plex Mono" fontSize="10.5" fontWeight="700" fill={col} opacity={opacity}>
                {`#${lastValid.rank}`}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
});

/* ==========================================================================
   8. Connected Scatterplot (trayectorias 2001 → 2011 → 2024 en Análisis)
   ========================================================================== */
export interface ConnectedScatterTrail {
  cod: string;
  name: string;
  points: Array<{ year: string; x: number; y: number }>;
}

export const ConnectedScatterChart = memo(function ConnectedScatterChart({
  trails,
  xLabel,
  yLabel,
  xUnit,
  yUnit,
  onSelect,
}: {
  trails: readonly ConnectedScatterTrail[];
  xLabel: string;
  yLabel: string;
  xUnit: string;
  yUnit: string;
  onSelect?: (cod: string) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const w = 680;
  const h = 360;
  const mL = 56;
  const mR = 32;
  const mT = 20;
  const mB = 44;
  const pW = w - mL - mR;
  const pH = h - mT - mB;

  const layout = useMemo(() => {
    const allPts = trails.flatMap((t) => t.points);
    if (allPts.length === 0) return null;
    const minX = Math.min(...allPts.map((p) => p.x));
    const maxX = Math.max(...allPts.map((p) => p.x));
    const minY = Math.min(...allPts.map((p) => p.y));
    const maxY = Math.max(...allPts.map((p) => p.y));
    const padX = Math.max((maxX - minX) * 0.08, 1);
    const padY = Math.max((maxY - minY) * 0.08, 1);
    const x0 = Math.max(0, minX - padX);
    const x1 = maxX + padX;
    const y0 = Math.max(0, minY - padY);
    const y1 = maxY + padY;
    const toX = (v: number) => mL + ((v - x0) / Math.max(x1 - x0, 0.001)) * pW;
    const toY = (v: number) => mT + ((y1 - v) / Math.max(y1 - y0, 0.001)) * pH;
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => x0 + t * (x1 - x0));
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => y0 + t * (y1 - y0));

    // Rank top 6 trails by total displacement so labels show the biggest movers
    const topMoverCods = new Set(
      [...trails]
        .map((tr) => {
          const p0 = tr.points[0];
          const pN = tr.points[tr.points.length - 1];
          const d = p0 && pN ? Math.hypot(pN.x - p0.x, pN.y - p0.y) : 0;
          return { cod: tr.cod, d };
        })
        .sort((a, b) => b.d - a.d)
        .slice(0, 6)
        .map((x) => x.cod)
    );

    return { toX, toY, xTicks, yTicks, topMoverCods };
  }, [trails]);

  if (!layout) return <p className="ic-empty">Sin datos suficientes para trazar trayectorias.</p>;
  const { toX, toY, xTicks, yTicks, topMoverCods } = layout;

  return (
    <div className="adv-chart-wrap">
      <div className="adv-chart-legend">
        <span className="legend-dot"><span className="swatch-hollow" /> Censo inicial</span>
        <span className="legend-dot"><span className="swatch swatch-male" style={{ opacity: 0.5 }} /> Censo intermedio</span>
        <span className="legend-dot"><span className="swatch swatch-male" /> Censo más reciente</span>
      </div>
      <svg className="adv-svg ic-svg-scatter" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Trayectorias ${xLabel} vs ${yLabel}`}>
        {xTicks.map((t, i) => {
          const anchor = i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle';
          return (
            <g key={`x-${i}`}>
              <line x1={toX(t)} y1={mT} x2={toX(t)} y2={h - mB} stroke="var(--hairline)" />
              <text x={toX(t)} y={h - mB + 15} textAnchor={anchor} fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
                {`${t.toFixed(0)}${xUnit}`}
              </text>
            </g>
          );
        })}
        {yTicks.map((t, i) => (
          <g key={`y-${i}`}>
            <line x1={mL} y1={toY(t)} x2={w - mR} y2={toY(t)} stroke="var(--hairline)" />
            <text x={mL - 8} y={toY(t) + 3.5} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
              {`${t.toFixed(0)}${yUnit}`}
            </text>
          </g>
        ))}

        {trails.map((tr, idx) => {
          const col = SERIES_PALETTE[idx % SERIES_PALETTE.length];
          const isHi = hovered === tr.cod;
          const isDim = Boolean(hovered) && !isHi;
          const opacity = isDim ? 0.14 : isHi ? 1 : 0.78;
          const poly = tr.points.map((p) => `${toX(p.x)},${toY(p.y)}`).join(' ');
          const last = tr.points[tr.points.length - 1];
          const lastX = last ? toX(last.x) : 0;
          const flipLeft = lastX > w - mR - 75;

          return (
            <g
              key={tr.cod}
              className={onSelect ? 'u-pointer' : undefined}
              onMouseEnter={() => setHovered(tr.cod)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelect?.(tr.cod)}
            >
              <title>
                {`${tr.name}: ${tr.points.map((p) => `${p.year} (${p.x.toFixed(1)}${xUnit}, ${p.y.toFixed(1)}${yUnit})`).join(' → ')}`}
              </title>
              {tr.points.length >= 2 && (
                <polyline points={poly} fill="none" stroke={col} strokeWidth={isHi ? 2.8 : 1.7} strokeDasharray="4 2" opacity={opacity} />
              )}
              {tr.points.map((p, pIdx) => {
                const isFirst = pIdx === 0 && tr.points.length > 1;
                const isLast = pIdx === tr.points.length - 1;
                return (
                  <circle
                    key={p.year}
                    cx={toX(p.x)}
                    cy={toY(p.y)}
                    r={isLast ? (isHi ? 6.5 : 5) : 3.6}
                    fill={isFirst ? 'var(--paper-sheet)' : col}
                    stroke={col}
                    strokeWidth={isFirst ? 2 : 1}
                    opacity={isLast ? opacity : opacity * 0.75}
                  />
                );
              })}
              {last && (isHi || topMoverCods.has(tr.cod)) && (
                <text
                  x={flipLeft ? lastX - 8 : lastX + 7}
                  y={toY(last.y) + 3.5}
                  textAnchor={flipLeft ? 'end' : 'start'}
                  fontSize="10.5"
                  fontWeight={isHi ? 700 : 500}
                  fill="var(--ink-primary)"
                  opacity={opacity}
                >
                  {tr.name}
                </text>
              )}
            </g>
          );
        })}

        <text x={mL + pW / 2} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--ink-secondary)">
          {xLabel}
        </text>
        <text
          x={14}
          y={mT + pH / 2}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="var(--ink-secondary)"
          transform={`rotate(-90 14 ${mT + pH / 2})`}
        >
          {yLabel}
        </text>
      </svg>
    </div>
  );
});

export function divergingColorFor(val: number, maxAbs: number): string {
  const norm = maxAbs > 0 ? val / maxAbs : 0;
  if (norm <= -0.45) return 'var(--map-div-n2)';
  if (norm < -0.08) return 'var(--map-div-n1)';
  if (norm <= 0.08) return 'var(--map-div-0)';
  if (norm < 0.45) return 'var(--map-div-p1)';
  return 'var(--map-div-p2)';
}

export function fmtDemografiaSummary(d: DemografiaStats): string {
  return `Edad mediana ${d.edadMediana.toFixed(1)} años · Envejecimiento ${d.indiceEnvejecimiento.toFixed(1)} · Mayores 65+ ${fmtPct(d.pctMayores)}`;
}
