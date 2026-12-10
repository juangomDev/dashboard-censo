import { memo } from 'react';

export interface DumbbellRow {
  label: string;
  sub?: string;
  aVal: number;
  bVal: number;
  aTip?: string;
  bTip?: string;
}

interface DumbbellChartProps {
  rows: readonly DumbbellRow[];
  min?: number;
  max?: number;
  aLabel: string;
  bLabel: string;
  aColor?: string;
  bColor?: string;
  refLine?: number;
  refLabel?: string;
  formatVal?: (v: number) => string;
  colorBySign?: boolean;
  compact?: boolean;
  selectedLabel?: string;
  onRowClick?: (row: DumbbellRow) => void;
}

export const DumbbellChart = memo(function DumbbellChart({
  rows,
  min = 0,
  max = 100,
  aLabel,
  bLabel,
  aColor = 'var(--male-color)',
  bColor = 'var(--female-color)',
  refLine,
  refLabel,
  formatVal = (v) => `${v.toFixed(1)}%`,
  colorBySign = false,
  compact = false,
  selectedLabel,
  onRowClick,
}: DumbbellChartProps) {
  const svgW = 580;
  const padL = compact ? 124 : 114;
  const padR = compact ? 76 : 58;
  const padT = 6;
  const padB = 18;
  const rowH = compact ? 22 : 30;
  const plotW = svgW - padL - padR;
  const svgH = padT + rows.length * rowH + padB;
  const span = Math.max(max - min, 1);

  const toX = (v: number) => padL + ((Math.min(max, Math.max(min, v)) - min) / span) * plotW;
  const ticks = [min, min + span * 0.25, min + span * 0.5, min + span * 0.75, max];

  return (
    <div className="adv-chart-wrap">
      <div className="adv-chart-legend">
        <span className="legend-dot">
          <span className="swatch" style={{ background: aColor }} /> {aLabel}
        </span>
        <span className="legend-dot">
          <span className="swatch" style={{ background: bColor }} /> {bLabel}
        </span>
        {refLine !== undefined && refLabel && (
          <span className="legend-dot">
            <span className="swatch-dashed" /> {refLabel}
          </span>
        )}
      </div>

      <svg className="adv-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label={`Comparativa ${aLabel} vs ${bLabel}`}>
        {ticks.map((t) => {
          const x = toX(t);
          return (
            <g key={t}>
              <line x1={x} y1={padT} x2={x} y2={svgH - padB} stroke="var(--hairline)" strokeWidth="1" />
              <text
                x={x}
                y={svgH - 5}
                textAnchor="middle"
                fontFamily="IBM Plex Mono"
                fontSize="10"
                fill="var(--ink-tertiary)"
              >
                {formatVal(t)}
              </text>
            </g>
          );
        })}

        {refLine !== undefined && (
          <line
            x1={toX(refLine)}
            y1={padT - 2}
            x2={toX(refLine)}
            y2={svgH - padB + 2}
            stroke="var(--ink-secondary)"
            strokeWidth="1.3"
            strokeDasharray="3 3"
          />
        )}

        {rows.map((r, i) => {
          const cy = padT + i * rowH + rowH / 2;
          const xA = toX(r.aVal);
          const xB = toX(r.bVal);
          const leftX = Math.min(xA, xB);
          const rightX = Math.max(xA, xB);
          const diff = r.aVal - r.bVal;
          const rangeColor = Math.abs(diff) < 0.4
            ? 'var(--ink-tertiary)'
            : colorBySign
              ? diff > 0
                ? 'var(--status-ok)'
                : 'var(--female-color)'
              : diff > 0
                ? aColor
                : bColor;

          const isSelected = Boolean(selectedLabel && r.label === selectedLabel);

          return (
            <g
              key={r.label}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {isSelected && (
                <rect
                  x={2}
                  y={cy - rowH / 2 + 2}
                  width={svgW - 4}
                  height={rowH - 4}
                  rx="4"
                  fill="var(--accent-ink-soft)"
                />
              )}
              <text
                x={padL - 12}
                y={r.sub ? cy - 1.5 : cy + 3.5}
                textAnchor="end"
                fontSize="11.5"
                fontWeight={isSelected ? '800' : '700'}
                fill={isSelected ? 'var(--accent-ink)' : 'var(--ink-primary)'}
              >
                {isSelected ? `▸ ${r.label}` : r.label}
              </text>
              {r.sub && (
                <text
                  x={padL - 12}
                  y={cy + 9.5}
                  textAnchor="end"
                  fontFamily="IBM Plex Mono"
                  fontSize="9.5"
                  fill="var(--ink-tertiary)"
                >
                  {r.sub}
                </text>
              )}

              <line x1={leftX} y1={cy} x2={rightX} y2={cy} stroke={rangeColor} strokeWidth="3" strokeOpacity="0.5" />

              <circle cx={xA} cy={cy} r="4.8" fill={aColor} stroke="var(--paper-sheet)" strokeWidth="1.5">
                <title>{r.aTip || `${r.label} · ${aLabel}: ${formatVal(r.aVal)}`}</title>
              </circle>
              <circle cx={xB} cy={cy} r="4.8" fill={bColor} stroke="var(--paper-sheet)" strokeWidth="1.5">
                <title>{r.bTip || `${r.label} · ${bLabel}: ${formatVal(r.bVal)}`}</title>
              </circle>

              {Math.abs(xA - xB) > 26 && (
                <>
                  <text
                    x={leftX - 8}
                    y={cy + 3}
                    textAnchor="end"
                    fontFamily="IBM Plex Mono"
                    fontSize="9.5"
                    fill="var(--ink-tertiary)"
                  >
                    {formatVal(Math.min(r.aVal, r.bVal))}
                  </text>
                  <text
                    x={rightX + 8}
                    y={cy + 3}
                    textAnchor="start"
                    fontFamily="IBM Plex Mono"
                    fontSize="9.5"
                    fill="var(--ink-tertiary)"
                  >
                    {formatVal(Math.max(r.aVal, r.bVal))}
                  </text>
                </>
              )}

              <text
                x={svgW - 4}
                y={cy + 3.5}
                textAnchor="end"
                fontFamily="IBM Plex Mono"
                fontSize="10.5"
                fontWeight="700"
                fill={rangeColor}
              >
                {`${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});

export interface BulletZone {
  upTo: number;
  label: string;
  opacity: number;
}

interface BulletChartProps {
  title: string;
  value: number;
  valueFormatted: string;
  target: number;
  targetLabel?: string;
  min?: number;
  max: number;
  zones: readonly BulletZone[];
  barColor?: string;
  stageBadge: string;
}

export const BulletChart = memo(function BulletChart({
  title,
  value,
  valueFormatted,
  target,
  targetLabel = 'Nac.',
  min = 0,
  max,
  zones,
  barColor = 'var(--accent-ink)',
  stageBadge,
}: BulletChartProps) {
  const span = Math.max(max - min, 1);
  const valPct = Math.min(100, Math.max(0, ((value - min) / span) * 100));
  const tgtPct = Math.min(100, Math.max(0, ((target - min) / span) * 100));

  let prev = min;
  const zoneSegs = zones.map((z) => {
    const startPct = Math.max(0, ((prev - min) / span) * 100);
    const endPct = Math.min(100, ((z.upTo - min) / span) * 100);
    prev = z.upTo;
    return { ...z, startPct, widthPct: Math.max(0, endPct - startPct) };
  });

  return (
    <div className="bullet-item">
      <div className="bullet-head">
        <div className="bullet-title-wrap">
          <span className="bullet-title">{title}</span>
          <span className="bullet-stage">{stageBadge}</span>
        </div>
        <span className="bullet-val">
          <strong>{valueFormatted}</strong>
          <span className="u-muted-70"> ({targetLabel}: {target.toFixed(1)})</span>
        </span>
      </div>

      <div className="bullet-track" title={`${title}: ${valueFormatted} · Referencia ${targetLabel}: ${target.toFixed(1)}`}>
        {zoneSegs.map((z) => (
          <div
            key={z.label}
            className="bullet-zone"
            style={{
              left: `${z.startPct}%`,
              width: `${z.widthPct}%`,
              opacity: z.opacity,
            }}
          />
        ))}
        <div className="bullet-bar" style={{ width: `${valPct}%`, background: barColor }} />
        <div className="bullet-target" style={{ left: `${tgtPct}%` }} title={`${targetLabel}: ${target.toFixed(1)}`} />
      </div>

      <div className="bullet-zones-labels">
        {zoneSegs.map((z) => (
          <span key={z.label} style={{ width: `${z.widthPct}%` }}>
            {z.label}
          </span>
        ))}
      </div>
    </div>
  );
});

export interface RadialRing {
  label: string;
  sub?: string;
  pct: number;
  natPct: number;
  color: string;
  absText?: string;
}

interface RadialBarChartProps {
  rings: readonly RadialRing[];
  centerTop: string;
  centerBottom: string;
}

export const RadialBarChart = memo(function RadialBarChart({
  rings,
  centerTop,
  centerBottom,
}: RadialBarChartProps) {
  const size = 232;
  const cx = size / 2;
  const cy = size / 2;
  const strokeW = 11;
  const gap = 15;
  const outerR = 102;
  // 270-degree sweep starting from top (-90deg -> +180deg clockwise)
  const startAngle = -90;
  const sweepMax = 270;

  const polar = (r: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const arcPath = (r: number, fraction: number) => {
    const clamped = Math.max(0.002, Math.min(1, fraction));
    const endDeg = startAngle + clamped * sweepMax;
    const p0 = polar(r, startAngle);
    const p1 = polar(r, endDeg);
    const largeArc = clamped * sweepMax > 180 ? 1 : 0;
    return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  };

  return (
    <div className="radial-bar-wrap">
      <svg className="radial-bar-svg" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Anillos concéntricos de tasas educativas">
        {rings.map((ring, idx) => {
          const r = outerR - idx * gap;
          const natDeg = startAngle + Math.max(0, Math.min(1, ring.natPct)) * sweepMax;
          const pIn = polar(r - strokeW * 0.62, natDeg);
          const pOut = polar(r + strokeW * 0.62, natDeg);
          return (
            <g key={ring.label}>
              <path
                d={arcPath(r, 1)}
                fill="none"
                stroke="var(--paper-well)"
                strokeWidth={strokeW}
                strokeLinecap="round"
              />
              <path
                d={arcPath(r, ring.pct)}
                fill="none"
                stroke={ring.color}
                strokeWidth={strokeW}
                strokeLinecap="round"
                className="radial-arc"
              >
                <title>{`${ring.label}: ${(ring.pct * 100).toFixed(1)}% (Nacional: ${(ring.natPct * 100).toFixed(1)}%)`}</title>
              </path>
              <line
                x1={pIn.x}
                y1={pIn.y}
                x2={pOut.x}
                y2={pOut.y}
                stroke="var(--ink-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <title>{`Promedio nacional ${ring.label}: ${(ring.natPct * 100).toFixed(1)}%`}</title>
              </line>
            </g>
          );
        })}
        <text x={cx} y={cy - 2} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="22" fontWeight="800" fill="var(--ink-primary)">
          {centerTop}
        </text>
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--ink-tertiary)">
          {centerBottom}
        </text>
      </svg>

      <div className="radial-bar-legend">
        {rings.map((ring) => {
          const diff = (ring.pct - ring.natPct) * 100;
          return (
            <div key={ring.label} className="radial-leg-row">
              <div className="radial-leg-head">
                <span className="legend-dot">
                  <span className="swatch" style={{ background: ring.color }} />
                  <strong>{ring.label}</strong>
                </span>
                <span className="radial-leg-val">{(ring.pct * 100).toFixed(1)}%</span>
              </div>
              <div className="radial-leg-sub">
                <span>{ring.sub || ''}</span>
                <span>
                  Nac: {(ring.natPct * 100).toFixed(1)}% ·{' '}
                  <strong style={{ color: Math.abs(diff) < 0.05 ? 'var(--ink-tertiary)' : diff > 0 ? 'var(--status-ok)' : 'var(--female-color)' }}>
                    {`${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp`}
                  </strong>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export interface TreemapItem {
  label: string;
  value: number;
  color: string;
  sub?: string;
  natText?: string;
  tip?: string;
}

interface TreemapRect extends TreemapItem {
  x: number;
  y: number;
  w: number;
  h: number;
  pct: number;
  weight: number;
}

function layoutBinaryTreemap(
  items: readonly (TreemapItem & { weight: number })[],
  x: number,
  y: number,
  w: number,
  h: number,
  totalReal: number
): TreemapRect[] {
  if (!items.length || w <= 0 || h <= 0) return [];
  if (items.length === 1) {
    return [{ ...items[0], x, y, w, h, pct: totalReal > 0 ? items[0].value / totalReal : 0 }];
  }
  const sumW = items.reduce((s, it) => s + it.weight, 0) || 1;
  let acc = 0;
  let splitIdx = 1;
  for (let i = 0; i < items.length - 1; i++) {
    acc += items[i].weight;
    splitIdx = i + 1;
    if (acc >= sumW * 0.45) break;
  }
  const left = items.slice(0, splitIdx);
  const right = items.slice(splitIdx);
  const leftSum = left.reduce((s, it) => s + it.weight, 0);
  const ratio = leftSum / sumW;

  if (w >= h) {
    const lw = w * ratio;
    return [
      ...layoutBinaryTreemap(left, x, y, lw, h, totalReal),
      ...layoutBinaryTreemap(right, x + lw, y, w - lw, h, totalReal),
    ];
  }
  const lh = h * ratio;
  return [
    ...layoutBinaryTreemap(left, x, y, w, lh, totalReal),
    ...layoutBinaryTreemap(right, x, y + lh, w, h - lh, totalReal),
  ];
}

export const TreemapChart = memo(function TreemapChart({
  items,
  height = 205,
  scaleMode = 'readable',
}: {
  items: readonly TreemapItem[];
  height?: number;
  scaleMode?: 'readable' | 'real';
}) {
  const sorted = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, i) => s + i.value, 0) || 1;
  const weighted = sorted.map((it) => ({
    ...it,
    weight: scaleMode === 'readable' ? Math.pow(it.value, 0.42) : it.value,
  }));
  const W = 1040;
  const rects = layoutBinaryTreemap(weighted, 0, 0, W, height, total);

  return (
    <div className="treemap-wrap">
      <svg className="adv-svg" viewBox={`0 0 ${W} ${height}`} role="img" aria-label="Treemap proporcional de categorías">
        {rects.map((r) => {
          const pad = 0.85;
          const rw = Math.max(0, r.w - pad * 2);
          const rh = Math.max(0, r.h - pad * 2);
          const showFull = rw > 110 && rh > 58;
          const showCompact = !showFull && rw > 76 && rh > 34;
          const showPctOnly = !showFull && !showCompact && rw > 42 && rh > 20;
          const pctStr = `${(r.pct * 100).toFixed(1)}%`;
          const maxChars = Math.max(6, Math.floor((rw - 18) / 7.5));
          const lbl = r.label.length > maxChars ? `${r.label.slice(0, maxChars - 1)}…` : r.label;
          return (
            <g key={r.label}>
              <title>{r.tip || `${r.label}: ${pctStr}`}</title>
              <rect
                x={r.x + pad}
                y={r.y + pad}
                width={rw}
                height={rh}
                rx="3"
                fill={r.color}
                className="treemap-tile"
              />
              {showFull && (
                <>
                  <text
                    x={r.x + pad + 11}
                    y={r.y + pad + 21}
                    fontSize="12.5"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {lbl}
                  </text>
                  <text
                    x={r.x + pad + 11}
                    y={r.y + pad + 41}
                    fontFamily="IBM Plex Mono"
                    fontSize="16"
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {pctStr}
                  </text>
                  {(r.sub || r.natText) && (
                    <text
                      x={r.x + pad + 11}
                      y={r.y + pad + 56}
                      fontFamily="IBM Plex Mono"
                      fontSize="10.5"
                      fontWeight="500"
                      fill="rgba(255,255,255,0.84)"
                    >
                      {[r.sub, r.natText].filter(Boolean).join(' · ')}
                    </text>
                  )}
                </>
              )}
              {showCompact && (
                <>
                  <text
                    x={r.x + pad + 8}
                    y={r.y + pad + 16}
                    fontSize="11"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {lbl}
                  </text>
                  <text
                    x={r.x + pad + 8}
                    y={r.y + pad + 31}
                    fontFamily="IBM Plex Mono"
                    fontSize="12"
                    fontWeight="800"
                    fill="rgba(255,255,255,0.94)"
                  >
                    {pctStr}
                  </text>
                </>
              )}
              {showPctOnly && (
                <text
                  x={r.x + r.w / 2}
                  y={r.y + r.h / 2 + 4}
                  textAnchor="middle"
                  fontFamily="IBM Plex Mono"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  {pctStr}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
});
