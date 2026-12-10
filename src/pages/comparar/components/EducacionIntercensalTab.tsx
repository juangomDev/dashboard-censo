import { memo, useMemo, useState } from 'react';
import { BookOpen, GraduationCap, HeartHandshake, TrendingUp } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import type { CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { filterRowsByGeo, getCatalogLabel, num, sumColumns } from '../../../services/data/aggregator';
import { computePpDelta, fmtNullablePp } from '../../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { buildTopCategoryRows } from '../logic/compararMetrics';
import { GroupedCensusBars } from './GroupedCensusBars';
import { getDefaultYearPair, PeriodPills, type YearPair } from './PeriodPills';

const EMPTY: readonly GeoRowBase[] = [];

const RATE_SERIES = [
  { key: 'alfa10', label: 'Alfabetismo 10+', yes: 'alfa10_si', no: 'alfa10_no', color: 'var(--series-2)' },
  { key: 'alfa15', label: 'Alfabetismo 15+', yes: 'alfa15_si', no: 'alfa15_no', color: 'var(--series-1)' },
  { key: 'univ', label: 'Título Universitario', yes: 'univ_si', no: 'univ_no', color: 'var(--series-0)' },
] as const;

interface EducacionIntercensalTabProps {
  geo: GeoFilter;
  territoryName: string;
  allYears: readonly CensusYear[];
}

export const EducacionIntercensalTab = memo(function EducacionIntercensalTab({
  geo,
  territoryName,
  allYears,
}: EducacionIntercensalTabProps) {
  const [pair, setPair] = useState<YearPair>(() => getDefaultYearPair(allYears));

  const qEdu = useMultiCensusTable('educacion', allYears, true);

  const sumsByYear = useMemo(() => {
    const out: Record<CensusYear, Record<string, number>> = {};
    for (const y of allYears) {
      out[y] = sumColumns(filterRowsByGeo(qEdu.dataByYear[y] || EMPTY, geo));
    }
    return out;
  }, [allYears, qEdu.dataByYear, geo]);

  const { lineSeries, rateDeltas, nivelRows, conyugalRows } = useMemo(() => {
    const calcRate = (y: CensusYear, yesKey: string, noKey: string): number | null => {
      const s = sumsByYear[y];
      if (!s) return null;
      const si = num(s, yesKey);
      const tot = si + num(s, noKey);
      return tot > 0 ? (si / tot) * 100 : null;
    };

    const lines = RATE_SERIES.map((d) => ({
      ...d,
      points: allYears.map((y) => ({ year: y, value: calcRate(y, d.yes, d.no) })),
    }));

    const deltas = RATE_SERIES.map((d) => {
      const vA = calcRate(pair.a, d.yes, d.no);
      const vB = calcRate(pair.b, d.yes, d.no);
      return { label: d.label, color: d.color, vA, vB, pp: computePpDelta(vA, vB) };
    });

    const neKeys = Array.from({ length: 8 }, (_, i) => `nivel_educativo__${i + 2}`);
    const scKeys = Array.from({ length: 7 }, (_, i) => `situacion_conyugal__${i + 1}`);

    return {
      lineSeries: lines,
      rateDeltas: deltas,
      nivelRows: buildTopCategoryRows(sumsByYear, allYears, neKeys, (k) => getCatalogLabel('nivel_educativo', k), 6),
      conyugalRows: buildTopCategoryRows(sumsByYear, allYears, scKeys, (k) => getCatalogLabel('situacion_conyugal', k), 6),
    };
  }, [allYears, sumsByYear, pair]);

  // Large multi-line chart geometry (fills the left card generously)
  const svgW = 540;
  const svgH = 290;
  const padL = 42;
  const padR = 36;
  const padT = 22;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const xForIdx = (idx: number) =>
    allYears.length <= 1 ? padL + plotW / 2 : padL + (idx / (allYears.length - 1)) * plotW;
  const yForPct = (v: number) => padT + plotH * (1 - Math.max(0, Math.min(100, v)) / 100);

  return (
    <div className="stack">
      <div className="grid-2 grid-stretch">
        <ChartPanel
          title={`Logro Educativo (${allYears.join(' · ')}) · ${territoryName}`}
          allowSvgExport
          headerRight={
            <div className="ic-map-header-controls">
              {qEdu.isAnyLoading && <span className="sync-pill">Sincronizando…</span>}
              <PeriodPills allYears={allYears} value={pair} onChange={setPair} ariaLabel="Período educativo" />
            </div>
          }
          info={{
            title: 'Evolución del Capital Humano',
            badge: allYears.join(' · '),
            visual: {
              kind: 'legend',
              items: RATE_SERIES.map((s) => ({ label: s.label, color: s.color })),
            },
            summary: 'Muestra la trayectoria histórica completa (0%–100%) de alfabetismo y título universitario en todos los censos.',
            steps: [
              { icon: GraduationCap, title: 'Curvas comparables', text: 'Compara directamente el nivel y la pendiente de las 3 tasas educativas en una misma escala.' },
              { icon: TrendingUp, title: 'Resumen por período', text: 'Usa el selector superior para recalcular los deltas del pie entre cualquier par de censos.' },
            ],
          }}
        >
          <div className="gcb-legend u-mb-6">
            {RATE_SERIES.map((s) => (
              <span key={s.key} className="gcb-leg-item">
                <span className="gcb-dot" style={{ background: s.color }} />
                <span>{s.label}</span>
              </span>
            ))}
          </div>

          <svg className="edu-big-line-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label="Evolución de tasas educativas">
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = yForPct(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={svgW - padR}
                    y2={y}
                    stroke="var(--hairline)"
                    strokeWidth="1"
                    strokeDasharray={tick > 0 ? '3 3' : undefined}
                  />
                  <text x={padL - 8} y={y + 3.5} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">
                    {`${tick}%`}
                  </text>
                </g>
              );
            })}

            {allYears.map((y, idx) => {
              const x = xForIdx(idx);
              return (
                <g key={y}>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--hairline)" strokeWidth="1" strokeOpacity="0.6" />
                  <text x={x} y={svgH - 8} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11" fontWeight="700" fill="var(--ink-secondary)">
                    {`Censo ${y}`}
                  </text>
                </g>
              );
            })}

            {lineSeries.map((s, sIdx) => {
              const validPts = s.points
                .map((p, idx) => (p.value !== null ? { x: xForIdx(idx), y: yForPct(p.value), v: p.value, year: p.year } : null))
                .filter((p): p is { x: number; y: number; v: number; year: CensusYear } => Boolean(p));

              const poly = validPts.map((p) => `${p.x},${p.y}`).join(' ');
              // Offset alfa10 slightly up and alfa15 slightly down when close
              const dyLbl = sIdx === 0 ? -11 : sIdx === 1 ? 16 : -11;

              return (
                <g key={s.key}>
                  {validPts.length >= 2 && (
                    <polyline
                      fill="none"
                      stroke={s.color}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={poly}
                    />
                  )}
                  {validPts.map((p) => (
                    <g key={`${s.key}-${p.year}`}>
                      <circle cx={p.x} cy={p.y} r="5.2" fill={s.color} stroke="var(--paper-sheet)" strokeWidth="2">
                        <title>{`${s.label} · Censo ${p.year}: ${p.v.toFixed(1)}%`}</title>
                      </circle>
                      <text
                        className="rosling-bubble-lbl"
                        x={p.x}
                        y={p.y + dyLbl}
                        textAnchor="middle"
                        fontFamily="IBM Plex Mono"
                        fontSize="10.5"
                        fontWeight="700"
                        fill={s.color}
                      >
                        {`${p.v.toFixed(1)}%`}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>

          <div className="stat-ledger no-bottom cols-3 edu-bottom-ledger">
            {rateDeltas.map((d) => (
              <div key={d.label} className="ledger-item" style={{ '--ledger-accent': d.color } as React.CSSProperties}>
                <span className="ledger-lbl">{d.label}</span>
                <span className={`ledger-val ${(d.pp ?? 0) >= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                  {fmtNullablePp(d.pp)}
                </span>
                <span className="ledger-sub mono">
                  {d.vA !== null && d.vB !== null ? `${pair.a}: ${d.vA.toFixed(1)}% → ${pair.b}: ${d.vB.toFixed(1)}%` : 'N/D'}
                </span>
              </div>
            ))}
          </div>
        </ChartPanel>

        <ChartPanel
          title={`Nivel Educativo Alcanzado (${allYears.join(' · ')})`}
          info={{
            title: 'Nivel Educativo por Censo',
            badge: allYears.join(' · '),
            summary: 'Barras horizontales agrupadas para comparar el peso de cada nivel educativo entre censos.',
            steps: [{ icon: BookOpen, title: 'Evolución escolar', text: 'Permite ver el ascenso hacia educación media y universitaria.' }],
          }}
        >
          <GroupedCensusBars years={allYears} rows={nivelRows} />
        </ChartPanel>
      </div>

      <ChartPanel
        title={`Situación Conyugal (${allYears.join(' · ')}) · ${territoryName}`}
        info={{
          title: 'Situación Conyugal Intercensal',
          badge: allYears.join(' · '),
          summary: 'Compara la evolución de la estructura conyugal de la población censada a lo largo de todos los censos.',
          steps: [{ icon: HeartHandshake, title: 'Cambios demográficos', text: 'Muestra la variación en soltería, unión libre, matrimonio y viudez.' }],
        }}
      >
        <div className="edu-conyugal-grid">
          <GroupedCensusBars years={allYears} rows={conyugalRows} />
        </div>
      </ChartPanel>
    </div>
  );
});
