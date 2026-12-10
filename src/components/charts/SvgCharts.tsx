import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowLeft, Home, Info } from 'lucide-react';
import { APP_CONFIG } from '../../config/env';
import { fmtInt, fmtPct } from '../../services/data/aggregator';
import type { GeoFeatureSvg } from '../../services/data/types';
import { useCensusYear } from '../../hooks/useGeoParams';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  segments,
  centerTop,
  centerBottom,
}: {
  segments: DonutSegment[];
  centerTop: string;
  centerBottom: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = 58;
  const cx = 75;
  const cy = 75;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <svg className="donut-svg" viewBox="0 0 150 150">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--paper-well)" strokeWidth="15" />
      {segments.map((seg) => {
        const frac = seg.value / total;
        const len = frac * circ;
        const curOffset = offset;
        offset += len;
        return (
          <circle
            key={seg.label}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth="15"
            strokeDasharray={`${len} ${circ - len}`}
            strokeDashoffset={-curOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            className="u-pointer"
          >
            <title>{`${seg.label}: ${fmtInt(seg.value)} (${fmtPct(frac)})`}</title>
          </circle>
        );
      })}
      <text x={cx} y={cy - 1} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="16" fontWeight="700" fill="var(--ink-primary)">
        {centerTop}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--ink-tertiary)">
        {centerBottom}
      </text>
    </svg>
  );
}

export function RadialGauge({
  pct,
  color,
  title,
  subtitle,
}: {
  pct: number;
  color: string;
  title: string;
  subtitle: string;
}) {
  const clamped = Math.max(0, Math.min(1, pct));
  const semi = Math.PI * 54;
  return (
    <div className="gauge-box">
      <svg className="gauge-svg" viewBox="0 0 150 92">
        <path d="M 21 74 A 54 54 0 0 1 129 74" fill="none" stroke="var(--paper-well)" strokeWidth="14" strokeLinecap="round" />
        <path
          d="M 21 74 A 54 54 0 0 1 129 74"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${clamped * semi} ${semi}`}
        />
        <text x="75" y="68" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="20" fontWeight="700" fill="var(--ink-primary)">
          {fmtPct(clamped)}
        </text>
      </svg>
      <div className="gauge-title">{title}</div>
      <div className="gauge-sub">{subtitle}</div>
    </div>
  );
}

export function HistogramChart({
  labels,
  values,
  color = 'var(--accent-ink)',
  totalForPct,
  highlightModal = false,
  className = 'hist-svg',
}: {
  labels: string[];
  values: number[];
  color?: string;
  totalForPct?: number;
  highlightModal?: boolean;
  className?: string;
}) {
  const maxV = Math.max(...values, 1);
  const modalIdx = values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
  const w = 520;
  const h = 210;
  const padL = 8;
  const padR = 8;
  const padT = 26;
  const padB = 34;
  const plotH = h - padT - padB;
  const colW = (w - padL - padR) / Math.max(labels.length, 1);

  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`}>
      <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="var(--hairline-strong)" strokeWidth="1" />
      {values.map((v, i) => {
        const bh = (v / maxV) * plotH;
        const x = padL + i * colW + 8;
        const bw = colW - 16;
        const y = padT + (plotH - bh);
        const pct = totalForPct ? fmtPct(v / totalForPct) : '';
        const isModal = highlightModal && i === modalIdx;
        const fill = highlightModal ? (isModal ? color : '#7AA0C7') : color;
        return (
          <g key={labels[i]} className="u-pointer">
            <title>{`${labels[i]}: ${fmtInt(v)} (${pct})${isModal ? ' · Moda' : ''}`}</title>
            <rect x={x} y={y} width={bw} height={bh} rx="4" fill={fill} />
            <text
              x={x + bw / 2}
              y={y - 6}
              textAnchor="middle"
              fontFamily="IBM Plex Mono"
              fontSize="10.5"
              fontWeight={isModal ? '800' : '600'}
              fill={isModal ? 'var(--accent-ink)' : 'var(--ink-secondary)'}
            >
              {pct}
            </text>
            <text
              x={x + bw / 2}
              y={h - 12}
              textAnchor="middle"
              fontSize="11"
              fontWeight={isModal ? '800' : '600'}
              fill={isModal ? 'var(--ink-primary)' : 'var(--ink-secondary)'}
            >
              {labels[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function RadarChart({
  axes,
  className = 'radar-svg',
}: {
  axes: { label: string; val: number; nat: number }[];
  className?: string;
}) {
  const cx = 170;
  const cy = 148;
  const rMax = 104;
  const n = axes.length;
  const pt = (i: number, frac: number): [number, number] => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(ang) * rMax * frac, cy + Math.sin(ang) * rMax * frac];
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).map((c) => c.toFixed(1)).join(',')).join(' ');

  return (
    <svg className={className} viewBox="0 0 340 296">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={poly(axes.map(() => f))} fill="none" stroke="var(--hairline-strong)" strokeWidth="1" />
      ))}
      {axes.map((ax, i) => {
        const [x, y] = pt(i, 1);
        const [lx, ly] = pt(i, 1.22);
        return (
          <g key={ax.label}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--hairline)" strokeWidth="1" />
            <text x={lx} y={ly + 3} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink-secondary)">
              {ax.label}
            </text>
          </g>
        );
      })}
      <polygon points={poly(axes.map((a) => a.nat))} fill="none" stroke="var(--ink-tertiary)" strokeWidth="1.6" strokeDasharray="4 3" />
      <polygon points={poly(axes.map((a) => a.val))} fill="var(--accent-ink)" fillOpacity="0.22" stroke="var(--accent-ink)" strokeWidth="2.2" />
      {axes.map((ax, i) => {
        const [x, y] = pt(i, ax.val);
        return (
          <circle key={ax.label} cx={x} cy={y} r="4.5" fill="var(--accent-ink)" stroke="var(--paper-sheet)" strokeWidth="1.5" className="u-pointer">
            <title>{`${ax.label}: ${fmtPct(ax.val)} (Nac: ${fmtPct(ax.nat)})`}</title>
          </circle>
        );
      })}
    </svg>
  );
}

