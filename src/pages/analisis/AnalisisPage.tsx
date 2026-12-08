import './analisis.css';
import { useCallback, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Calculator, CircleDot, GraduationCap, History, MousePointerClick, ScatterChart, TrendingUp } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import { ConnectedScatterChart, type ConnectedScatterTrail } from '../../components/charts/IntercensalCharts';
import type { CensusTableKey } from '../../config/env';
import {
  computeDemografia,
  computeServiciosRates,
  filterRowsByGeo,
  fmtInt,
  getTerritoryMeta,
  groupRowsByKey,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { sortEditionsChrono } from '../../services/data/intercensal';
import { useCensusCatalog, useCensusTable, useMultiCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams, useShowHistoricalCensuses } from '../../hooks/useGeoParams';
import type { GeoFilter, GeoRowBase } from '../../services/data/types';

type AxisKey =
  | 'internet'
  | 'univ'
  | 'alfa15'
  | 'agua'
  | 'elec'
  | 'gas'
  | 'basura'
  | 'excretas'
  | 'edad'
  | 'envej'
  | 'ocup'
  | 'persHogar'
  | 'movil'
  | 'nevera';

type GapFilter = 'all' | 'pos' | 'neg';

const AXES: Record<AxisKey, { label: string; short: string; unit: string }> = {
  internet: { label: 'Hogares con Internet (%)', short: 'Internet', unit: '%' },
  univ: { label: 'Título Universitario (%)', short: 'Título Univ.', unit: '%' },
  alfa15: { label: 'Alfabetismo 15+ (%)', short: 'Alfabetismo 15+', unit: '%' },
  agua: { label: 'Cobertura de Agua (%)', short: 'Agua', unit: '%' },
  elec: { label: 'Servicio Eléctrico (%)', short: 'Electricidad', unit: '%' },
  gas: { label: 'Gas Directo (%)', short: 'Gas Directo', unit: '%' },
  basura: { label: 'Recolección de Basura (%)', short: 'Basura', unit: '%' },
  excretas: { label: 'Red de Excretas (%)', short: 'Excretas', unit: '%' },
  edad: { label: 'Edad Mediana (años)', short: 'Edad Mediana', unit: ' a.' },
  envej: { label: 'Índice de Envejecimiento (/100)', short: 'Envejecimiento', unit: '' },
  ocup: { label: 'Viviendas Ocupadas (%)', short: 'Ocupación', unit: '%' },
  persHogar: { label: 'Personas por Hogar', short: 'Pers./Hogar', unit: '' },
  movil: { label: 'Teléfono Móvil (%)', short: 'Móvil', unit: '%' },
  nevera: { label: 'Hogares con Nevera (%)', short: 'Nevera', unit: '%' },
};

const PRESETS: Array<{ label: string; x: AxisKey; y: AxisKey }> = [
  { label: 'Internet vs Universidades', x: 'internet', y: 'univ' },
  { label: 'Agua vs Electricidad', x: 'agua', y: 'elec' },
  { label: 'Edad Mediana vs Ocupación', x: 'edad', y: 'ocup' },
  { label: 'Gas vs Internet', x: 'gas', y: 'internet' },
];

const GAP_SPECS: Array<{ key: 'internet' | 'univ' | 'gas' | 'agua' | 'elec' | 'excretas' | 'basura' | 'alfa15' | 'ocup' | 'bano' | 'movil' | 'nevera'; label: string }> = [
  { key: 'internet', label: 'Internet' },
  { key: 'univ', label: 'Título Univ.' },
  { key: 'gas', label: 'Gas Directo' },
  { key: 'agua', label: 'Agua' },
  { key: 'elec', label: 'Electricidad' },
  { key: 'excretas', label: 'Excretas' },
  { key: 'basura', label: 'Basura' },
  { key: 'alfa15', label: 'Alfabetismo 15+' },
  { key: 'ocup', label: 'Viv. Ocupadas' },
  { key: 'bano', label: 'Baño Exclusivo' },
  { key: 'movil', label: 'Teléfono Móvil' },
  { key: 'nevera', label: 'Nevera' },
];

function describePearson(r: number): { strength: string; text: string } {
  const abs = Math.abs(r);
  const dir = r >= 0 ? 'positiva' : 'negativa';
  if (abs >= 0.7) {
    return {
      strength: `Fuerte ${r >= 0 ? '(+)' : '(−)'}`,
      text: `Correlación ${dir} fuerte (r = ${r.toFixed(2)}): ambas variables se mueven estrechamente en ${r >= 0 ? 'la misma dirección' : 'direcciones opuestas'}.`,
    };
  }
  if (abs >= 0.4) {
    return {
      strength: `Moderada ${r >= 0 ? '(+)' : '(−)'}`,
      text: `Correlación ${dir} moderada (r = ${r.toFixed(2)}): existe una tendencia reconocible, aunque con territorios atípicos.`,
    };
  }
  return {
    strength: 'Débil / Nula',
    text: `Correlación débil (r = ${r.toFixed(2)}): el comportamiento de una variable no explica directamente a la otra en este nivel.`,
  };
}

function axisKeyToTable(k: AxisKey): CensusTableKey {
  if (k === 'internet' || k === 'movil' || k === 'nevera') return 'hogaresEquipamiento';
  if (k === 'univ' || k === 'alfa15') return 'educacion';
  if (k === 'agua' || k === 'elec' || k === 'gas' || k === 'basura' || k === 'excretas') return 'viviendaServicios';
  if (k === 'edad' || k === 'envej') return 'demografia';
  if (k === 'ocup') return 'viviendaFisica';
  return 'territorio';
}

function calcSingleAxisValue(k: AxisKey, rows: readonly GeoRowBase[]): number | null {
  if (rows.length === 0) return null;
  const s = sumColumns(rows);
  switch (k) {
    case 'internet': {
      const den = num(s, 'total_hogares');
      return den > 0 ? (num(s, 'tec_internet__1') / den) * 100 : null;
    }
    case 'movil': {
      const den = num(s, 'total_hogares');
      return den > 0 ? (num(s, 'tec_movil__1') / den) * 100 : null;
    }
    case 'nevera': {
      const den = num(s, 'total_hogares');
      return den > 0 ? (num(s, 'art_nevera__1') / den) * 100 : null;
    }
    case 'univ': {
      const den = num(s, 'univ_si') + num(s, 'univ_no');
      return den > 0 ? (num(s, 'univ_si') / den) * 100 : null;
    }
    case 'alfa15': {
      const den = num(s, 'alfa15_si') + num(s, 'alfa15_no');
      return den > 0 ? (num(s, 'alfa15_si') / den) * 100 : null;
    }
    case 'agua':
      return num(s, 'viv_servicios_base') > 0 ? computeServiciosRates(s).pctAgua * 100 : null;
    case 'elec':
      return num(s, 'viv_servicios_base') > 0 ? computeServiciosRates(s).pctElec * 100 : null;
    case 'gas': {
      const den = num(s, 'gas_directo_si') + num(s, 'gas_directo_no');
      return den > 0 && num(s, 'viv_servicios_base') > 0 ? computeServiciosRates(s).pctGas * 100 : null;
    }
    case 'basura':
      return num(s, 'viv_servicios_base') > 0 ? computeServiciosRates(s).pctBasura * 100 : null;
    case 'excretas':
      return num(s, 'viv_servicios_base') > 0 ? computeServiciosRates(s).pctExcretas * 100 : null;
    case 'edad': {
      const d = computeDemografia(s);
      return d.total > 0 ? d.edadMediana : null;
    }
    case 'envej': {
      const d = computeDemografia(s);
      return d.total > 0 ? d.indiceEnvejecimiento : null;
    }
    case 'ocup': {
      const den = num(s, 'total_viviendas');
      return den > 0 ? (num(s, 'viv_ocupadas') / den) * 100 : null;
    }
    case 'persHogar': {
      const hog = num(s, 'total_hogares');
      return hog > 0 ? num(s, 'total_personas') / hog : null;
    }
  }
}

export default function AnalisisPage() {
  const { geo, setGeo } = useGeoParams();
  const [showHistorical] = useShowHistoricalCensuses();
  const editions = useCensusCatalog();
  const chronoYears = useMemo(() => sortEditionsChrono(editions).map((e) => e.year), [editions]);
  const [axisX, setAxisX] = useState<AxisKey>('internet');
  const [axisY, setAxisY] = useState<AxisKey>('univ');
  const [gapFilter, setGapFilter] = useState<GapFilter>('all');
  const [showTrails, setShowTrails] = useState(false);

  const canCompareCensuses = showHistorical && chronoYears.length >= 2;
  const tableX = axisKeyToTable(axisX);
  const tableY = axisKeyToTable(axisY);
  const trailsActive = canCompareCensuses && showTrails;
  const qMultiX = useMultiCensusTable(tableX, chronoYears, trailsActive);
  const qMultiY = useMultiCensusTable(tableY, chronoYears, trailsActive && tableY !== tableX);

  const levelKeyField: 'cod_entidad' | 'cod_municipio' | 'cod_parroquia' = !geo.ent
    ? 'cod_entidad'
    : !geo.mun
      ? 'cod_municipio'
      : 'cod_parroquia';

  // O(1) pre-indexing per census year for connected scatterplot trails
  const multiXByYearCode = useMemo(() => {
    const out: Record<string, Map<string, GeoRowBase[]>> = {};
    if (!trailsActive) return out;
    for (const y of chronoYears) {
      const scoped = filterRowsByGeo(qMultiX.dataByYear[y] || [], {
        ent: !geo.ent ? '' : geo.ent,
        mun: !geo.mun ? '' : geo.mun,
        par: '',
      });
      out[y] = groupRowsByKey(scoped, levelKeyField);
    }
    return out;
  }, [trailsActive, chronoYears, qMultiX.dataByYear, geo.ent, geo.mun, levelKeyField]);

  const multiYByYearCode = useMemo(() => {
    if (!trailsActive || tableY === tableX) return multiXByYearCode;
    const out: Record<string, Map<string, GeoRowBase[]>> = {};
    for (const y of chronoYears) {
      const scoped = filterRowsByGeo(qMultiY.dataByYear[y] || [], {
        ent: !geo.ent ? '' : geo.ent,
        mun: !geo.mun ? '' : geo.mun,
        par: '',
      });
      out[y] = groupRowsByKey(scoped, levelKeyField);
    }
    return out;
  }, [trailsActive, tableY, tableX, multiXByYearCode, chronoYears, qMultiY.dataByYear, geo.ent, geo.mun, levelKeyField]);

  const handleTrailSelect = useCallback(
    (cod: string) => {
      if (!geo.ent) setGeo({ ent: cod, mun: '', par: '' });
      else if (!geo.mun) setGeo({ mun: cod, par: '' });
      else setGeo({ par: cod });
    },
    [geo.ent, geo.mun, setGeo]
  );

  const qTer = useCensusTable('territorio');
  const qDem = useCensusTable('demografia');
  const qEdu = useCensusTable('educacion');
  const qViv = useCensusTable('viviendaFisica');
  const qSrv = useCensusTable('viviendaServicios');
  const qEst = useCensusTable('hogaresEstructura');
  const qEq = useCensusTable('hogaresEquipamiento');

  const isLoading = qTer.isLoading || qDem.isLoading || qEdu.isLoading || qViv.isLoading || qSrv.isLoading || qEst.isLoading || qEq.isLoading;
  const error = qTer.error || qDem.error || qEdu.error || qViv.error || qSrv.error || qEst.error || qEq.error;

  const computed = useMemo(() => {
    if (isLoading || error) return null;
    const ter = qTer.data || [];
    const dem = qDem.data || [];
    const edu = qEdu.data || [];
    const viv = qViv.data || [];
    const srv = qSrv.data || [];
    const est = qEst.data || [];
    const eq = qEq.data || [];

    const calcMetrics = (f: GeoFilter) => {
      const sTer = sumColumns(filterRowsByGeo(ter, f));
      const sDem = computeDemografia(sumColumns(filterRowsByGeo(dem, f)));
      const sEdu = sumColumns(filterRowsByGeo(edu, f));
      const sViv = sumColumns(filterRowsByGeo(viv, f));
      const sSrv = computeServiciosRates(sumColumns(filterRowsByGeo(srv, f)));
      const sEst = sumColumns(filterRowsByGeo(est, f));
      const sEq = sumColumns(filterRowsByGeo(eq, f));
      const pob = num(sTer, 'total_personas');
      const hog = num(sEst, 'total_hogares') || num(sEq, 'total_hogares');

      return {
        pob,
        internet: safeDiv(num(sEq, 'tec_internet__1'), num(sEq, 'total_hogares')) * 100,
        movil: safeDiv(num(sEq, 'tec_movil__1'), num(sEq, 'total_hogares')) * 100,
        nevera: safeDiv(num(sEq, 'art_nevera__1'), num(sEq, 'total_hogares')) * 100,
        univ: safeDiv(num(sEdu, 'univ_si'), num(sEdu, 'univ_si') + num(sEdu, 'univ_no')) * 100,
        alfa15: safeDiv(num(sEdu, 'alfa15_si'), num(sEdu, 'alfa15_si') + num(sEdu, 'alfa15_no')) * 100,
        agua: sSrv.pctAgua * 100,
        elec: sSrv.pctElec * 100,
        gas: sSrv.pctGas * 100,
        basura: sSrv.pctBasura * 100,
        excretas: sSrv.pctExcretas * 100,
        edad: sDem.edadMediana,
        envej: sDem.indiceEnvejecimiento,
        ocup: safeDiv(num(sViv, 'viv_ocupadas'), num(sViv, 'total_viviendas')) * 100,
        persHogar: safeDiv(pob, hog),
        bano: safeDiv(num(sEst, 'bano_ducha_exclusivo__1'), num(sEst, 'bano_ducha_exclusivo__1') + num(sEst, 'bano_ducha_exclusivo__2')) * 100,
      };
    };

    const natM = calcMetrics({ ent: '', mun: '', par: '' });
    const curM = calcMetrics(geo);
    const meta = getTerritoryMeta(ter, geo);

    let scopeLabel = '25 Entidades Federales';
    const units: Array<{ id: string; name: string; x: number; y: number; pob: number; onClick: () => void; active: boolean }> = [];
    const stateMetrics: Array<{ name: string; m: ReturnType<typeof calcMetrics> }> = [];

    if (!geo.ent) {
      const ents = [...new Map(ter.map((r: GeoRowBase) => [r.cod_entidad, r.entidad])).entries()];
      for (const [cod, name] of ents) {
        const m = calcMetrics({ ent: cod, mun: '', par: '' });
        stateMetrics.push({ name, m });
        units.push({ id: cod, name, x: m[axisX], y: m[axisY], pob: m.pob, onClick: () => setGeo({ ent: cod, mun: '', par: '' }), active: false });
      }
    } else if (!geo.mun) {
      scopeLabel = `Municipios de ${meta.entName}`;
      const muns = [...new Map(filterRowsByGeo(ter, { ent: geo.ent, mun: '', par: '' }).map((r) => [r.cod_municipio, r.municipio])).entries()];
      for (const [cod, name] of muns) {
        const m = calcMetrics({ ent: geo.ent, mun: cod, par: '' });
        units.push({ id: cod, name, x: m[axisX], y: m[axisY], pob: m.pob, onClick: () => setGeo({ mun: cod, par: '' }), active: false });
      }
    } else {
      scopeLabel = `Parroquias de ${meta.munName}`;
      const pars = filterRowsByGeo(ter, { ent: geo.ent, mun: geo.mun, par: '' });
      for (const p of pars) {
        const m = calcMetrics({ ent: geo.ent, mun: geo.mun, par: p.cod_parroquia });
        units.push({ id: p.cod_parroquia, name: p.parroquia, x: m[axisX], y: m[axisY], pob: m.pob, onClick: () => setGeo({ par: p.cod_parroquia }), active: geo.par === p.cod_parroquia });
      }
    }

    const n = units.length || 1;
    const meanX = units.reduce((s, u) => s + u.x, 0) / n;
    const meanY = units.reduce((s, u) => s + u.y, 0) / n;
    let numR = 0;
    let denX = 0;
    let denY = 0;
    for (const u of units) {
      const dx = u.x - meanX;
      const dy = u.y - meanY;
      numR += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const rVal = denX > 0 && denY > 0 ? numR / Math.sqrt(denX * denY) : 0;
    const slope = denX > 0 ? numR / denX : 0;
    const intercept = meanY - slope * meanX;

    const gaps = GAP_SPECS.map((g) => ({
      label: g.label,
      diff: curM[g.key] - natM[g.key],
    })).sort((a, b) => b.diff - a.diff);

    const nationalSpans = !geo.ent
      ? GAP_SPECS.map((g) => {
          const sorted = [...stateMetrics].sort((a, b) => b.m[g.key] - a.m[g.key]);
          const hi = sorted[0];
          const lo = sorted[sorted.length - 1];
          const maxVal = hi ? hi.m[g.key] : 0;
          const minVal = lo ? lo.m[g.key] : 0;
          return {
            label: g.label,
            minVal,
            maxVal,
            span: maxVal - minVal,
            hiName: hi?.name || '',
            loName: lo?.name || '',
            natVal: natM[g.key],
          };
        }).sort((a, b) => b.span - a.span)
      : [];

    return { meta, scopeLabel, units, rVal, slope, intercept, meanX, meanY, natM, gaps, nationalSpans };
  }, [isLoading, error, qTer.data, qDem.data, qEdu.data, qViv.data, qSrv.data, qEst.data, qEq.data, geo, axisX, axisY, setGeo]);

  if (isLoading) return <PageLoading label="Cargando indicadores para análisis de correlaciones y brechas..." />;
  if (error || !computed) return <PageError message={(error as Error)?.message || 'Error al calcular análisis.'} />;

  const { meta, scopeLabel, units, rVal, slope, intercept, meanX, meanY, natM, gaps, nationalSpans } = computed;
  const cfgX = AXES[axisX];
  const cfgY = AXES[axisY];
  const pearsonInfo = describePearson(rVal);

  const W = 720;
  const H = 375;
  const pL = 50;
  const pR = 16;
  const pT = 16;
  const pB = 42;
  const xs = units.map((u) => u.x);
  const ys = units.map((u) => u.y);
  const maxPob = Math.max(...units.map((u) => u.pob), 1);
  const rawMinX = Math.min(...xs);
  const rawMaxX = Math.max(...xs);
  const rawMinY = Math.min(...ys);
  const rawMaxY = Math.max(...ys);
  const padX = Math.max((rawMaxX - rawMinX) * 0.09, 1);
  const padY = Math.max((rawMaxY - rawMinY) * 0.11, 1);
  const minX = Math.max(0, rawMinX - padX);
  const maxX = rawMaxX + padX;
  const minY = Math.max(0, rawMinY - padY);
  const maxY = rawMaxY + padY;

  const sx = (v: number) => pL + ((v - minX) / Math.max(maxX - minX, 0.01)) * (W - pL - pR);
  const sy = (v: number) => H - pB - ((v - minY) / Math.max(maxY - minY, 0.01)) * (H - pT - pB);
  const natX = Math.min(W - pR, Math.max(pL, sx(natM[axisX])));
  const natY = Math.min(H - pB, Math.max(pT, sy(natM[axisY])));

  const regY0 = Math.min(maxY, Math.max(minY, intercept + slope * minX));
  const regY1 = Math.min(maxY, Math.max(minY, intercept + slope * maxX));

  const visibleGaps = gaps.filter((g) => {
    if (gapFilter === 'pos') return g.diff > 0.05;
    if (gapFilter === 'neg') return g.diff < -0.05;
    return true;
  });
  const maxAbsGap = Math.max(...gaps.map((g) => Math.abs(g.diff)), 10);

  const connectedTrails: ConnectedScatterTrail[] = trailsActive
    ? units
        .map((u) => {
          const pts: Array<{ year: string; x: number; y: number }> = [];
          for (const y of chronoYears) {
            const rowsX = multiXByYearCode[y]?.get(u.id) || [];
            const rowsY = multiYByYearCode[y]?.get(u.id) || [];
            const xv = calcSingleAxisValue(axisX, rowsX);
            const yv = calcSingleAxisValue(axisY, rowsY);
            if (xv !== null && yv !== null) {
              pts.push({ year: y, x: xv, y: yv });
            }
          }
          return { cod: u.id, name: u.name, points: pts };
        })
        .filter((t) => t.points.length > 0)
    : [];

  const fullSeriesCount = connectedTrails.filter((t) => t.points.length === chronoYears.length).length;
  const maxMoveX = connectedTrails.reduce<{ name: string; diff: number } | null>((best, tr) => {
    if (tr.points.length < 2) return best;
    const diff = tr.points[tr.points.length - 1].x - tr.points[0].x;
    if (!best || Math.abs(diff) > Math.abs(best.diff)) return { name: tr.name, diff };
    return best;
  }, null);
  const maxMoveY = connectedTrails.reduce<{ name: string; diff: number } | null>((best, tr) => {
    if (tr.points.length < 2) return best;
    const diff = tr.points[tr.points.length - 1].y - tr.points[0].y;
    if (!best || Math.abs(diff) > Math.abs(best.diff)) return { name: tr.name, diff };
    return best;
  }, null);

  return (
    <div className="grid-asymmetric grid-stretch">
      <ChartPanel
        title={
          trailsActive
            ? `Trayectorias Intercensales (${scopeLabel})`
            : `Correlación entre Indicadores (${scopeLabel})`
        }
        description={
          trailsActive
            ? `Recorrido conjunto de ${cfgX.short} (X) y ${cfgY.short} (Y) a través de ${chronoYears.join(' → ')}.`
            : '14 variables censales · Cuadrantes, línea de tendencia y tamaño proporcional a la población.'
        }
        info={
          trailsActive
            ? {
                title: 'Scatterplot Conectado',
                badge: chronoYears.join(' → '),
                visual: {
                  kind: 'legend',
                  items: [
                    { label: 'Censo inicial (punto hueco)', color: 'var(--ink-secondary)' },
                    { label: 'Censo más reciente (punto sólido)', color: 'var(--accent-ink)' },
                  ],
                },
                summary: `Traza el desplazamiento histórico de cada territorio en el plano ${cfgX.short} vs ${cfgY.short}.`,
                steps: [
                  { icon: History, title: 'Velocidad y dirección', text: 'Líneas más largas hacia arriba y la derecha indican avances simultáneos en ambas variables.' },
                  { icon: MousePointerClick, title: 'Resaltar territorio', text: 'Pasa el cursor sobre una trayectoria para aislarla o haz clic para hacer zoom.' },
                ],
              }
            : {
                title: 'Dispersión y Cuadrantes',
                badge: `${cfgX.short} vs ${cfgY.short}`,
                visual: {
                  kind: 'legend',
                  items: [
                    { label: 'Territorio (radio = pob.)', color: 'var(--accent-ink)' },
                    { label: 'Línea de tendencia', color: 'var(--female-color)', dashed: true },
                    { label: 'Media nacional', color: 'var(--ink-tertiary)', dashed: true },
                  ],
                },
                summary: `Cruza ${cfgX.label.toLowerCase()} (X) frente a ${cfgY.label.toLowerCase()} (Y) en ${units.length} unidades.`,
                steps: [
                  { icon: ScatterChart, title: '4 Cuadrantes', text: 'Superior derecho = Alto desempeño; inferior izquierdo = Rezago estructural.' },
                  { icon: CircleDot, title: 'Tamaño de burbuja', text: 'El radio es proporcional a la población residente.' },
                  { icon: MousePointerClick, title: 'Entrar al territorio', text: 'Haz clic en cualquier burbuja para filtrar todo el dashboard.' },
                ],
              }
        }
        allowSvgExport
        headerRight={
          <div className="scatter-controls">
            <select aria-label="Variable eje X" value={axisX} onChange={(e) => setAxisX(e.target.value as AxisKey)}>
              {Object.entries(AXES).map(([k, c]) => (
                <option key={k} value={k}>X: {c.short}</option>
              ))}
            </select>
            <select aria-label="Variable eje Y" value={axisY} onChange={(e) => setAxisY(e.target.value as AxisKey)}>
              {Object.entries(AXES).map(([k, c]) => (
                <option key={k} value={k}>Y: {c.short}</option>
              ))}
            </select>
          </div>
        }
        extraTools={
          <EduPopover title={`Lectura de Correlación · ${cfgX.short} vs ${cfgY.short}`}>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <TrendingUp size={14} strokeWidth={2.2} />
                <strong>Interpretación del coeficiente r</strong>
              </div>
              <p>
                Al analizar las <mark>{units.length} unidades</mark> de {scopeLabel}, se obtiene un coeficiente de
                Pearson de <mark>r = {rVal.toFixed(2)}</mark> (<strong>{pearsonInfo.strength}</strong>).{' '}
                {pearsonInfo.text}
              </p>
            </div>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Calculator size={14} strokeWidth={2.2} />
                <strong>Lectura de los 4 cuadrantes</strong>
              </div>
              <ul className="edu-pop-list">
                <li><strong>Alto desempeño (arriba derecha):</strong> supera el promedio nacional en ambos indicadores.</li>
                <li><strong>Rezago estructural (abajo izquierda):</strong> queda por debajo del país en ambas variables.</li>
                <li><strong>Asimetrías (esquinas opuestas):</strong> territorios atípicos donde una variable avanza sin la otra.</li>
              </ul>
            </div>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <GraduationCap size={14} strokeWidth={2.2} />
                <strong>Nota estadística</strong>
              </div>
              <p>
                La correlación lineal mide <strong>asociación territorial</strong>, no causalidad directa. La línea
                punteada coral representa el ajuste por mínimos cuadrados ordinarios (MCO).
              </p>
            </div>
          </EduPopover>
        }
      >
        <div className="scatter-presets">
          {PRESETS.map((p) => {
            const isActive = axisX === p.x && axisY === p.y;
            return (
              <button
                key={p.label}
                type="button"
                className={`preset-pill${isActive ? ' active' : ''}`}
                onClick={() => {
                  setAxisX(p.x);
                  setAxisY(p.y);
                }}
              >
                {p.label}
              </button>
            );
          })}
          {canCompareCensuses && (
            <button
              type="button"
              className={`preset-pill preset-pill-trails${showTrails ? ' active' : ''}`}
              onClick={() => setShowTrails((v) => !v)}
              title="Ver recorrido histórico de cada territorio entre censos"
            >
              <History size={12} />
              <span>Trayectorias ({chronoYears.join('→')})</span>
            </button>
          )}
        </div>

        {trailsActive ? (
          <div className="stack">
            {(qMultiX.isAnyLoading || qMultiY.isAnyLoading) && (
              <span className="sync-pill u-mb-4">Sincronizando censos históricos ({chronoYears.join(' → ')})…</span>
            )}
            <ConnectedScatterChart
              trails={connectedTrails}
              xLabel={cfgX.label}
              yLabel={cfgY.label}
              xUnit={cfgX.unit}
              yUnit={cfgY.unit}
              onSelect={handleTrailSelect}
            />
          </div>
        ) : (
          <svg className="scatter-svg" viewBox={`0 0 ${W} ${H}`}>
          <line x1={pL} y1={H - pB} x2={W - pR} y2={H - pB} stroke="var(--hairline-strong)" strokeWidth="1" />
          <line x1={pL} y1={pT} x2={pL} y2={H - pB} stroke="var(--hairline-strong)" strokeWidth="1" />

          {/* Líneas de media nacional dividiendo 4 cuadrantes */}
          <line x1={natX} y1={pT} x2={natX} y2={H - pB} stroke="var(--ink-tertiary)" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1={pL} y1={natY} x2={W - pR} y2={natY} stroke="var(--ink-tertiary)" strokeWidth="1.2" strokeDasharray="4 3" />

          {/* Línea de regresión lineal */}
          {units.length >= 3 && (
            <line
              x1={sx(minX)}
              y1={sy(regY0)}
              x2={sx(maxX)}
              y2={sy(regY1)}
              stroke="var(--female-color)"
              strokeWidth="1.8"
              strokeDasharray="6 4"
              strokeOpacity="0.82"
            >
              <title>{`Tendencia lineal · r = ${rVal.toFixed(2)}`}</title>
            </line>
          )}

          {units.map((u) => {
            const rad = 5 + Math.sqrt(u.pob / maxPob) * 14;
            return (
              <circle
                key={u.id}
                className="scatter-dot"
                cx={sx(u.x)}
                cy={sy(u.y)}
                r={rad}
                fill={u.active ? 'var(--female-color)' : 'var(--accent-ink)'}
                fillOpacity={u.active ? 0.9 : 0.65}
                stroke="var(--paper-sheet)"
                strokeWidth="1.4"
                onClick={u.onClick}
              >
                <title>{`${u.name} · ${cfgX.short}: ${u.x.toFixed(1)}${cfgX.unit} · ${cfgY.short}: ${u.y.toFixed(1)}${cfgY.unit} · Pob: ${fmtInt(u.pob)}`}</title>
              </circle>
            );
          })}

          {/* Etiquetas de cuadrantes encima de las burbujas con halo para legibilidad garantizada */}
          <text x={W - pR - 6} y={pT + 12} textAnchor="end" className="quad-lbl">ALTO DESEMPEÑO</text>
          <text x={pL + 6} y={pT + 12} textAnchor="start" className="quad-lbl">ASIMETRÍA Y</text>
          <text x={W - pR - 6} y={H - pB - 6} textAnchor="end" className="quad-lbl">ASIMETRÍA X</text>
          <text x={pL + 6} y={H - pB - 6} textAnchor="start" className="quad-lbl">REZAGO ESTRUCTURAL</text>

          <text x={(pL + W - pR) / 2} y={H - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink-secondary)">{cfgX.label} →</text>
          <text x="14" y={(pT + H - pB) / 2} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink-secondary)" transform={`rotate(-90 14 ${(pT + H - pB) / 2})`}>{cfgY.label} →</text>
          <text x={pL + 4} y={H - pB + 13} fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">{minX.toFixed(0)}{cfgX.unit}</text>
          <text x={W - pR} y={H - pB + 13} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">{maxX.toFixed(0)}{cfgX.unit}</text>
          <text x={pL - 6} y={pT + 9} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">{maxY.toFixed(0)}</text>
          <text x={pL - 6} y={H - pB} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">{minY.toFixed(0)}</text>
        </svg>
        )}

        {trailsActive ? (
          <div className="stat-ledger no-bottom cols-4 u-mt-6">
            <div className="ledger-item">
              <span className="ledger-lbl">Período</span>
              <span className="ledger-val ledger-val-sm">{chronoYears.join(' → ')}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Serie completa</span>
              <span className="ledger-val">{`${fullSeriesCount} / ${units.length}`}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">{`Mayor cambio ${cfgX.short}`}</span>
              <span className="ledger-val ledger-val-sm">
                {maxMoveX ? `${maxMoveX.diff >= 0 ? '+' : ''}${maxMoveX.diff.toFixed(1)}${cfgX.unit}` : 'N/D'}
              </span>
              {maxMoveX && <span className="ledger-sub">{maxMoveX.name}</span>}
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">{`Mayor cambio ${cfgY.short}`}</span>
              <span className="ledger-val ledger-val-sm">
                {maxMoveY ? `${maxMoveY.diff >= 0 ? '+' : ''}${maxMoveY.diff.toFixed(1)}${cfgY.unit}` : 'N/D'}
              </span>
              {maxMoveY && <span className="ledger-sub">{maxMoveY.name}</span>}
            </div>
          </div>
        ) : (
          <div className="stat-ledger no-bottom cols-4 u-mt-6">
            <div className="ledger-item">
              <span className="ledger-lbl">Correlación (r)</span>
              <span className="ledger-val">{rVal.toFixed(2)}</span>
              <span className="ledger-sub">{pearsonInfo.strength}</span>
            </div>
            <div className="ledger-item"><span className="ledger-lbl">Unidades</span><span className="ledger-val">{units.length}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Media X</span><span className="ledger-val">{meanX.toFixed(1)}{cfgX.unit}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Media Y</span><span className="ledger-val">{meanY.toFixed(1)}{cfgY.unit}</span></div>
          </div>
        )}
      </ChartPanel>

      <ChartPanel
        title={geo.ent ? 'Brechas vs Promedio Nacional' : 'Desigualdad entre Estados (Líder vs Rezagado)'}
        description={
          geo.ent
            ? `Diferencia de ${meta.name} en puntos porcentuales (pp).`
            : 'Rango entre la entidad con menor y mayor cobertura en cada indicador (pp).'
        }
        info={{
          title: geo.ent ? 'Barras Divergentes' : 'Amplitud Territorial Nacional',
          badge: geo.ent ? meta.name : '25 Entidades',
          visual: {
            kind: 'legend',
            items: geo.ent
              ? [
                  { label: '(+) Sobre nacional', color: 'var(--status-ok)' },
                  { label: '(−) Bajo nacional', color: 'var(--female-color)' },
                ]
              : [
                  { label: 'Estado rezagado', color: 'var(--female-color)' },
                  { label: 'Estado líder', color: 'var(--status-ok)' },
                ],
          },
          summary: geo.ent
            ? 'Mide la brecha en puntos porcentuales (pp) frente al promedio nacional (eje central 0).'
            : 'Muestra la distancia en puntos porcentuales entre el estado con menor y mayor indicador.',
          steps: geo.ent
            ? [
                { icon: ArrowRight, title: 'Hacia la derecha (+)', text: 'Indicadores donde el territorio supera la media nacional.' },
                { icon: ArrowLeft, title: 'Hacia la izquierda (−)', text: 'Áreas con rezago relativo prioritarias para atención.' },
              ]
            : [
                { icon: ArrowRight, title: 'Longitud de la barra', text: 'Cuanto más larga la barra, mayor es la brecha entre estados en ese indicador.' },
                { icon: MousePointerClick, title: 'Detalle de extremos', text: 'Pasa el cursor sobre cada barra para ver el estado líder y el más rezagado.' },
              ],
        }}
        headerRight={
          geo.ent ? (
            <div className="segmented">
              <button type="button" className={gapFilter === 'all' ? 'active' : ''} onClick={() => setGapFilter('all')}>Todos</button>
              <button type="button" className={gapFilter === 'pos' ? 'active' : ''} onClick={() => setGapFilter('pos')}>Líderes (+)</button>
              <button type="button" className={gapFilter === 'neg' ? 'active' : ''} onClick={() => setGapFilter('neg')}>Rezagos (−)</button>
            </div>
          ) : undefined
        }
        extraTools={
          <EduPopover title={geo.ent ? `Lectura de Brechas · ${meta.name}` : 'Lectura de Desigualdad Territorial · Venezuela'}>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <TrendingUp size={14} strokeWidth={2.2} />
                <strong>{geo.ent ? 'Diagnóstico de asimetrías territoriales' : '¿Dónde es más desigual el país?'}</strong>
              </div>
              {geo.ent ? (
                <p>
                  Frente al promedio de toda Venezuela (eje central <code>0 pp</code>), {meta.name} presenta su mayor
                  ventaja en <strong>{gaps[0].label}</strong> (
                  <mark>{`${gaps[0].diff >= 0 ? '+' : ''}${gaps[0].diff.toFixed(1)} pp`}</mark>) y su mayor rezago en{' '}
                  <strong>{gaps[gaps.length - 1].label}</strong> (
                  <mark>{`${gaps[gaps.length - 1].diff >= 0 ? '+' : ''}${gaps[gaps.length - 1].diff.toFixed(1)} pp`}</mark>
                  ).
                </p>
              ) : (
                <p>
                  A nivel nacional, la mayor disparidad entre entidades se registra en{' '}
                  <strong>{nationalSpans[0]?.label}</strong> con una amplitud de{' '}
                  <mark>{nationalSpans[0]?.span.toFixed(1)} pp</mark> (entre <strong>{nationalSpans[0]?.loName}</strong>{' '}
                  con <mark>{nationalSpans[0]?.minVal.toFixed(1)}%</mark> y <strong>{nationalSpans[0]?.hiName}</strong>{' '}
                  con <mark>{nationalSpans[0]?.maxVal.toFixed(1)}%</mark>). Al seleccionar un estado, esta vista cambia
                  automáticamente a sus brechas frente al país.
                </p>
              )}
            </div>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Calculator size={14} strokeWidth={2.2} />
                <strong>Fórmula de cálculo</strong>
              </div>
              <div className="edu-pop-formula">
                {geo.ent
                  ? 'Brecha (pp) = % Territorio − % Promedio Nacional'
                  : 'Amplitud (pp) = % Estado Líder − % Estado Rezagado'}
              </div>
            </div>
          </EduPopover>
        }
      >
        <div className="diverge-scale">
          <span>INDICADOR</span>
          <div className="diverge-scale-ticks">
            {geo.ent ? (
              <>
                <span>−{maxAbsGap.toFixed(0)} pp</span>
                <span>0 pp (Nac.)</span>
                <span>+{maxAbsGap.toFixed(0)} pp</span>
              </>
            ) : (
              <>
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </>
            )}
          </div>
          <span style={{ textAlign: 'right' }}>{geo.ent ? 'BRECHA' : 'AMPLITUD'}</span>
        </div>

        {geo.ent ? (
          visibleGaps.length > 0 ? (
            <div className="diverge-list">
              {visibleGaps.map((g) => {
                const pctW = (Math.abs(g.diff) / maxAbsGap) * 48;
                const isPos = g.diff >= 0;
                const left = isPos ? 50 : 50 - pctW;
                const color = Math.abs(g.diff) < 0.05 ? 'var(--ink-muted)' : isPos ? 'var(--status-ok)' : 'var(--female-color)';
                return (
                  <div key={g.label} className="diverge-row" title={`${g.label}: ${g.diff >= 0 ? '+' : ''}${g.diff.toFixed(1)} pp frente al promedio nacional`}>
                    <span className="diverge-lbl">{g.label}</span>
                    <div className="diverge-track">
                      <div className="diverge-zero" />
                      <div className="diverge-bar" style={{ left: `${left}%`, width: `${Math.max(pctW, 0.8)}%`, background: color }} />
                    </div>
                    <span className="diverge-val" style={{ color }}>{`${g.diff >= 0 ? '+' : ''}${g.diff.toFixed(1)} pp`}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="diverge-empty">
              No hay indicadores en este filtro para {meta.name}. Cambia a <strong>Todos</strong> para ver las 10 brechas.
            </div>
          )
        ) : (
          <div className="diverge-list">
            {nationalSpans.map((sp) => (
              <div
                key={sp.label}
                className="diverge-row"
                title={`${sp.label} · Mín: ${sp.loName} (${sp.minVal.toFixed(1)}%) · Nac: ${sp.natVal.toFixed(1)}% · Máx: ${sp.hiName} (${sp.maxVal.toFixed(1)}%)`}
              >
                <span className="diverge-lbl">{sp.label}</span>
                <div className="diverge-track">
                  <div
                    className="diverge-bar"
                    style={{
                      left: `${Math.max(0, Math.min(100, sp.minVal))}%`,
                      width: `${Math.max(1.5, Math.min(100 - sp.minVal, sp.span))}%`,
                      background: 'var(--accent-ink)',
                      opacity: 0.45,
                    }}
                  />
                  <div className="diverge-dot" style={{ left: `${Math.max(0, Math.min(100, sp.minVal))}%`, background: 'var(--female-color)' }} />
                  <div className="diverge-dot" style={{ left: `${Math.max(0, Math.min(100, sp.maxVal))}%`, background: 'var(--status-ok)' }} />
                </div>
                <span className="diverge-val" style={{ color: 'var(--accent-ink)' }}>{sp.span.toFixed(1)} pp</span>
              </div>
            ))}
          </div>
        )}

        <div className="stat-ledger no-bottom cols-2 u-mt-6">
          {geo.ent ? (
            <>
              <div className="ledger-item">
                <span className="ledger-lbl">Mayor Ventaja</span>
                <span className="ledger-val ledger-val-sm u-text-ok">
                  {gaps[0].label} ({gaps[0].diff >= 0 ? '+' : ''}{gaps[0].diff.toFixed(1)} pp)
                </span>
              </div>
              <div className="ledger-item">
                <span className="ledger-lbl">Mayor Brecha</span>
                <span className={`ledger-val ledger-val-sm${gaps[gaps.length - 1].diff < 0 ? ' u-text-female' : ''}`}>
                  {gaps[gaps.length - 1].label} ({gaps[gaps.length - 1].diff >= 0 ? '+' : ''}{gaps[gaps.length - 1].diff.toFixed(1)} pp)
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="ledger-item">
                <span className="ledger-lbl">Mayor Desigualdad</span>
                <span className="ledger-val ledger-val-sm u-text-female">
                  {nationalSpans[0]?.label} ({nationalSpans[0]?.span.toFixed(1)} pp)
                </span>
                <span className="ledger-sub">{nationalSpans[0]?.loName} vs {nationalSpans[0]?.hiName}</span>
              </div>
              <div className="ledger-item">
                <span className="ledger-lbl">Menor Desigualdad</span>
                <span className="ledger-val ledger-val-sm u-text-ok">
                  {nationalSpans[nationalSpans.length - 1]?.label} ({nationalSpans[nationalSpans.length - 1]?.span.toFixed(1)} pp)
                </span>
                <span className="ledger-sub">Cobertura más homogénea</span>
              </div>
            </>
          )}
        </div>
      </ChartPanel>
    </div>
  );
}
