import type { ReactNode } from 'react';
import { fmtInt, fmtPct } from '../../core/data/aggregator';
import type { GeoFeatureSvg } from '../../core/data/types';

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
  const r = 56;
  const cx = 75;
  const cy = 75;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <svg className="donut-svg" viewBox="0 0 150 150">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--paper-well)" strokeWidth="20" />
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
            strokeWidth="20"
            strokeDasharray={`${len} ${circ - len}`}
            strokeDashoffset={-curOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{ cursor: 'pointer' }}
          >
            <title>{`${seg.label}: ${fmtInt(seg.value)} (${fmtPct(frac)})`}</title>
          </circle>
        );
      })}
      <text x={cx} y={cy - 2} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="16" fontWeight="700" fill="var(--ink-primary)">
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
}: {
  labels: string[];
  values: number[];
  color?: string;
  totalForPct?: number;
}) {
  const maxV = Math.max(...values, 1);
  const w = 440;
  const h = 190;
  const padL = 12;
  const padR = 12;
  const padT = 26;
  const padB = 34;
  const plotH = h - padT - padB;
  const colW = (w - padL - padR) / Math.max(labels.length, 1);

  return (
    <svg className="hist-svg" viewBox={`0 0 ${w} ${h}`}>
      <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="var(--hairline-strong)" strokeWidth="1" />
      {values.map((v, i) => {
        const bh = (v / maxV) * plotH;
        const x = padL + i * colW + 8;
        const bw = colW - 16;
        const y = padT + (plotH - bh);
        const pct = totalForPct ? fmtPct(v / totalForPct) : '';
        return (
          <g key={labels[i]} style={{ cursor: 'pointer' }}>
            <title>{`${labels[i]}: ${fmtInt(v)} (${pct})`}</title>
            <rect x={x} y={y} width={bw} height={bh} rx="4" fill={color} />
            <text x={x + bw / 2} y={y - 6} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10.5" fontWeight="600" fill="var(--ink-secondary)">
              {pct}
            </text>
            <text x={x + bw / 2} y={h - 12} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--ink-secondary)">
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
          <circle key={ax.label} cx={x} cy={y} r="4.5" fill="var(--accent-ink)" stroke="var(--paper-sheet)" strokeWidth="1.5" style={{ cursor: 'pointer' }}>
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
          <span className="num" style={{ textAlign: 'right', fontWeight: 700 }}>
            {fmtPct(it.pct)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ChoroplethMap({
  viewBox,
  features,
  selectedCode,
  onSelect,
  formatVal,
  metricLabel,
}: {
  viewBox: string;
  features: Array<GeoFeatureSvg & { val: number; pob?: number }>;
  selectedCode?: string;
  onSelect: (code: string) => void;
  formatVal: (v: number) => string;
  metricLabel: string;
}) {
  const vals = features.map((f) => f.val);
  const minV = vals.length ? Math.min(...vals) : 0;
  const maxV = vals.length ? Math.max(...vals) : 1;
  const colorFor = (v: number) => {
    const ratio = maxV === minV ? 0.5 : (v - minV) / (maxV - minV);
    return `var(--map-${Math.min(4, Math.floor(ratio * 5))})`;
  };

  return (
    <div className="map-stage">
      <svg className="ven-map-svg" viewBox={viewBox} role="img" aria-label={metricLabel}>
        {features.map((f) => {
          const isSel = selectedCode === f.cod;
          const isDim = Boolean(selectedCode) && !isSel;
          return (
            <path
              key={f.cod}
              className={`ven-state-path ${isSel ? 'selected' : ''} ${isDim ? 'dimmed' : ''}`}
              d={f.d}
              fill={colorFor(f.val)}
              onClick={() => onSelect(f.cod)}
            >
              <title>{`${f.name} · ${metricLabel}: ${formatVal(f.val)}${f.pob !== undefined ? ` (${fmtInt(f.pob)} hab.)` : ''}`}</title>
            </path>
          );
        })}
      </svg>
    </div>
  );
}
