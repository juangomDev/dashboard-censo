import { memo, useMemo, useState } from 'react';
import { Building2, Hammer, Home } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import { DivergingDeltaChart, type DivergingRow } from '../../../components/charts/IntercensalCharts';
import type { CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { filterRowsByGeo, fmtInt, getCatalogLabel, num, sumColumns } from '../../../services/data/aggregator';
import { computePpDelta, computeRelPct, fmtNullablePp, fmtNullableRelPct } from '../../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { allocateWaffle100, shortenMaterialLabel } from '../logic/compararMetrics';
import { PeriodPills, type YearPair } from './PeriodPills';

const EMPTY: readonly GeoRowBase[] = [];
const YEAR_COLORS = ['var(--series-3)', 'var(--series-2)', 'var(--series-0)', 'var(--series-4)'] as const;

const OCC_META = [
  { key: 'ocup', col: 'viv_ocupadas', label: 'Ocupadas', color: 'var(--accent-ink)' },
  { key: 'desoc', col: 'viv_desocupadas', label: 'Desocupadas', color: '#B56C18' },
  { key: 'const', col: 'viv_en_construccion', label: 'En construcción', color: 'var(--female-color)' },
  { key: 'ocas', col: 'viv_ocasionales', label: 'Uso ocasional', color: 'var(--ink-tertiary)' },
] as const;

const HOUSING_TYPES = [
  { key: 'casa', label: 'Casa' },
  { key: 'apartamento', label: 'Apto.' },
  { key: 'quinta', label: 'Quinta' },
  { key: 'apto_quinta', label: 'Apto. Qta.' },
  { key: 'rancho', label: 'Rancho' },
  { key: 'indigena', label: 'Indígena' },
] as const;

const MAT_DEFS = [
  { key: 'paredes', title: 'Materiales en Paredes', group: 'mat_paredes', prefix: 'mat_paredes__', count: 13 },
  { key: 'techo', title: 'Materiales en Techo', group: 'mat_techo', prefix: 'mat_techo__', count: 9 },
  { key: 'piso', title: 'Materiales en Piso', group: 'mat_piso', prefix: 'mat_piso__', count: 7 },
] as const;

interface ViviendaIntercensalTabProps {
  geo: GeoFilter;
  territoryName: string;
  allYears: readonly CensusYear[];
}

export const ViviendaIntercensalTab = memo(function ViviendaIntercensalTab({
  geo,
  territoryName,
  allYears,
}: ViviendaIntercensalTabProps) {
  const [matPair, setMatPair] = useState<YearPair>(() => ({
    a: allYears[0] || '2001',
    b: allYears[allYears.length - 1] || '2024',
  }));

  const qViv = useMultiCensusTable('viviendaFisica', allYears, true);

  const sumsByYear = useMemo(() => {
    const out: Record<CensusYear, Record<string, number>> = {};
    for (const y of allYears) {
      out[y] = sumColumns(filterRowsByGeo(qViv.dataByYear[y] || EMPTY, geo));
    }
    return out;
  }, [allYears, qViv.dataByYear, geo]);

  const { wafflesByYear, tipoCols, tipoMaxPct, matDeltasByKey, ledgerStats } = useMemo(() => {
    const firstY = allYears[0] || '2001';
    const latestY = allYears[allYears.length - 1] || '2024';
    const sFirst = sumsByYear[firstY] || {};
    const sLast = sumsByYear[latestY] || {};
    const totFirst = num(sFirst, 'total_viviendas');
    const totLast = num(sLast, 'total_viviendas');
    const ocupFirst = totFirst > 0 ? (num(sFirst, 'viv_ocupadas') / totFirst) * 100 : null;
    const ocupLast = totLast > 0 ? (num(sLast, 'viv_ocupadas') / totLast) * 100 : null;
    const vacFirst = totFirst > 0 ? ((num(sFirst, 'viv_desocupadas') + num(sFirst, 'viv_ocasionales')) / totFirst) * 100 : null;
    const vacLast = totLast > 0 ? ((num(sLast, 'viv_desocupadas') + num(sLast, 'viv_ocasionales')) / totLast) * 100 : null;

    // 1. Waffles (10x10 per census)
    const waffles = allYears.map((y) => {
      const s = sumsByYear[y] || {};
      const tot = num(s, 'total_viviendas');
      const pcts = OCC_META.map((m) => (tot > 0 ? (num(s, m.col) / tot) * 100 : 0));
      const counts = allocateWaffle100(pcts);
      const cells: Array<{ color: string; tip: string }> = [];
      counts.forEach((cnt, idx) => {
        const m = OCC_META[idx];
        for (let c = 0; c < cnt; c++) {
          cells.push({ color: m.color, tip: `${m.label} (${y}): ${pcts[idx].toFixed(1)}%` });
        }
      });
      return { year: y, hasData: tot > 0, ocupPct: pcts[0], cells };
    });

    // 2. Vertical grouped columns for Housing Types
    const tipoTotals = allYears.map((y) => {
      const s = sumsByYear[y] || {};
      return HOUSING_TYPES.reduce((acc, t) => acc + num(s, `viv_fam_ocup_${t.key}`) + num(s, `viv_fam_no_ocup_${t.key}`), 0);
    });
    let maxTipo = 10;
    const cols = HOUSING_TYPES.map((t) => {
      const values = allYears.map((y, idx) => {
        const s = sumsByYear[y] || {};
        const v = num(s, `viv_fam_ocup_${t.key}`) + num(s, `viv_fam_no_ocup_${t.key}`);
        const pct = tipoTotals[idx] > 0 ? (v / tipoTotals[idx]) * 100 : 0;
        if (pct > maxTipo) maxTipo = pct;
        return pct;
      });
      return { key: t.key, label: t.label, values };
    });
    const niceMax = Math.min(100, Math.ceil(maxTipo / 10) * 10);

    // 3. Diverging substitution deltas for Materials (matPair.a -> matPair.b)
    const sA = sumsByYear[matPair.a] || {};
    const sB = sumsByYear[matPair.b] || {};
    const matMap: Record<string, DivergingRow[]> = {};
    for (const cfg of MAT_DEFS) {
      const allCols = Array.from({ length: cfg.count }, (_, i) => `${cfg.prefix}${i + 1}`);
      const totA = allCols.reduce((acc, k) => acc + num(sA, k), 0);
      const totB = allCols.reduce((acc, k) => acc + num(sB, k), 0);
      const rows: DivergingRow[] = allCols
        .map((k) => {
          const pA = totA > 0 ? (num(sA, k) / totA) * 100 : null;
          const pB = totB > 0 ? (num(sB, k) / totB) * 100 : null;
          const delta = computePpDelta(pA, pB);
          const fullLabel = getCatalogLabel(cfg.group, k).replace(/^Material \w+ /, '');
          return {
            label: shortenMaterialLabel(fullLabel),
            delta,
            detail: pA !== null && pB !== null ? `${fullLabel} · ${matPair.a}: ${pA.toFixed(1)}% → ${matPair.b}: ${pB.toFixed(1)}%` : undefined,
            weight: Math.max(pA ?? 0, pB ?? 0),
          };
        })
        .filter((r) => r.weight >= 0.4)
        .sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0))
        .slice(0, 6)
        .map(({ label, delta, detail }) => ({ label, delta, detail }));
      matMap[cfg.key] = rows;
    }

    return {
      wafflesByYear: waffles,
      tipoCols: cols,
      tipoMaxPct: niceMax,
      matDeltasByKey: matMap,
      ledgerStats: {
        firstY,
        latestY,
        totLast,
        relTot: computeRelPct(totFirst > 0 ? totFirst : null, totLast > 0 ? totLast : null),
        ppOcup: computePpDelta(ocupFirst, ocupLast),
        ppVac: computePpDelta(vacFirst, vacLast),
      },
    };
  }, [allYears, sumsByYear, matPair]);

  // Vertical grouped column SVG geometry
  const colW = 540;
  const colH = 192;
  const padL = 36;
  const padR = 10;
  const padT = 16;
  const padB = 28;
  const plotW = colW - padL - padR;
  const plotH = colH - padT - padB;
  const groupW = plotW / tipoCols.length;
  const barGap = 3;
  const innerW = Math.min(groupW - 14, 48);
  const barW = Math.max(6, (innerW - barGap * (allYears.length - 1)) / allYears.length);

  return (
    <div className="stack">
      <div className="grid-2 grid-stretch">
        {/* Arriba Izquierda: 3 Waffles 10x10 comparativos */}
        <ChartPanel
          title={`Condición de Ocupación (${allYears.join(' · ')}) · ${territoryName}`}
          headerRight={qViv.isAnyLoading ? <span className="sync-pill">Sincronizando…</span> : undefined}
          info={{
            title: 'Waffles Comparativos (10×10)',
            badge: '1 cuadro = 1% viviendas',
            visual: {
              kind: 'legend',
              items: OCC_META.map((m) => ({ label: m.label, color: m.color })),
            },
            summary: 'Cada cuadrícula representa 100 viviendas del territorio en ese censo, permitiendo ver al instante el avance de viviendas ocupadas y vacancia.',
            steps: [{ icon: Home, title: 'Lectura intuitiva', text: 'Compara de izquierda a derecha cómo cambió la proporción de cuadros azules (ocupadas) y ocres (desocupadas).' }],
          }}
        >
          <div className="gcb-legend u-mb-6">
            {OCC_META.map((m) => (
              <span key={m.key} className="gcb-leg-item">
                <span className="gcb-dot" style={{ background: m.color }} />
                <span>{m.label}</span>
              </span>
            ))}
          </div>

          <div className="viv-waffle-grid">
            {wafflesByYear.map((w) => (
              <div key={w.year} className="viv-waffle-col">
                <div className="viv-waffle-head">
                  <span className="viv-waffle-yr mono">{w.year}</span>
                  <span className="viv-waffle-pct mono">{w.hasData ? `${w.ocupPct.toFixed(1)}%` : 'N/D'}</span>
                </div>
                <svg className="viv-waffle-svg" viewBox="0 0 118 118" role="img" aria-label={`Condición de ocupación Censo ${w.year}`}>
                  {Array.from({ length: 100 }, (_, i) => {
                    const row = 9 - Math.floor(i / 10);
                    const col = i % 10;
                    const cell = w.cells[i];
                    return (
                      <rect
                        key={i}
                        x={col * 12}
                        y={row * 12}
                        width="10"
                        height="10"
                        rx="2"
                        fill={w.hasData && cell ? cell.color : 'var(--paper-well)'}
                      >
                        {cell && <title>{cell.tip}</title>}
                      </rect>
                    );
                  })}
                </svg>
              </div>
            ))}
          </div>

          <div className="stat-ledger no-bottom cols-3 u-mt-8">
            <div className="ledger-item">
              <span className="ledger-lbl">Viviendas ({ledgerStats.latestY})</span>
              <span className="ledger-val mono">{fmtInt(ledgerStats.totLast)}</span>
              <span className="ledger-sub mono">{`${ledgerStats.firstY}→${ledgerStats.latestY}: ${fmtNullableRelPct(ledgerStats.relTot)}`}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Δ Ocupadas</span>
              <span className={`ledger-val ${(ledgerStats.ppOcup ?? 0) >= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                {fmtNullablePp(ledgerStats.ppOcup)}
              </span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Δ Vacancia</span>
              <span className={`ledger-val ${(ledgerStats.ppVac ?? 0) <= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                {fmtNullablePp(ledgerStats.ppVac)}
              </span>
            </div>
          </div>
        </ChartPanel>

        {/* Arriba Derecha: Columnas Verticales Agrupadas por Tipología */}
        <ChartPanel
          title={`Tipología de Vivienda (${allYears.join(' · ')})`}
          allowSvgExport
          info={{
            title: 'Columnas Verticales por Tipología',
            badge: allYears.join(' · '),
            visual: {
              kind: 'legend',
              items: allYears.map((y, idx) => ({ label: `Censo ${y}`, color: YEAR_COLORS[idx % YEAR_COLORS.length] })),
            },
            summary: 'Compara el peso porcentual de cada tipo de vivienda (casa, apartamento, quinta, rancho, indígena) a través de los censos.',
            steps: [{ icon: Building2, title: 'Evolución arquitectónica', text: 'Permite ver si el territorio se verticaliza (más apartamentos) o mantiene predominio de casas.' }],
          }}
        >
          <div className="gcb-legend u-mb-6">
            {allYears.map((y, idx) => (
              <span key={y} className="gcb-leg-item">
                <span className="gcb-dot" style={{ background: YEAR_COLORS[idx % YEAR_COLORS.length] }} />
                <span>Censo {y}</span>
              </span>
            ))}
          </div>

          <svg className="rosling-svg" viewBox={`0 0 ${colW} ${colH}`} role="img" aria-label="Tipología de vivienda por censo">
            {[0, 0.5, 1].map((frac) => {
              const val = tipoMaxPct * frac;
              const y = padT + plotH * (1 - frac);
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={colW - padR} y2={y} stroke="var(--hairline)" strokeWidth="1" strokeDasharray={frac > 0 ? '2 2' : undefined} />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
                    {`${Math.round(val)}%`}
                  </text>
                </g>
              );
            })}

            {tipoCols.map((g, gIdx) => {
              const gx = padL + gIdx * groupW + (groupW - innerW) / 2;
              const latestVal = g.values[g.values.length - 1] ?? 0;
              const topBarY = padT + plotH * (1 - Math.max(...g.values, 0) / tipoMaxPct);
              return (
                <g key={g.key}>
                  {g.values.map((v, yIdx) => {
                    const bh = Math.max(v > 0.1 ? 2 : 0, (v / tipoMaxPct) * plotH);
                    const bx = gx + yIdx * (barW + barGap);
                    const by = padT + plotH - bh;
                    return (
                      <rect
                        key={allYears[yIdx]}
                        x={bx}
                        y={by}
                        width={barW}
                        height={bh}
                        rx="2.5"
                        fill={YEAR_COLORS[yIdx % YEAR_COLORS.length]}
                      >
                        <title>{`${g.label} · Censo ${allYears[yIdx]}: ${v.toFixed(1)}%`}</title>
                      </rect>
                    );
                  })}
                  <text
                    x={gx + innerW / 2}
                    y={Math.max(11, topBarY - 5)}
                    textAnchor="middle"
                    fontFamily="IBM Plex Mono"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="var(--ink-secondary)"
                  >
                    {`${latestVal.toFixed(1)}%`}
                  </text>
                  <text
                    x={gx + innerW / 2}
                    y={colH - 12}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="var(--ink-primary)"
                  >
                    {g.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </ChartPanel>
      </div>

      {/* Subcabecera compartida para los 3 materiales con mini-selector de período */}
      <div className="ic-subnav">
        <span className="ic-filter-lbl">
          Sustitución de Materiales Constructivos (Δ pp entre {matPair.a} y {matPair.b})
        </span>
        <PeriodPills allYears={allYears} value={matPair} onChange={setMatPair} ariaLabel="Período de materiales constructivos" />
      </div>

      {/* Fila Inferior: 3 Barras Divergentes de Sustitución (Paredes, Techo, Piso) */}
      <div className="grid-3 grid-stretch">
        {MAT_DEFS.map((cfg) => (
          <ChartPanel
            key={cfg.key}
            title={cfg.title}
            allowSvgExport
            info={{
              title: cfg.title,
              badge: `${matPair.a} → ${matPair.b}`,
              summary: `Muestra qué materiales ganaron presencia (verde) y cuáles fueron desplazados (terracota) en ${cfg.title.toLowerCase()}.`,
              steps: [{ icon: Hammer, title: 'Sustitución constructiva', text: 'Pasa el cursor sobre cada barra para ver el porcentaje exacto en ambos censos.' }],
            }}
          >
            <DivergingDeltaChart rows={matDeltasByKey[cfg.key] || []} />
          </ChartPanel>
        ))}
      </div>
    </div>
  );
});
