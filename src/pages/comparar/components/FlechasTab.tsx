import { memo, useMemo, useState } from 'react';
import { ArrowRight, Calculator, Scale, TrendingUp } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import { EduPopover } from '../../../components/charts/EduPopover';
import {
  ArrowCometChart,
  DivergingDeltaChart,
  type ArrowRow,
  type DivergingRow,
} from '../../../components/charts/IntercensalCharts';
import type { CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { computePpDelta, summarizeTerritoryForYear } from '../../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { PCT_INDICATORS, SUMMARY_KEYS, type IndicatorGroup } from './intercensalConfig';
import { getDefaultYearPair, PeriodPills, type YearPair } from './PeriodPills';

const EMPTY: readonly GeoRowBase[] = [];

interface FlechasTabProps {
  geo: GeoFilter;
  territoryName: string;
  allYears: readonly CensusYear[];
  terByYear: Record<CensusYear, GeoRowBase[]>;
}

export const FlechasTab = memo(function FlechasTab({
  geo,
  territoryName,
  allYears,
  terByYear,
}: FlechasTabProps) {
  const [indGroup, setIndGroup] = useState<IndicatorGroup>('resumen');
  const [pair, setPair] = useState<YearPair>(() => getDefaultYearPair(allYears));
  const yearA = pair.a;
  const yearB = pair.b;
  const pairYears = useMemo(() => (yearA === yearB ? [yearB] : [yearA, yearB]), [yearA, yearB]);

  const qEdu = useMultiCensusTable('educacion', pairYears, true);
  const qViv = useMultiCensusTable('viviendaFisica', pairYears, true);
  const qSrv = useMultiCensusTable('viviendaServicios', pairYears, true);
  const qEq = useMultiCensusTable('hogaresEquipamiento', pairYears, true);

  const isSyncing = qEdu.isAnyLoading || qViv.isAnyLoading || qSrv.isAnyLoading || qEq.isAnyLoading;

  const { sumA, sumB } = useMemo(() => {
    const build = (y: CensusYear) =>
      summarizeTerritoryForYear(
        y,
        {
          territorio: terByYear[y] || EMPTY,
          demografia: EMPTY,
          educacion: qEdu.dataByYear[y] || EMPTY,
          viviendaFisica: qViv.dataByYear[y] || EMPTY,
          viviendaServicios: qSrv.dataByYear[y] || EMPTY,
          hogaresEstructura: EMPTY,
          hogaresEquipamiento: qEq.dataByYear[y] || EMPTY,
        },
        geo
      );
    return { sumA: build(yearA), sumB: build(yearB) };
  }, [yearA, yearB, terByYear, qEdu.dataByYear, qViv.dataByYear, qSrv.dataByYear, qEq.dataByYear, geo]);

  const { arrowRows, divergingRows, gains, drops } = useMemo(() => {
    const list =
      indGroup === 'resumen'
        ? PCT_INDICATORS.filter((x) => SUMMARY_KEYS.has(x.key))
        : PCT_INDICATORS.filter((x) => x.group === indGroup);

    const arrows: ArrowRow[] = list.map((ind) => ({
      label: ind.label,
      baseVal: (sumA?.[ind.key] as number | null) ?? null,
      targetVal: (sumB?.[ind.key] as number | null) ?? null,
      note: ind.note,
    }));

    const diverging: DivergingRow[] = arrows.map((r) => ({
      label: r.label,
      delta: computePpDelta(r.baseVal, r.targetVal),
      detail:
        r.baseVal !== null && r.targetVal !== null
          ? `${yearA}: ${r.baseVal.toFixed(1)}% → ${yearB}: ${r.targetVal.toFixed(1)}%`
          : undefined,
    }));

    let g = 0;
    let d = 0;
    for (const r of diverging) {
      if (r.delta === null) continue;
      if (r.delta > 0.05) g += 1;
      else if (r.delta < -0.05) d += 1;
    }

    return { arrowRows: arrows, divergingRows: diverging, gains: g, drops: d };
  }, [indGroup, sumA, sumB, yearA, yearB]);

  return (
    <div className="stack">
      <div className="ic-subnav">
        <div className="ic-filter-row">
          <span className="ic-filter-lbl">Dimensión:</span>
          <div className="segmented" role="tablist" aria-label="Dimensión de indicadores">
            <button type="button" className={indGroup === 'resumen' ? 'active' : ''} onClick={() => setIndGroup('resumen')}>
              Resumen clave
            </button>
            <button type="button" className={indGroup === 'servicios' ? 'active' : ''} onClick={() => setIndGroup('servicios')}>
              Servicios básicos
            </button>
            <button type="button" className={indGroup === 'hogares' ? 'active' : ''} onClick={() => setIndGroup('hogares')}>
              Hogares y TIC
            </button>
          </div>
          {isSyncing && <span className="sync-pill">Sincronizando censos…</span>}
        </div>
        <PeriodPills allYears={allYears} value={pair} onChange={setPair} ariaLabel="Período para Flechas y Variación" />
      </div>

      <div className="grid-2 grid-stretch">
        <ChartPanel
          title={`Gráfico de Flechas / Cometa (${yearA} → ${yearB})`}
          description={`Dirección y magnitud del salto porcentual en ${territoryName}`}
          allowSvgExport
          info={{
            title: 'Lectura del Gráfico de Flechas',
            badge: `${yearA} → ${yearB}`,
            visual: {
              kind: 'legend',
              items: [
                { label: `Avance hacia ${yearB}`, color: 'var(--status-ok)' },
                { label: `Retroceso hacia ${yearB}`, color: 'var(--status-danger)' },
              ],
            },
            summary: 'Cada flecha parte del valor en el censo base (círculo hueco) y apunta al valor en el censo final.',
            steps: [
              { icon: ArrowRight, title: 'Dirección', text: 'Flecha verde hacia la derecha indica mejora; roja a la izquierda indica caída.' },
              { icon: Scale, title: 'Longitud', text: 'Cuanto más larga la flecha, mayor fue el cambio en puntos porcentuales (pp).' },
            ],
          }}
          extraTools={
            <EduPopover title="¿Cómo leer puntos porcentuales (pp) y N/D?">
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>Puntos porcentuales (pp)</strong>
                </div>
                <p>
                  Es la resta directa entre dos coberturas: si un servicio pasó de <mark>70%</mark> a <mark>85%</mark>, avanzó{' '}
                  <strong>+15,0 pp</strong>.
                </p>
                <div className="edu-pop-formula">Δ pp = Cobertura({yearB}) − Cobertura({yearA})</div>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <TrendingUp size={14} strokeWidth={2.2} />
                  <strong>Valores N/D</strong>
                </div>
                <p>
                  Cuando una variable no se midió en un censo histórico (ej. gas directo en 2001 o microondas en 2011) se muestra{' '}
                  <strong>N/D</strong> para evitar saltos artificiales desde 0%.
                </p>
              </div>
            </EduPopover>
          }
        >
          <ArrowCometChart rows={arrowRows} baseLabel={`Censo ${yearA}`} targetLabel={`Censo ${yearB}`} />
          <div className="stat-ledger no-bottom cols-3 u-mt-6">
            <div className="ledger-item">
              <span className="ledger-lbl">Avances</span>
              <span className="ledger-val u-text-ok">{gains}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Retrocesos</span>
              <span className="ledger-val u-text-female">{drops}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Indicadores</span>
              <span className="ledger-val">{arrowRows.length}</span>
            </div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Barras Divergentes de Variación (Δ pp)"
          description="Ordenado de mayor avance a mayor retroceso, centrado en 0"
          allowSvgExport
          info={{
            title: 'Barras Divergentes',
            badge: 'Centrado en 0 pp',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Variación positiva (+ pp)', color: 'var(--status-ok)' },
                { label: 'Variación negativa (− pp)', color: 'var(--status-danger)' },
              ],
            },
            summary: 'Permite comparar de un vistazo qué dimensiones crecieron más rápido y cuáles retrocedieron entre ambos censos.',
            steps: [
              { icon: TrendingUp, title: 'Ranking de cambio', text: 'Los indicadores se ordenan automáticamente del mayor avance al mayor retroceso.' },
            ],
          }}
        >
          <DivergingDeltaChart rows={divergingRows} />
        </ChartPanel>
      </div>
    </div>
  );
});
