import { memo, useMemo } from 'react';
import type { CensusYear } from '../../../config/env';
import { fmtInt } from '../../../services/data/aggregator';

export interface BubbleYearPoint {
  year: CensusYear;
  x: number;
  y: number;
  pob: number;
}

export interface BubbleTerritory {
  cod: string;
  name: string;
  points: BubbleYearPoint[];
}

/* ============================================================================
   1. Reproductor de Burbujas (estilo Hans Rosling / Gapminder)
   ============================================================================ */
interface BubblePlayerChartProps {
  territories: readonly BubbleTerritory[];
  activeYear: CensusYear;
  xLabel: string;
  yLabel: string;
  xShort: string;
  yShort: string;
  xUnit: string;
  yUnit: string;
  pinnedCod: string | null;
  hoveredCod: string | null;
  onHover: (cod: string | null) => void;
  onPin: (cod: string) => void;
}

export const BubblePlayerChart = memo(function BubblePlayerChart({
  territories,
  activeYear,
  xLabel,
  yLabel,
  xShort,
  yShort,
  xUnit,
  yUnit,
  pinnedCod,
  hoveredCod,
  onHover,
  onPin,
}: BubblePlayerChartProps) {
  const { minX, maxX, minY, maxY, maxPob, avgX, avgY, activeNodes, focusTrail } = useMemo(() => {
    let mnX = Infinity;
    let mxX = -Infinity;
    let mnY = Infinity;
    let mxY = -Infinity;
    let mxP = 1;

    for (const t of territories) {
      for (const p of t.points) {
        if (p.x < mnX) mnX = p.x;
        if (p.x > mxX) mxX = p.x;
        if (p.y < mnY) mnY = p.y;
        if (p.y > mxY) mxY = p.y;
        if (p.pob > mxP) mxP = p.pob;
      }
    }

    if (!Number.isFinite(mnX)) {
      mnX = 0;
      mxX = 100;
      mnY = 0;
      mxY = 100;
    }

    const padX = Math.max((mxX - mnX) * 0.1, 2);
    const padY = Math.max((mxY - mnY) * 0.12, 2);
    const loX = Math.max(0, mnX - padX);
    const hiX = mxX + padX;
    const loY = Math.max(0, mnY - padY);
    const hiY = mxY + padY;

    const nodes: Array<{ cod: string; name: string; x: number; y: number; pob: number }> = [];
    let sumX = 0;
    let sumY = 0;
    for (const t of territories) {
      const p = t.points.find((pt) => pt.year === activeYear);
      if (!p) continue;
      nodes.push({ cod: t.cod, name: t.name, x: p.x, y: p.y, pob: p.pob });
      sumX += p.x;
      sumY += p.y;
    }
    const aX = nodes.length ? sumX / nodes.length : (loX + hiX) / 2;
    const aY = nodes.length ? sumY / nodes.length : (loY + hiY) / 2;

    // Sort largest first so smaller bubbles stay clickable on top
    nodes.sort((a, b) => b.pob - a.pob);

    const focusId = hoveredCod || pinnedCod;
    const fTrail = focusId ? territories.find((t) => t.cod === focusId) || null : null;

    return {
      minX: loX,
      maxX: hiX,
      minY: loY,
      maxY: hiY,
      maxPob: mxP,
      avgX: aX,
      avgY: aY,
      activeNodes: nodes,
      focusTrail: fTrail,
    };
  }, [territories, activeYear, hoveredCod, pinnedCod]);

  const svgW = 640;
  const svgH = 340;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 40;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const toX = (v: number) => padL + ((v - minX) / spanX) * plotW;
  const toY = (v: number) => padT + plotH - ((v - minY) / spanY) * plotH;
  const toR = (pob: number) => 5.5 + Math.sqrt(Math.max(0, pob) / maxPob) * 16.5;

  const xTicks = [minX, minX + spanX * 0.33, minX + spanX * 0.67, maxX];
  const yTicks = [minY, minY + spanY * 0.33, minY + spanY * 0.67, maxY];

  const avgPxX = toX(avgX);
  const avgPxY = toY(avgY);

  const quadrantColor = (x: number, y: number) => {
    if (x >= avgX && y >= avgY) return 'var(--status-ok)';
    if (x < avgX && y >= avgY) return 'var(--accent-ink)';
    if (x >= avgX && y < avgY) return 'var(--series-3)';
    return 'var(--female-color)';
  };

  // Label top 4 largest bubbles automatically when none focused, plus always label focused
  const autoLabelCods = new Set(activeNodes.slice(0, 4).map((n) => n.cod));

  return (
    <svg
      className="rosling-svg"
      viewBox={`0 0 ${svgW} ${svgH}`}
      role="img"
      aria-label={`Reproductor de burbujas ${xLabel} vs ${yLabel} en Censo ${activeYear}`}
    >
      {/* Plot frame & grid */}
      <rect x={padL} y={padT} width={plotW} height={plotH} fill="var(--paper-canvas)" rx="6" />

      {/* Giant subtle background year watermark (Gapminder style) */}
      <text
        x={padL + plotW / 2}
        y={padT + plotH / 2 + 34}
        textAnchor="middle"
        fontFamily="IBM Plex Mono"
        fontSize="96"
        fontWeight="800"
        fill="var(--ink-primary)"
        fillOpacity="0.06"
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        {activeYear}
      </text>

      {xTicks.map((t, i) => {
        const px = toX(t);
        return (
          <g key={`xt-${i}`}>
            <line x1={px} y1={padT} x2={px} y2={padT + plotH} stroke="var(--hairline)" strokeWidth="1" />
            <text x={px} y={padT + plotH + 15} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
              {`${t.toFixed(0)}${xUnit}`}
            </text>
          </g>
        );
      })}

      {yTicks.map((t, i) => {
        const py = toY(t);
        return (
          <g key={`yt-${i}`}>
            <line x1={padL} y1={py} x2={padL + plotW} y2={py} stroke="var(--hairline)" strokeWidth="1" />
            <text x={padL - 7} y={py + 3} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
              {`${t.toFixed(0)}${yUnit}`}
            </text>
          </g>
        );
      })}

      {/* Moving national average crosshair */}
      <line x1={avgPxX} y1={padT} x2={avgPxX} y2={padT + plotH} stroke="var(--ink-tertiary)" strokeWidth="1.1" strokeDasharray="4 4" strokeOpacity="0.6" />
      <line x1={padL} y1={avgPxY} x2={padL + plotW} y2={avgPxY} stroke="var(--ink-tertiary)" strokeWidth="1.1" strokeDasharray="4 4" strokeOpacity="0.6" />

      {/* Subtle corner quadrant guide labels */}
      <text x={padL + plotW - 8} y={padT + 14} textAnchor="end" fontSize="9" fontWeight="700" fill="var(--status-ok)" fillOpacity="0.8">
        {`↑ Alto ${xShort} y ${yShort}`}
      </text>
      <text x={padL + 8} y={padT + plotH - 8} textAnchor="start" fontSize="9" fontWeight="700" fill="var(--female-color)" fillOpacity="0.8">
        {`↓ Rezago en ambos`}
      </text>

      {/* Selective trajectory trail ONLY for hovered or pinned territory */}
      {focusTrail && focusTrail.points.length >= 2 && (
        <g style={{ pointerEvents: 'none' }}>
          <polyline
            fill="none"
            stroke="var(--ink-primary)"
            strokeWidth="2.2"
            strokeDasharray="4 3"
            strokeOpacity="0.75"
            points={focusTrail.points.map((p) => `${toX(p.x)},${toY(p.y)}`).join(' ')}
          />
          {focusTrail.points.map((p) => {
            const px = toX(p.x);
            const py = toY(p.y);
            const isCur = p.year === activeYear;
            return (
              <g key={`tr-${p.year}`}>
                <circle
                  cx={px}
                  cy={py}
                  r={isCur ? 5 : 4}
                  fill={isCur ? 'var(--accent-ink)' : 'var(--paper-sheet)'}
                  stroke="var(--ink-primary)"
                  strokeWidth="1.8"
                />
                <text
                  x={px}
                  y={py - 8}
                  textAnchor="middle"
                  fontFamily="IBM Plex Mono"
                  fontSize="9.5"
                  fontWeight="800"
                  fill="var(--ink-primary)"
                >
                  {p.year}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* Animated bubbles */}
      {activeNodes.map((n) => {
        const px = toX(n.x);
        const py = toY(n.y);
        const r = toR(n.pob);
        const col = quadrantColor(n.x, n.y);
        const isFocus = n.cod === hoveredCod || n.cod === pinnedCod;
        const isDim = Boolean(hoveredCod || pinnedCod) && !isFocus;
        const showLabel = isFocus || (!hoveredCod && !pinnedCod && autoLabelCods.has(n.cod));

        return (
          <g
            key={n.cod}
            className="rosling-bubble-g"
            onMouseEnter={() => onHover(n.cod)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onPin(n.cod)}
          >
            <circle
              className="rosling-bubble"
              cx={px}
              cy={py}
              r={r}
              fill={col}
              fillOpacity={isFocus ? 0.92 : isDim ? 0.2 : 0.72}
              stroke={isFocus ? 'var(--ink-primary)' : 'var(--paper-sheet)'}
              strokeWidth={isFocus ? 2.4 : 1.4}
            >
              <title>{`${n.name} (${activeYear}) · ${xShort}: ${n.x.toFixed(1)}${xUnit} · ${yShort}: ${n.y.toFixed(1)}${yUnit} · Pob: ${fmtInt(n.pob)}`}</title>
            </circle>
            {showLabel && (
              <text
                className="rosling-bubble-lbl"
                x={px}
                y={py - r - 4}
                textAnchor="middle"
                fontSize={isFocus ? '10.5' : '9.5'}
                fontWeight={isFocus ? '800' : '700'}
                fill="var(--ink-primary)"
              >
                {n.name}
              </text>
            )}
          </g>
        );
      })}

      {/* Axis labels */}
      <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--ink-secondary)">
        {xLabel}
      </text>
      <text
        x="14"
        y={padT + plotH / 2}
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="700"
        fill="var(--ink-secondary)"
        transform={`rotate(-90 14 ${padT + plotH / 2})`}
      >
        {yLabel}
      </text>
    </svg>
  );
});

/* ============================================================================
   2. Matriz de 4 Cuadrantes de Cambio (Δ X vs Δ Y)
   ============================================================================ */
export interface QuadrantDeltaItem {
  cod: string;
  name: string;
  dx: number;
  dy: number;
}

interface QuadrantChangeChartProps {
  items: readonly QuadrantDeltaItem[];
  xShort: string;
  yShort: string;
  xUnit: string;
  yUnit: string;
  hoveredCod: string | null;
  pinnedCod: string | null;
  onHover: (cod: string | null) => void;
  onPin: (cod: string) => void;
}

export const QuadrantChangeChart = memo(function QuadrantChangeChart({
  items,
  xShort,
  yShort,
  xUnit,
  yUnit,
  hoveredCod,
  pinnedCod,
  onHover,
  onPin,
}: QuadrantChangeChartProps) {
  const { maxAbsX, maxAbsY, counts } = useMemo(() => {
    let mxX = 1;
    let mxY = 1;
    let qPP = 0;
    let qNP = 0;
    let qPN = 0;
    let qNN = 0;
    for (const it of items) {
      if (Math.abs(it.dx) > mxX) mxX = Math.abs(it.dx);
      if (Math.abs(it.dy) > mxY) mxY = Math.abs(it.dy);
      if (it.dx >= 0 && it.dy >= 0) qPP += 1;
      else if (it.dx < 0 && it.dy >= 0) qNP += 1;
      else if (it.dx >= 0 && it.dy < 0) qPN += 1;
      else qNN += 1;
    }
    return {
      maxAbsX: mxX * 1.15,
      maxAbsY: mxY * 1.18,
      counts: { qPP, qNP, qPN, qNN },
    };
  }, [items]);

  const svgW = 500;
  const svgH = 260;
  const padL = 44;
  const padR = 16;
  const padT = 14;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const cx = padL + plotW / 2;
  const cy = padT + plotH / 2;

  const toX = (dx: number) => cx + (dx / maxAbsX) * (plotW / 2);
  const toY = (dy: number) => cy - (dy / maxAbsY) * (plotH / 2);

  const colorFor = (dx: number, dy: number) => {
    if (dx >= 0 && dy >= 0) return 'var(--status-ok)';
    if (dx < 0 && dy < 0) return 'var(--status-danger)';
    return 'var(--accent-ink)';
  };

  return (
    <svg className="rosling-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label={`Cuadrantes de cambio ${xShort} vs ${yShort}`}>
      {/* Tinted quadrants */}
      <rect x={cx} y={padT} width={plotW / 2} height={plotH / 2} fill="var(--status-ok)" fillOpacity="0.06" />
      <rect x={padL} y={cy} width={plotW / 2} height={plotH / 2} fill="var(--status-danger)" fillOpacity="0.06" />
      <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke="var(--hairline)" strokeWidth="1" rx="4" />

      {/* Zero axes */}
      <line x1={cx} y1={padT} x2={cx} y2={padT + plotH} stroke="var(--hairline-strong)" strokeWidth="1.3" />
      <line x1={padL} y1={cy} x2={padL + plotW} y2={cy} stroke="var(--hairline-strong)" strokeWidth="1.3" />

      {/* Quadrant counters */}
      <text x={padL + plotW - 6} y={padT + 13} textAnchor="end" fontSize="9.5" fontWeight="700" fill="var(--status-ok)">
        {`Avanzó en ambos (${counts.qPP})`}
      </text>
      <text x={padL + 6} y={padT + 13} textAnchor="start" fontSize="9.5" fontWeight="700" fill="var(--accent-ink)">
        {`Solo +${yShort} (${counts.qNP})`}
      </text>
      <text x={padL + plotW - 6} y={padT + plotH - 6} textAnchor="end" fontSize="9.5" fontWeight="700" fill="var(--accent-ink)">
        {`Solo +${xShort} (${counts.qPN})`}
      </text>
      <text x={padL + 6} y={padT + plotH - 6} textAnchor="start" fontSize="9.5" fontWeight="700" fill="var(--status-danger)">
        {`Retrocedió en ambos (${counts.qNN})`}
      </text>

      {items.map((it) => {
        const px = toX(it.dx);
        const py = toY(it.dy);
        const isFocus = it.cod === hoveredCod || it.cod === pinnedCod;
        const isDim = Boolean(hoveredCod || pinnedCod) && !isFocus;
        return (
          <g
            key={it.cod}
            className="rosling-bubble-g"
            onMouseEnter={() => onHover(it.cod)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onPin(it.cod)}
          >
            <circle
              cx={px}
              cy={py}
              r={isFocus ? 6.5 : 4.5}
              fill={colorFor(it.dx, it.dy)}
              fillOpacity={isFocus ? 1 : isDim ? 0.22 : 0.8}
              stroke={isFocus ? 'var(--ink-primary)' : 'var(--paper-sheet)'}
              strokeWidth={isFocus ? 2 : 1}
            >
              <title>{`${it.name} · Δ ${xShort}: ${it.dx >= 0 ? '+' : ''}${it.dx.toFixed(1)}${xUnit} · Δ ${yShort}: ${it.dy >= 0 ? '+' : ''}${it.dy.toFixed(1)}${yUnit}`}</title>
            </circle>
            {isFocus && (
              <text x={px} y={py - 9} textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--ink-primary)">
                {it.name}
              </text>
            )}
          </g>
        );
      })}

      <text x={cx} y={svgH - 7} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--ink-secondary)">
        {`Δ ${xShort} (${xUnit || 'pts'})`}
      </text>
      <text
        x="12"
        y={cy}
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="var(--ink-secondary)"
        transform={`rotate(-90 12 ${cy})`}
      >
        {`Δ ${yShort}`}
      </text>
    </svg>
  );
});

/* ============================================================================
   3. Evolución de Brecha Territorial (Mínimo · Promedio · Máximo)
   ============================================================================ */
export interface GapYearStat {
  year: CensusYear;
  min: number;
  minName: string;
  avg: number;
  max: number;
  maxName: string;
}

interface TerritorialGapChartProps {
  xShort: string;
  xUnit: string;
  xStats: readonly GapYearStat[];
  yShort: string;
  yUnit: string;
  yStats: readonly GapYearStat[];
}

export const TerritorialGapChart = memo(function TerritorialGapChart({
  xShort,
  xUnit,
  xStats,
  yShort,
  yUnit,
  yStats,
}: TerritorialGapChartProps) {
  const renderBlock = (title: string, unit: string, stats: readonly GapYearStat[], accent: string) => {
    const allVals = stats.flatMap((s) => [s.min, s.max]);
    const lo = allVals.length ? Math.min(...allVals) : 0;
    const hi = allVals.length ? Math.max(...allVals) : 100;
    const span = Math.max(hi - lo, 1);
    const pct = (v: number) => ((v - lo) / span) * 100;

    const firstSpread = stats.length >= 2 ? stats[0].max - stats[0].min : null;
    const lastSpread = stats.length >= 2 ? stats[stats.length - 1].max - stats[stats.length - 1].min : null;
    const spreadDiff = firstSpread !== null && lastSpread !== null ? lastSpread - firstSpread : null;

    return (
      <div className="gap-block">
        <div className="gap-block-head">
          <span className="gap-block-title">{title}</span>
          {spreadDiff !== null && (
            <span className={`gap-badge mono ${spreadDiff <= 0 ? 'is-ok' : 'is-warn'}`}>
              {spreadDiff <= 0 ? `Brecha ↓ ${Math.abs(spreadDiff).toFixed(1)}${unit}` : `Brecha ↑ +${spreadDiff.toFixed(1)}${unit}`}
            </span>
          )}
        </div>

        <div className="gap-rows">
          {stats.map((s) => {
            const leftPct = pct(s.min);
            const rightPct = pct(s.max);
            const avgPct = pct(s.avg);
            return (
              <div
                key={s.year}
                className="gap-row"
                title={`Censo ${s.year} · Mín: ${s.minName} (${s.min.toFixed(1)}${unit}) · Prom: ${s.avg.toFixed(1)}${unit} · Máx: ${s.maxName} (${s.max.toFixed(1)}${unit})`}
              >
                <span className="gap-yr mono">{s.year}</span>
                <span className="gap-num mono">{`${s.min.toFixed(1)}${unit}`}</span>
                <div className="gap-track">
                  <div
                    className="gap-bar"
                    style={{
                      left: `${leftPct}%`,
                      width: `${Math.max(2, rightPct - leftPct)}%`,
                      background: accent,
                    }}
                  />
                  <span className="gap-avg-dot" style={{ left: `${avgPct}%` }} />
                </div>
                <span className="gap-num mono">{`${s.max.toFixed(1)}${unit}`}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="gap-wrap">
      <div className="gcb-legend">
        <span className="gcb-leg-item">
          <span className="gcb-dot" style={{ background: 'var(--accent-ink)' }} />
          <span>Rango Mínimo — Máximo</span>
        </span>
        <span className="gcb-leg-item">
          <span className="gap-legend-avg" />
          <span>Promedio territorial</span>
        </span>
      </div>
      {renderBlock(xShort, xUnit, xStats, 'var(--accent-ink)')}
      {renderBlock(yShort, yUnit, yStats, 'var(--series-2)')}
    </div>
  );
});
