import { memo, useMemo, useState } from 'react';
import { BedDouble, Car, Home, Refrigerator, Users, Wifi } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import { ArrowCometChart, type ArrowRow } from '../../../components/charts/IntercensalCharts';
import type { CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { filterRowsByGeo, num, sumColumns } from '../../../services/data/aggregator';
import { computePpDelta, fmtNullablePp } from '../../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { GroupedCensusBars, type GroupedBarRow } from './GroupedCensusBars';
import { getDefaultYearPair, PeriodPills, type YearPair } from './PeriodPills';

const EMPTY: readonly GeoRowBase[] = [];

const TIC_ITEMS: ReadonlyArray<readonly [string, string]> = [
  ['tec_televisor__1', 'Televisor'],
  ['tec_movil__1', 'Teléfono móvil'],
  ['tec_tv_suscripcion__1', 'TV suscripción'],
  ['tec_telefono_fijo__1', 'Teléfono fijo'],
  ['tec_internet__1', 'Internet'],
  ['tec_computadora__1', 'Computadora'],
];

const EQUIP_MOV_ITEMS: ReadonlyArray<readonly [string, string]> = [
  ['art_nevera__1', 'Nevera'],
  ['art_cocina__1', 'Cocina'],
  ['art_lavadora__1', 'Lavadora'],
  ['art_radio__1', 'Radio'],
  ['art_aire__1', 'Aire acond.'],
  ['art_microondas__1', 'Microondas'],
  ['veh_carro__1', 'Carro particular'],
  ['veh_moto__1', 'Moto particular'],
  ['veh_bicicleta__1', 'Bicicleta'],
];

interface HogaresIntercensalTabProps {
  geo: GeoFilter;
  territoryName: string;
  allYears: readonly CensusYear[];
}

export const HogaresIntercensalTab = memo(function HogaresIntercensalTab({
  geo,
  territoryName,
  allYears,
}: HogaresIntercensalTabProps) {
  const [pair, setPair] = useState<YearPair>(() => getDefaultYearPair(allYears));

  const qEst = useMultiCensusTable('hogaresEstructura', allYears, true);
  const qEq = useMultiCensusTable('hogaresEquipamiento', allYears, true);

  const isSyncing = qEst.isAnyLoading || qEq.isAnyLoading;

  const { estByYear, eqByYear } = useMemo(() => {
    const est: Record<CensusYear, Record<string, number>> = {};
    const eq: Record<CensusYear, Record<string, number>> = {};
    for (const y of allYears) {
      est[y] = sumColumns(filterRowsByGeo(qEst.dataByYear[y] || EMPTY, geo));
      eq[y] = sumColumns(filterRowsByGeo(qEq.dataByYear[y] || EMPTY, geo));
    }
    return { estByYear: est, eqByYear: eq };
  }, [allYears, qEst.dataByYear, qEq.dataByYear, geo]);

  const { ticArrows, equipMovArrows, tipoRows, tamanoRows, dormRows, structLedger } = useMemo(() => {
    const calcEquipPct = (y: CensusYear, col: string): number | null => {
      const s = eqByYear[y];
      if (!s) return null;
      const totH = num(s, 'total_hogares');
      if (totH <= 0) return null;
      const val = num(s, col);
      const noVal = num(s, col.replace('__1', '__2'));
      if (val === 0 && noVal === 0) return null;
      return (val / totH) * 100;
    };

    const tic: ArrowRow[] = TIC_ITEMS.map(([col, label]) => ({
      label,
      baseVal: calcEquipPct(pair.a, col),
      targetVal: calcEquipPct(pair.b, col),
    }));

    const equipMov: ArrowRow[] = EQUIP_MOV_ITEMS.map(([col, label]) => ({
      label,
      baseVal: calcEquipPct(pair.a, col),
      targetVal: calcEquipPct(pair.b, col),
    }));

    const buildRows = (defs: ReadonlyArray<{ col: string; label: string }>): GroupedBarRow[] => {
      const tots = allYears.map((y) => defs.reduce((acc, d) => acc + num(estByYear[y] || {}, d.col), 0));
      return defs.map((d) => ({
        label: d.label,
        values: allYears.map((y, idx) => (tots[idx] > 0 ? (num(estByYear[y] || {}, d.col) / tots[idx]) * 100 : null)),
      }));
    };

    const tipo = buildRows([
      { col: 'tipo_hogar__nuc', label: 'Nuclear' },
      { col: 'tipo_hogar__ext', label: 'Extendido' },
      { col: 'tipo_hogar__uni', label: 'Unipersonal' },
      { col: 'tipo_hogar__comp', label: 'Compuesto' },
    ]);

    const tamano = buildRows([
      { col: 'tamano_clase__k1', label: '1 persona' },
      { col: 'tamano_clase__k2', label: '2 personas' },
      { col: 'tamano_clase__k3', label: '3 personas' },
      { col: 'tamano_clase__k4', label: '4 personas' },
      { col: 'tamano_clase__k5', label: '5 personas' },
      { col: 'tamano_clase__k6mas', label: '6+ personas' },
    ]);

    const dorm = buildRows([
      { col: 'cuartos_dormir__0', label: 'Sin dormitorio' },
      { col: 'cuartos_dormir__1', label: '1 dormitorio' },
      { col: 'cuartos_dormir__2', label: '2 dormitorios' },
      { col: 'cuartos_dormir__3', label: '3 dormitorios' },
      { col: 'cuartos_dormir__4', label: '4 dormitorios' },
      { col: 'cuartos_dormir__5mas', label: '5+ dormitorios' },
    ]);

    const firstY = allYears[0] || '2001';
    const lastY = allYears[allYears.length - 1] || '2024';
    const calcExcl = (y: CensusYear, prefix: string): number | null => {
      const s = estByYear[y] || {};
      const si = num(s, `${prefix}__1`);
      const no = num(s, `${prefix}__2`);
      return si + no > 0 ? (si / (si + no)) * 100 : null;
    };
    const calcNuc = (y: CensusYear): number | null => {
      const s = estByYear[y] || {};
      const tot = num(s, 'total_hogares');
      return tot > 0 ? (num(s, 'tipo_hogar__nuc') / tot) * 100 : null;
    };

    const ledger = [
      { label: 'Baño exclusivo', vB: calcExcl(lastY, 'bano_ducha_exclusivo'), pp: computePpDelta(calcExcl(firstY, 'bano_ducha_exclusivo'), calcExcl(lastY, 'bano_ducha_exclusivo')) },
      { label: 'Cocina exclusiva', vB: calcExcl(lastY, 'cocina_exclusiva'), pp: computePpDelta(calcExcl(firstY, 'cocina_exclusiva'), calcExcl(lastY, 'cocina_exclusiva')) },
      { label: 'Hogar nuclear', vB: calcNuc(lastY), pp: computePpDelta(calcNuc(firstY), calcNuc(lastY)) },
    ];

    return {
      ticArrows: tic,
      equipMovArrows: equipMov,
      tipoRows: tipo,
      tamanoRows: tamano,
      dormRows: dorm,
      structLedger: ledger,
    };
  }, [allYears, eqByYear, estByYear, pair]);

  return (
    <div className="stack">
      <div className="grid-2 grid-stretch">
        <ChartPanel
          title={`Conectividad y TIC (${pair.a} → ${pair.b}) · ${territoryName}`}
          allowSvgExport
          headerRight={
            <div className="ic-map-header-controls">
              {isSyncing && <span className="sync-pill">Sincronizando…</span>}
              <PeriodPills allYears={allYears} value={pair} onChange={setPair} ariaLabel="Período de equipamiento y TIC" />
            </div>
          }
          info={{
            title: 'Conectividad y TIC',
            badge: `${pair.a} → ${pair.b}`,
            summary: 'Muestra el cambio porcentual en acceso a televisor, teléfono móvil, TV suscripción, telefonía fija, Internet y computadora.',
            steps: [{ icon: Wifi, title: 'Brecha digital', text: 'Compara cualquier par de censos con el selector superior.' }],
          }}
        >
          <ArrowCometChart rows={ticArrows} baseLabel={`Censo ${pair.a}`} targetLabel={`Censo ${pair.b}`} />
        </ChartPanel>

        <ChartPanel
          title={`Electrodomésticos y Movilidad (${pair.a} → ${pair.b})`}
          allowSvgExport
          info={{
            title: 'Electrodomésticos y Vehículos',
            badge: `${pair.a} → ${pair.b}`,
            summary: 'Compara el equipamiento del hogar (nevera, cocina, lavadora, radio, aire, microondas) y tenencia de carro, moto y bicicleta.',
            steps: [
              { icon: Refrigerator, title: 'N/D histórico', text: 'Variables no medidas en un censo (ej. cocina en 2001 o microondas en 2011) aparecen como N/D.' },
              { icon: Car, title: 'Movilidad', text: 'Mide el cambio en parque automotor y motos particulares por hogar.' },
            ],
          }}
        >
          <ArrowCometChart rows={equipMovArrows} baseLabel={`Censo ${pair.a}`} targetLabel={`Censo ${pair.b}`} />
        </ChartPanel>
      </div>

      <div className="grid-3 grid-stretch">
        <ChartPanel
          title={`Tipo de Hogar (${allYears.join(' · ')})`}
          info={{
            title: 'Tipología Familiar',
            badge: allYears.join(' · '),
            summary: 'Compara la composición de hogares nucleares, extendidos, unipersonales y compuestos.',
            steps: [{ icon: Home, title: 'Exclusividad', text: 'El pie resume el cambio neto en baño exclusivo, cocina exclusiva y hogar nuclear.' }],
          }}
        >
          <GroupedCensusBars years={allYears} rows={tipoRows} />
          <div className="stat-ledger no-bottom cols-3 u-mt-8">
            {structLedger.map((it) => (
              <div key={it.label} className="ledger-item">
                <span className="ledger-lbl">{it.label}</span>
                <span className={`ledger-val ledger-val-sm ${(it.pp ?? 0) >= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                  {fmtNullablePp(it.pp)}
                </span>
              </div>
            ))}
          </div>
        </ChartPanel>

        <ChartPanel
          title={`Tamaño del Hogar (${allYears.join(' · ')})`}
          info={{
            title: 'Tamaño del Hogar',
            badge: allYears.join(' · '),
            summary: 'Evolución del número de integrantes por hogar (de 1 persona hasta 6 o más).',
            steps: [{ icon: Users, title: 'Hogares más pequeños', text: 'Permite visualizar la transición hacia hogares de 1 a 3 integrantes.' }],
          }}
        >
          <GroupedCensusBars years={allYears} rows={tamanoRows} />
        </ChartPanel>

        <ChartPanel
          title={`Cuartos para Dormir (${allYears.join(' · ')})`}
          info={{
            title: 'Dormitorios por Hogar',
            badge: allYears.join(' · '),
            summary: 'Distribución histórica de la cantidad de dormitorios disponibles en los hogares.',
            steps: [{ icon: BedDouble, title: 'Espacio habitacional', text: 'Ayuda a evaluar cambios en hacinamiento y amplitud de la vivienda.' }],
          }}
        >
          <GroupedCensusBars years={allYears} rows={dormRows} />
        </ChartPanel>
      </div>
    </div>
  );
});
