import { memo, useMemo } from 'react';
import { Home, Layers, TrendingUp, Users } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import {
  SmallMultiplesGrid,
  StackedArea100Chart,
  type SmallMultipleItem,
  type StackedAreaYear,
} from '../../../components/charts/IntercensalCharts';
import type { CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { summarizeTerritoryForYear, type TerritoryYearSummary } from '../../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import {
  COMP_EDAD_COLORS,
  COMP_EDAD_LABELS,
  COMP_HOG_COLORS,
  COMP_HOG_LABELS,
  COMP_VIV_COLORS,
  COMP_VIV_LABELS,
  PCT_INDICATORS,
  SMALL_MULTIPLE_KEYS,
} from './intercensalConfig';

const EMPTY: readonly GeoRowBase[] = [];

interface SerieTabProps {
  geo: GeoFilter;
  allYears: readonly CensusYear[];
  terByYear: Record<CensusYear, GeoRowBase[]>;
}

export const SerieTab = memo(function SerieTab({
  geo,
  allYears,
  terByYear,
}: SerieTabProps) {
  const qDem = useMultiCensusTable('demografia', allYears, true);
  const qEdu = useMultiCensusTable('educacion', allYears, true);
  const qViv = useMultiCensusTable('viviendaFisica', allYears, true);
  const qSrv = useMultiCensusTable('viviendaServicios', allYears, true);
  const qEst = useMultiCensusTable('hogaresEstructura', allYears, true);
  const qEq = useMultiCensusTable('hogaresEquipamiento', allYears, true);

  const isSyncing =
    qDem.isAnyLoading ||
    qEdu.isAnyLoading ||
    qViv.isAnyLoading ||
    qSrv.isAnyLoading ||
    qEst.isAnyLoading ||
    qEq.isAnyLoading;

  const { compEdad, compVivienda, compHogar, smallMultiples } = useMemo(() => {
    const byYear: Record<CensusYear, TerritoryYearSummary> = {};
    for (const y of allYears) {
      byYear[y] = summarizeTerritoryForYear(
        y,
        {
          territorio: terByYear[y] || EMPTY,
          demografia: qDem.dataByYear[y] || EMPTY,
          educacion: qEdu.dataByYear[y] || EMPTY,
          viviendaFisica: qViv.dataByYear[y] || EMPTY,
          viviendaServicios: qSrv.dataByYear[y] || EMPTY,
          hogaresEstructura: qEst.dataByYear[y] || EMPTY,
          hogaresEquipamiento: qEq.dataByYear[y] || EMPTY,
        },
        geo
      );
    }

    const edad: StackedAreaYear[] = [];
    const viv: StackedAreaYear[] = [];
    const hog: StackedAreaYear[] = [];

    for (const y of allYears) {
      const s = byYear[y];
      if (!s?.hasData) continue;
      if (s.dem) {
        edad.push({ year: y, values: [s.dem.pctJovenes * 100, s.dem.pctAdultos * 100, s.dem.pctMayores * 100] });
      }
      if (s.vivOcupPct !== null) {
        const ocup = s.vivOcupPct;
        const desoc = s.vivDesocPct ?? 0;
        const cons = s.vivConstPct ?? 0;
        const ocas = s.vivOcasPct ?? Math.max(0, 100 - ocup - desoc - cons);
        viv.push({ year: y, values: [ocup, desoc, cons, ocas] });
      }
      if (s.hogNucPct !== null) {
        hog.push({ year: y, values: [s.hogNucPct, s.hogExtPct ?? 0, s.hogUniPct ?? 0, s.hogCompPct ?? 0] });
      }
    }

    const sm: SmallMultipleItem[] = PCT_INDICATORS.filter((x) => SMALL_MULTIPLE_KEYS.has(x.key)).map((ind) => ({
      label: ind.label,
      note: ind.note,
      points: allYears.map((y) => ({
        year: y,
        value: (byYear[y]?.[ind.key] as number | null) ?? null,
      })),
    }));

    return { compEdad: edad, compVivienda: viv, compHogar: hog, smallMultiples: sm };
  }, [allYears, terByYear, qDem.dataByYear, qEdu.dataByYear, qViv.dataByYear, qSrv.dataByYear, qEst.dataByYear, qEq.dataByYear, geo]);

  const spanLabel = allYears.join(' · ');

  return (
    <div className="stack">
      {isSyncing && <span className="sync-pill">Sincronizando serie completa ({spanLabel})…</span>}
      <div className="grid-3 grid-stretch">
        <ChartPanel
          title="Grupos de Edad"
          description={`Composición porcentual (${spanLabel})`}
          info={{
            title: 'Estructura Etaria',
            badge: spanLabel,
            summary: 'Muestra cómo evoluciona el reparto entre infancia (0–14), edad activa (15–64) y adulto mayor (65+).',
            steps: [{ icon: Users, title: 'Transición', text: 'Cada barra suma 100% para comparar pesos relativos entre censos.' }],
          }}
        >
          <StackedArea100Chart seriesLabels={COMP_EDAD_LABELS} seriesColors={COMP_EDAD_COLORS} data={compEdad} />
        </ChartPanel>

        <ChartPanel
          title="Condición de Vivienda"
          description={`Parque habitacional (${spanLabel})`}
          info={{
            title: 'Condición del Parque Habitacional',
            badge: spanLabel,
            summary: 'Compara viviendas ocupadas, desocupadas, en construcción y ocasionales a través de los censos.',
            steps: [{ icon: Home, title: 'Lectura', text: 'La leyenda inferior muestra el valor actual y el cambio en pp frente al primer censo.' }],
          }}
        >
          <StackedArea100Chart seriesLabels={COMP_VIV_LABELS} seriesColors={COMP_VIV_COLORS} data={compVivienda} />
        </ChartPanel>

        <ChartPanel
          title="Tipo de Hogar"
          description={`Estructura familiar (${spanLabel})`}
          info={{
            title: 'Estructura de Hogares',
            badge: spanLabel,
            summary: 'Evolución de hogares nucleares, extendidos, unipersonales y compuestos.',
            steps: [{ icon: Layers, title: 'Cambio familiar', text: 'Refleja tendencias como el aumento de hogares unipersonales o cambios en hogares nucleares.' }],
          }}
        >
          <StackedArea100Chart seriesLabels={COMP_HOG_LABELS} seriesColors={COMP_HOG_COLORS} data={compHogar} />
        </ChartPanel>
      </div>

      <ChartPanel
        title={`Small Multiples · Trayectoria por Indicador (${allYears.join(' → ')})`}
        description="Evolución histórica por indicador con escala ajustada para resaltar la pendiente y el cambio neto"
        info={{
          title: 'Small Multiples',
          badge: `${allYears.join(' → ')}`,
          summary: 'Cuadrícula de mini-series que permite comparar la trayectoria de 9 indicadores clave sin superponer líneas.',
          steps: [
            { icon: TrendingUp, title: 'Pendiente y píldora', text: 'El color y la píldora superior indican la variación total entre el primer y último censo disponible.' },
          ],
        }}
      >
        <SmallMultiplesGrid items={smallMultiples} />
      </ChartPanel>
    </div>
  );
});
