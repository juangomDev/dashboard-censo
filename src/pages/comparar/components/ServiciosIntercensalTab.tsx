import { memo, useMemo, useState } from 'react';
import { Droplets, Radar, Trash2, Zap } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import type { CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { computeServiciosRates, filterRowsByGeo, getCatalogLabel, num, sumColumns } from '../../../services/data/aggregator';
import { computePpDelta, fmtNullablePp } from '../../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { buildTopCategoryRows } from '../logic/compararMetrics';
import { GroupedCensusBars, type GroupedBarRow } from './GroupedCensusBars';

const EMPTY: readonly GeoRowBase[] = [];
const YEAR_COLORS = ['var(--series-3)', 'var(--series-2)', 'var(--series-0)', 'var(--series-4)'] as const;

type ModKey = 'agua' | 'elec' | 'excretas' | 'basura';

const MOD_DEFS: ReadonlyArray<{
  key: ModKey;
  title: string;
  group: string;
  prefix: string;
  start: number;
  count: number;
  maxRows: number;
  icon: typeof Droplets;
}> = [
  { key: 'agua', title: 'Abastecimiento de Agua', group: 'agua_abastecimiento', prefix: 'agua_abastecimiento__', start: 0, count: 10, maxRows: 5, icon: Droplets },
  { key: 'elec', title: 'Tipo de Electricidad', group: 'servicio_electrico', prefix: 'servicio_electrico__', start: 1, count: 6, maxRows: 5, icon: Zap },
  { key: 'excretas', title: 'Eliminación de Excretas', group: 'excretas', prefix: 'excretas__', start: 1, count: 5, maxRows: 5, icon: Droplets },
  { key: 'basura', title: 'Eliminación de Basura', group: 'basura_eliminacion', prefix: 'basura_eliminacion__', start: 1, count: 6, maxRows: 5, icon: Trash2 },
];

const RADAR_AXES = [
  { key: 'elec', label: 'Electricidad' },
  { key: 'agua', label: 'Agua' },
  { key: 'excretas', label: 'Excretas' },
  { key: 'basura', label: 'Basura' },
  { key: 'gas', label: 'Gas Directo' },
] as const;

type RadarKey = (typeof RADAR_AXES)[number]['key'];

interface ServiciosIntercensalTabProps {
  geo: GeoFilter;
  territoryName: string;
  allYears: readonly CensusYear[];
}

export const ServiciosIntercensalTab = memo(function ServiciosIntercensalTab({
  geo,
  territoryName,
  allYears,
}: ServiciosIntercensalTabProps) {
  const [hiddenYears, setHiddenYears] = useState<Record<string, boolean>>({});

  const qSrv = useMultiCensusTable('viviendaServicios', allYears, true);

  const sumsByYear = useMemo(() => {
    const out: Record<CensusYear, Record<string, number>> = {};
    for (const y of allYears) {
      out[y] = sumColumns(filterRowsByGeo(qSrv.dataByYear[y] || EMPTY, geo));
    }
    return out;
  }, [allYears, qSrv.dataByYear, geo]);

  const ratesByYear = useMemo(() => {
    const out: Record<CensusYear, Record<RadarKey, number | null>> = {};
    for (const y of allYears) {
      const s = sumsByYear[y] || {};
      const base = num(s, 'viv_servicios_base');
      const r = computeServiciosRates(s);
      const gasDen = num(s, 'gas_directo_si') + num(s, 'gas_directo_no');
      out[y] = {
        elec: base > 0 ? r.pctElec * 100 : null,
        agua: base > 0 ? r.pctAgua * 100 : null,
        excretas: base > 0 ? r.pctExcretas * 100 : null,
        basura: base > 0 ? r.pctBasura * 100 : null,
        gas: gasDen > 0 ? r.pctGas * 100 : null,
      };
    }
    return out;
  }, [allYears, sumsByYear]);

  const modRowsByKey = useMemo(() => {
    const out = {} as Record<ModKey, GroupedBarRow[]>;
    for (const cfg of MOD_DEFS) {
      const allCols = Array.from({ length: cfg.count }, (_, i) => `${cfg.prefix}${cfg.start + i}`);
      out[cfg.key] = buildTopCategoryRows(
        sumsByYear,
        allYears,
        allCols,
        (k) => getCatalogLabel(cfg.group, k),
        cfg.maxRows
      );
    }
    return out;
  }, [allYears, sumsByYear]);

  const toggleYear = (y: CensusYear) => {
    setHiddenYears((prev) => {
      const visibleCount = allYears.filter((yr) => !prev[yr]).length;
      if (!prev[y] && visibleCount <= 1) return prev;
      return { ...prev, [y]: !prev[y] };
    });
  };

  const visibleYears = allYears.filter((y) => !hiddenYears[y]);
  const spanA = visibleYears[0] || allYears[0];
  const spanB = visibleYears[visibleYears.length - 1] || allYears[allYears.length - 1];

  // Multi-census radar geometry
  const cx = 180;
  const cy = 142;
  const rMax = 100;
  const nAxes = RADAR_AXES.length;
  const angleFor = (idx: number) => (Math.PI * 2 * idx) / nAxes - Math.PI / 2;
  const pt = (idx: number, pct: number) => {
    const a = angleFor(idx);
    const r = (Math.max(0, Math.min(100, pct)) / 100) * rMax;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  };

  const aguaDef = MOD_DEFS[0];
  const secondaryDefs = MOD_DEFS.slice(1);

  return (
    <div className="stack">
      <div className="grid-2 grid-stretch">
        <ChartPanel
          title={`Radar de Servicios Básicos (${allYears.join(' · ')}) · ${territoryName}`}
          allowSvgExport
          headerRight={qSrv.isAnyLoading ? <span className="sync-pill">Sincronizando…</span> : undefined}
          info={{
            title: 'Radar Intercensal de Servicios',
            badge: visibleYears.join(' · '),
            visual: {
              kind: 'legend',
              items: allYears.map((y, idx) => ({ label: `Censo ${y}`, color: YEAR_COLORS[idx % YEAR_COLORS.length] })),
            },
            summary: 'Superpone la cobertura de los 5 servicios básicos en todos los censos. Haz clic en los botones de censo para aislar años y recalcular el resumen inferior.',
            steps: [
              { icon: Radar, title: 'Capas interactivas', text: 'El resumen inferior compara automáticamente el primer y último censo que tengas encendido.' },
              { icon: Zap, title: 'Gas Directo', text: 'En el Censo 2001 no se midió gas directo (N/D), por lo que su vértice inicia en 2011.' },
            ],
          }}
        >
          <div className="pyr-layer-toggles">
            {allYears.map((y, idx) => {
              const isOff = Boolean(hiddenYears[y]);
              const col = YEAR_COLORS[idx % YEAR_COLORS.length];
              return (
                <button
                  key={y}
                  type="button"
                  className={`pyr-layer-btn${isOff ? ' is-off' : ''}`}
                  aria-pressed={!isOff}
                  onClick={() => toggleYear(y)}
                >
                  <span className="swatch" style={{ background: col }} />
                  <span>Censo {y}</span>
                </button>
              );
            })}
          </div>

          <svg className="radar-svg radar-svg-lg" viewBox="0 0 360 284" role="img" aria-label="Radar comparativo de servicios">
            {[25, 50, 75, 100].map((ring) => {
              const pts = RADAR_AXES.map((_, i) => pt(i, ring).join(',')).join(' ');
              return (
                <g key={ring}>
                  <polygon points={pts} fill="none" stroke="var(--hairline-strong)" strokeWidth="1" strokeDasharray={ring < 100 ? '2 2' : undefined} />
                  <text x={cx + 3} y={cy - (ring / 100) * rMax + 3} fontSize="8.5" fontFamily="IBM Plex Mono" fill="var(--ink-tertiary)">
                    {ring}%
                  </text>
                </g>
              );
            })}

            {RADAR_AXES.map((ax, i) => {
              const [x2, y2] = pt(i, 100);
              const [lx, ly] = pt(i, 118);
              return (
                <g key={ax.key}>
                  <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--hairline)" strokeWidth="1" />
                  <text
                    x={lx}
                    y={ly + 3}
                    textAnchor={Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end'}
                    fontSize="10.5"
                    fontWeight="700"
                    fill="var(--ink-primary)"
                  >
                    {ax.label}
                  </text>
                </g>
              );
            })}

            {visibleYears.map((y) => {
              const idx = allYears.indexOf(y);
              const col = YEAR_COLORS[idx % YEAR_COLORS.length];
              const rMap = ratesByYear[y];
              const pts = RADAR_AXES.map((ax, i) => pt(i, rMap?.[ax.key] ?? 0));
              const poly = pts.map((p) => p.join(',')).join(' ');
              return (
                <g key={y}>
                  <polygon points={poly} fill={col} fillOpacity="0.14" stroke={col} strokeWidth="2.2" />
                  {RADAR_AXES.map((ax, i) => {
                    const v = rMap?.[ax.key];
                    if (v === null || v === undefined) return null;
                    const [px, py] = pts[i];
                    return (
                      <circle key={`${y}-${ax.key}`} cx={px} cy={py} r="3.4" fill={col} stroke="var(--paper-sheet)" strokeWidth="1.2">
                        <title>{`${ax.label} · Censo ${y}: ${v.toFixed(1)}%`}</title>
                      </circle>
                    );
                  })}
                </g>
              );
            })}
          </svg>

          <div className="stat-ledger no-bottom cols-5 u-mt-6">
            {RADAR_AXES.map((ax) => {
              const vA = ratesByYear[spanA]?.[ax.key] ?? null;
              const vB = ratesByYear[spanB]?.[ax.key] ?? null;
              const pp = spanA !== spanB ? computePpDelta(vA, vB) : null;
              return (
                <div key={ax.key} className="ledger-item" title={spanA !== spanB ? `${spanA} → ${spanB}` : `Censo ${spanB}`}>
                  <span className="ledger-lbl">{ax.label}</span>
                  <span className={`ledger-val ledger-val-sm ${pp === null ? '' : pp >= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                    {spanA !== spanB ? fmtNullablePp(pp) : vB !== null ? `${vB.toFixed(1)}%` : 'N/D'}
                  </span>
                  <span className="ledger-sub mono">
                    {spanA !== spanB ? `${spanB}: ${vB !== null ? `${vB.toFixed(1)}%` : 'N/D'}` : `Censo ${spanB}`}
                  </span>
                </div>
              );
            })}
          </div>
        </ChartPanel>

        <ChartPanel
          title={`${aguaDef.title} (${allYears.join(' · ')})`}
          info={{
            title: aguaDef.title,
            badge: allYears.join(' · '),
            summary: 'Barras horizontales agrupadas por censo para comparar cada fuente de abastecimiento de agua.',
            steps: [{ icon: Droplets, title: 'Lectura directa', text: 'Cada categoría muestra sus 3 censos lado a lado con la variación neta en puntos porcentuales.' }],
          }}
        >
          <GroupedCensusBars years={allYears} rows={modRowsByKey.agua} />
        </ChartPanel>
      </div>

      <div className="grid-3 grid-stretch">
        {secondaryDefs.map((cfg) => {
          const Icon = cfg.icon;
          return (
            <ChartPanel
              key={cfg.key}
              title={cfg.title}
              info={{
                title: cfg.title,
                badge: allYears.join(' · '),
                summary: `Compara la distribución de ${cfg.title.toLowerCase()} entre ${allYears.join(', ')}.`,
                steps: [{ icon: Icon, title: 'Barras por censo', text: 'Permite detectar cambios en categorías principales y minoritarias por igual.' }],
              }}
            >
              <GroupedCensusBars years={allYears} rows={modRowsByKey[cfg.key]} />
            </ChartPanel>
          );
        })}
      </div>
    </div>
  );
});
