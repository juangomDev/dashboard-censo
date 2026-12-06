import type { DumbbellRow } from '../../../components/charts/AdvancedCharts';
import { fmtDec, fmtInt, fmtPct, safeDiv, type DemografiaStats } from '../../../services/data/aggregator';
import { AGE_LABELS } from '../../../services/data/types';

export interface DemografiaInsights {
  shapeLabel: string;
  agingStage: string;
  depStage: string;
  supportRatio: number;
  narrative: string;
  lifeStageDumbbell: DumbbellRow[];
}

export function buildDemografiaInsights(
  cur: DemografiaStats,
  nat: DemografiaStats,
  territoryName: string,
  isNational: boolean
): DemografiaInsights {
  const aging = cur.indiceEnvejecimiento;
  const dep = cur.razonDependencia;

  const agingStage = aging < 30 ? 'Joven' : aging < 60 ? 'Transición' : 'Envejecida';
  const depStage = dep < 50 ? 'Baja' : dep < 65 ? 'Moderada' : 'Alta';

  const shapeLabel =
    aging < 30
      ? 'Pirámide Progresiva (Base Joven)'
      : aging < 55 && cur.pctAdultos >= 0.62
        ? 'En Transición · Bono Demográfico'
        : aging < 75
          ? 'Pirámide Estacionaria / Madura'
          : 'Pirámide Envejecida';

  const dependents = cur.pctJovenes + cur.pctMayores;
  const supportRatio = safeDiv(cur.pctAdultos, dependents);

  const diffAge = cur.edadMediana - nat.edadMediana;
  const compPhrase = isNational
    ? `La edad mediana nacional es de ${fmtDec(cur.edadMediana, 1)} años y el grupo quinquenal más numeroso es ${AGE_LABELS[cur.modalIdx]} años.`
    : Math.abs(diffAge) < 0.4
      ? `Su edad mediana (${fmtDec(cur.edadMediana, 1)} años) coincide con el promedio nacional, con pico poblacional en ${AGE_LABELS[cur.modalIdx]} años.`
      : diffAge < 0
        ? `Es ${fmtDec(Math.abs(diffAge), 1)} años más joven que el promedio nacional (${fmtDec(cur.edadMediana, 1)} vs ${fmtDec(nat.edadMediana, 1)} años), con mayor concentración en ${AGE_LABELS[cur.modalIdx]} años.`
        : `Es ${fmtDec(diffAge, 1)} años mayor que el promedio nacional (${fmtDec(cur.edadMediana, 1)} vs ${fmtDec(nat.edadMediana, 1)} años), con pico en ${AGE_LABELS[cur.modalIdx]} años.`;

  const narrative = `${territoryName} presenta una estructura de tipo "${shapeLabel}": ${fmtPct(cur.pctAdultos)} de la población está en edad productiva (15–64 años), lo que equivale a ${fmtDec(supportRatio, 2)} personas activas por cada dependiente (0–14 o 65+). ${compPhrase}`;

  const sumRange = (arr: number[], start: number, end?: number) => arr.slice(start, end).reduce((a, b) => a + b, 0);

  const stages = [
    { label: 'Infancia', sub: '0–9 años', h: sumRange(cur.edadH, 0, 2), m: sumRange(cur.edadM, 0, 2) },
    { label: 'Adolescencia', sub: '10–19 años', h: sumRange(cur.edadH, 2, 4), m: sumRange(cur.edadM, 2, 4) },
    { label: 'Juventud', sub: '20–29 años', h: sumRange(cur.edadH, 4, 6), m: sumRange(cur.edadM, 4, 6) },
    { label: 'Adultez Joven', sub: '30–49 años', h: sumRange(cur.edadH, 6, 10), m: sumRange(cur.edadM, 6, 10) },
    { label: 'Adultez Madura', sub: '50–64 años', h: sumRange(cur.edadH, 10, 13), m: sumRange(cur.edadM, 10, 13) },
    { label: 'Adulto Mayor', sub: '65+ años', h: sumRange(cur.edadH, 13), m: sumRange(cur.edadM, 13) },
  ];

  const lifeStageDumbbell: DumbbellRow[] = stages.map((st) => {
    const tot = st.h + st.m || 1;
    const pctH = (st.h / tot) * 100;
    const pctM = (st.m / tot) * 100;
    return {
      label: st.label,
      sub: st.sub,
      aVal: pctH,
      bVal: pctM,
      aTip: `${st.label} (${st.sub}) · Hombres: ${fmtInt(st.h)} (${pctH.toFixed(1)}%)`,
      bTip: `${st.label} (${st.sub}) · Mujeres: ${fmtInt(st.m)} (${pctM.toFixed(1)}%)`,
    };
  });

  return {
    shapeLabel,
    agingStage,
    depStage,
    supportRatio,
    narrative,
    lifeStageDumbbell,
  };
}