export function WaffleChart({ segments }: { segments: DonutSegment[] }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const cells: { color: string; tip: string }[] = [];
  let assigned = 0;
  segments.forEach((seg, idx) => {
    const count = idx === segments.length - 1 ? Math.max(0, 100 - assigned) : Math.round((seg.value / total) * 100);
    assigned += count;
    for (let i = 0; i < count && cells.length < 100; i++) {
      cells.push({ color: seg.color, tip: `${seg.label}: ${fmtPct(seg.value / total)} (${fmtInt(seg.value)})` });
    }
  });
  return (
    <div className="waffle-grid">
      {cells.map((c, idx) => (
        <span key={idx} className="waffle-cell" style={{ background: c.color }} title={c.tip} />
      ))}
    </div>
  );
}

export function LollipopList({
  items,
}: {
  items: { key: string; label: string; pct: number; natPct: number; icon?: ReactNode }[];
}) {
  return (
    <div className="lollipop-list">
      {items.map((it) => (
        <div key={it.key} className="lollipop-row">
          <span className="lollipop-lbl">
            {it.icon}
            {it.label}
          </span>
          <div className="lollipop-track" title={`${it.label}: ${fmtPct(it.pct)} (Nac: ${fmtPct(it.natPct)})`}>
            <div className="lollipop-rail" />
            <div className="lollipop-stem" style={{ width: `${Math.min(100, it.pct * 100)}%` }} />
            <div className="lollipop-dot" style={{ left: `${Math.min(100, it.pct * 100)}%` }} />
            <div className="lollipop-nat" style={{ left: `${Math.min(100, it.natPct * 100)}%` }} />
          </div>
          <span className="num u-num-right">
            {fmtPct(it.pct)}
          </span>
        </div>
      ))}
    </div>
  );
}

interface MapHoverTip {
  x: number;
  y: number;
  title: string;
  value?: string;
  sub?: string;
}

export function ChoroplethMap({
  viewBox,
  features,
  esequibo,
  contextPaths,
  lakePath,
  showContext = false,
  selectedCode,
  highlightedCode,
  onSelect,
  onHoverCode,
  formatVal,
  metricLabel,
  legendLabel,
  customColorFor,
  customLegend,
  missingNotice,
  sourceLabelOverride,
  levelKey = 'national',
  levelDepth = 0,
  backLabel,
  onBack,
  onReset,
}: {
  viewBox: string;
  features: Array<GeoFeatureSvg & { val: number; pob?: number; hasData?: boolean }>;
  esequibo?: { name: string; d: string };
  contextPaths?: string[];
  lakePath?: string;
  showContext?: boolean;
  selectedCode?: string;
  highlightedCode?: string | null;
  onSelect: (code: string) => void;
  onHoverCode?: (code: string | null) => void;
  formatVal: (v: number) => string;
  metricLabel: string;
  legendLabel?: string;
  customColorFor?: (v: number) => string;
  customLegend?: ReactNode;
  missingNotice?: string;
  sourceLabelOverride?: string;
  levelKey?: string;
  levelDepth?: number;
  backLabel?: string;
  onBack?: () => void;
  onReset?: () => void;
}) {
  const { censusMeta } = useCensusYear();
  const uid = useId().replace(/:/g, '');
  const fadeHGradId = `mapFadeH-${uid}`;
  const fadeVGradId = `mapFadeV-${uid}`;
  const fadeHMaskId = `mapMaskH-${uid}`;
  const fadeVMaskId = `mapMaskV-${uid}`;
  const stageRef = useRef<HTMLDivElement>(null);
  const prevDepthRef = useRef(levelDepth);
  const [animClass, setAnimClass] = useState<'map-anim-in' | 'map-anim-out' | ''>('');
  const [tip, setTip] = useState<MapHoverTip | null>(null);

  useEffect(() => {
    if (levelDepth > prevDepthRef.current) setAnimClass('map-anim-in');
    else if (levelDepth < prevDepthRef.current) setAnimClass('map-anim-out');
    else setAnimClass('');
    prevDepthRef.current = levelDepth;
    setTip(null);
  }, [levelDepth, levelKey]);

  const validVals = features.filter((f) => f.hasData !== false).map((f) => f.val);
  const minV = validVals.length ? Math.min(...validVals) : 0;
  const maxV = validVals.length ? Math.max(...validVals) : 1;
  const colorFor = (v: number) => {
    if (customColorFor) return customColorFor(v);
    const ratio = maxV === minV ? 0.5 : (v - minV) / (maxV - minV);
    return `var(--map-${Math.min(4, Math.floor(ratio * 5))})`;
  };

  const handleMove = (e: MouseEvent, info: Omit<MapHoverTip, 'x' | 'y'>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;
    const clampedX = Math.min(Math.max(rawX, 90), rect.width - 90);
    setTip({ x: clampedX, y: Math.max(rawY - 14, 16), ...info });
  };

  return (
    <div
      ref={stageRef}
      className="map-stage"
      onMouseLeave={() => {
        setTip(null);
        onHoverCode?.(null);
      }}
    >
      {onBack && backLabel && (
        <div className="map-nav-overlay">
          <button type="button" className="map-back-btn" onClick={onBack} title={`Volver a ${backLabel}`}>
            <ArrowLeft size={14} strokeWidth={2.2} />
            <span>{backLabel}</span>
          </button>
          {onReset && levelDepth >= 2 && (
            <button type="button" className="map-home-btn" onClick={onReset} title="Volver a toda Venezuela" aria-label="Volver a toda Venezuela">
              <Home size={13} strokeWidth={2.1} />
              <span>Venezuela</span>
            </button>
          )}
        </div>
      )}

      <svg
        key={levelKey}
        className={`ven-map-svg ${animClass}`.trim()}
        viewBox={viewBox}
        role="img"
        aria-label={metricLabel}
      >
        {showContext && contextPaths && contextPaths.length > 0 && (
          <>
            <defs>
              <linearGradient id={fadeHGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="black" stopOpacity="0" />
                <stop offset="3.5%" stopColor="white" stopOpacity="1" />
                <stop offset="96.5%" stopColor="white" stopOpacity="1" />
                <stop offset="100%" stopColor="black" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={fadeVGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="black" stopOpacity="0" />
                <stop offset="4%" stopColor="white" stopOpacity="1" />
                <stop offset="96%" stopColor="white" stopOpacity="1" />
                <stop offset="100%" stopColor="black" stopOpacity="0" />
              </linearGradient>
              <mask id={fadeHMaskId}>
                <rect x="-130" y="0" width="1070" height="582" fill={`url(#${fadeHGradId})`} />
              </mask>
              <mask id={fadeVMaskId}>
                <rect x="-130" y="0" width="1070" height="582" fill={`url(#${fadeVGradId})`} />
              </mask>
            </defs>
            <g mask={`url(#${fadeHMaskId})`} className="map-context-layer" aria-hidden="true">
              <g mask={`url(#${fadeVMaskId})`}>
                <rect x="-260" y="-40" width="1380" height="700" fill="var(--map-sea)" />
                {contextPaths.map((d, idx) => (
                  <path key={idx} d={d} className="map-neighbor-path" />
                ))}
                {lakePath && <path d={lakePath} fill="var(--map-sea)" />}
                <text x="340" y="34" textAnchor="middle" className="map-geo-label map-geo-water">
                  MAR CARIBE
                </text>
                <text x="745" y="96" textAnchor="middle" className="map-geo-label map-geo-water">
                  OCÉANO ATLÁNTICO
                </text>
                <text x="78" y="395" textAnchor="middle" className="map-geo-label">
                  COLOMBIA
                </text>
                <text x="556" y="546" textAnchor="middle" className="map-geo-label">
                  BRASIL
                </text>
              </g>
            </g>
          </>
        )}
        {esequibo && (
          <path
            className="ven-esequibo-path"
            d={esequibo.d}
            onMouseMove={(e) =>
              handleMove(e, {
                title: esequibo.name,
                sub: 'Sin datos censales en este corte',
              })
            }
            onMouseLeave={() => setTip(null)}
          />
        )}
        {features.map((f) => {
          const noData = f.hasData === false;
          const isSel = !noData && selectedCode === f.cod;
          const isHoverSync = Boolean(highlightedCode && highlightedCode === f.cod);
          const isDim = Boolean(selectedCode) && !isSel;
          return (
            <path
              key={f.cod}
              className={
                noData
                  ? `ven-nodata-path ${isDim ? 'dimmed' : ''}`
                  : `ven-state-path ${isSel || isHoverSync ? 'selected' : ''} ${isDim ? 'dimmed' : ''}`
              }
              d={f.d}
              fill={noData ? 'var(--map-nodata)' : colorFor(f.val)}
              onClick={noData ? undefined : () => onSelect(f.cod)}
              onMouseEnter={() => onHoverCode?.(f.cod)}
              onMouseMove={(e) =>
                handleMove(
                  e,
                  noData
                    ? { title: f.name, sub: 'Sin datos en este corte' }
                    : {
                        title: f.name,
                        value: `${metricLabel}: ${formatVal(f.val)}`,
                        sub: f.pob !== undefined && metricLabel !== 'Población Total' ? `${fmtInt(f.pob)} habitantes` : undefined,
                      }
                )
              }
              onMouseLeave={() => {
                setTip(null);
                onHoverCode?.(null);
              }}
            />
          );
        })}
      </svg>

      {customLegend ? (
        <div className="map-legend-float" aria-label={`Escala de ${metricLabel}`}>
          {customLegend}
        </div>
      ) : legendLabel ? (
        <div className="map-legend-float" aria-label={`Escala de ${legendLabel}`}>
          <span>Menor</span>
          <div className="legend-swatches">
            <span className="map-swatch-0" />
            <span className="map-swatch-1" />
            <span className="map-swatch-2" />
            <span className="map-swatch-3" />
            <span className="map-swatch-4" />
          </div>
          <span>Mayor ({legendLabel})</span>
        </div>
      ) : null}

      {missingNotice && (
        <div className="map-missing-notice" role="note">
          <Info size={12} strokeWidth={2.2} />
          <span>{missingNotice}</span>
        </div>
      )}

      <div className="map-attribution" aria-hidden="true">
        <img
          src={APP_CONFIG.watermarkUrl}
          alt=""
          className="map-watermark-img"
        />
        <span className="map-source-caption">{sourceLabelOverride ?? censusMeta.sourceLabel}</span>
      </div>

      {tip && (
        <div className="map-float-tooltip" style={{ left: tip.x, top: tip.y }} role="status">
          <div className="map-tip-title">{tip.title}</div>
          {tip.value && <div className="map-tip-val">{tip.value}</div>}
          {tip.sub && <div className="map-tip-sub">{tip.sub}</div>}
        </div>
      )}
    </div>
  );
}
