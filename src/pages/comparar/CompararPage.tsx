import './comparar.css';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Calculator, FileText, GitCompare, History, Scale, SlidersHorizontal, Table2, TrendingUp } from 'lucide-react';
import { DumbbellChart, type DumbbellRow } from '../../components/charts/AdvancedCharts';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import { RadarChart } from '../../components/charts/SvgCharts';
import { APP_CONFIG, type CensusYear } from '../../config/env';
import { CensusYearToggle } from '../../components/layout/CensusYearToggle';
import { PdfPreviewModal, type PdfPreviewPayload } from '../../pdf/shared/PdfPreviewModal';
import { IntercensalPanel } from './IntercensalPanel';
import { sortEditionsChrono } from '../../services/data/intercensal';
import { useCensusCatalog, useCensusTable } from '../../hooks/useCensusQueries';
import { useShowHistoricalCensuses } from '../../hooks/useGeoParams';
import {
  computeDemografia,
  computeServiciosRates,
  filterRowsByGeo,
  fmtDec,
  fmtInt,
  fmtPct,
  getTerritoryMeta,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { AGE_LABELS, type GeoFilter } from '../../services/data/types';

type CmpCategory = 'resumen' | 'demografia' | 'educacion' | 'vivienda' | 'hogares';
type CmpVisual = 'dumbbell' | 'piramide' | 'radar';

interface CmpRow {
  lbl: string;
  a: string;
  b: string;
  diff: number;
  fmtD: (d: number) => string;
}

const fmtIntDiff = (d: number) => `${d >= 0 ? '+' : ''}${fmtInt(d)}`;
const fmtPpDiff = (d: number) => `${d >= 0 ? '+' : ''}${d.toFixed(1)} pp`;
const fmtDec1Diff = (d: number) => `${d >= 0 ? '+' : ''}${d.toFixed(1)}`;
const fmtDec2Diff = (d: number) => `${d >= 0 ? '+' : ''}${d.toFixed(2)}`;

export default function CompararPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showHistorical] = useShowHistoricalCensuses();
  const editions = useCensusCatalog();
  const chronoYears = useMemo(() => sortEditionsChrono(editions).map((e) => e.year), [editions]);
  const defaultYA = chronoYears[Math.max(0, chronoYears.length - 2)] || '2011';
  const defaultYB = chronoYears[chronoYears.length - 1] || '2024';

  const canCompareCensuses = showHistorical && chronoYears.length >= 2;
  const cmpMode: 'territorios' | 'censos' =
    canCompareCensuses && searchParams.get('cmpMode') === 'censos' ? 'censos' : 'territorios';
  const yearA: CensusYear = searchParams.get('yA') || defaultYA;
  const yearB: CensusYear = searchParams.get('yB') || defaultYB;

  const setCmpMode = (next: 'territorios' | 'censos') => {
    const p = new URLSearchParams(searchParams);
    if (next === 'territorios') {
      p.delete('cmpMode');
      p.delete('yA');
      p.delete('yB');
    } else {
      p.set('cmpMode', 'censos');
      if (!p.get('yA')) p.set('yA', defaultYA);
      if (!p.get('yB')) p.set('yB', defaultYB);
    }
    setSearchParams(p, { replace: true });
  };

  const setIntercensalYears = (nextA: CensusYear, nextB: CensusYear) => {
    const p = new URLSearchParams(searchParams);
    p.set('cmpMode', 'censos');
    p.set('yA', nextA);
    p.set('yB', nextB);
    setSearchParams(p, { replace: true });
  };

  const [cmpA, setCmpA] = useState<GeoFilter>({ ent: '01', mun: '', par: '' });
  const [cmpB, setCmpB] = useState<GeoFilter>({ ent: '23', mun: '', par: '' });
  const [category, setCategory] = useState<CmpCategory>('resumen');
  const [visual, setVisual] = useState<CmpVisual>('dumbbell');
  const [pdfPayload, setPdfPayload] = useState<PdfPreviewPayload | null>(null);

  const loadTerritorios = cmpMode === 'territorios';
  const qTer = useCensusTable('territorio', loadTerritorios);
  const qDem = useCensusTable('demografia', loadTerritorios);
  const qEdu = useCensusTable('educacion', loadTerritorios);
  const qViv = useCensusTable('viviendaFisica', loadTerritorios);
  const qSrv = useCensusTable('viviendaServicios', loadTerritorios);
  const qEst = useCensusTable('hogaresEstructura', loadTerritorios);
  const qEq = useCensusTable('hogaresEquipamiento', loadTerritorios);

  const isLoading =
    qTer.isLoading || qDem.isLoading || qEdu.isLoading || qViv.isLoading || qSrv.isLoading || qEst.isLoading || qEq.isLoading;
  const error = qTer.error || qDem.error || qEdu.error || qViv.error || qSrv.error || qEst.error || qEq.error;

  const terRows = qTer.data || [];

  const entidades = useMemo(
    () => [...new Map(terRows.map((r) => [r.cod_entidad, r.entidad])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [terRows]
  );

  const summarize = (f: GeoFilter) => {
    const sTer = sumColumns(filterRowsByGeo(terRows, f));
    const sDem = computeDemografia(sumColumns(filterRowsByGeo(qDem.data || [], f)));
    const sEdu = sumColumns(filterRowsByGeo(qEdu.data || [], f));
    const sViv = sumColumns(filterRowsByGeo(qViv.data || [], f));
    const sSrv = computeServiciosRates(sumColumns(filterRowsByGeo(qSrv.data || [], f)));
    const sEst = sumColumns(filterRowsByGeo(qEst.data || [], f));
    const sEq = sumColumns(filterRowsByGeo(qEq.data || [], f));

    const pob = num(sTer, 'total_personas');
    const viv = num(sTer, 'total_viviendas');
    const hog = num(sTer, 'total_hogares');
    const totViv = num(sViv, 'total_viviendas') || 1;
    const totHog = num(sEst, 'total_hogares') || 1;
    const totEq = num(sEq, 'total_hogares') || 1;

    return {
      label: getTerritoryMeta(terRows, f).name,
      pob,
      viv,
      hog,
      persHogar: safeDiv(pob, hog),
      dem: sDem,
      alfa10: safeDiv(num(sEdu, 'alfa10_si'), num(sEdu, 'alfa10_si') + num(sEdu, 'alfa10_no')),
      alfa10Si: num(sEdu, 'alfa10_si'),
      alfa15: safeDiv(num(sEdu, 'alfa15_si'), num(sEdu, 'alfa15_si') + num(sEdu, 'alfa15_no')),
      alfa15No: num(sEdu, 'alfa15_no'),
      univ: safeDiv(num(sEdu, 'univ_si'), num(sEdu, 'univ_si') + num(sEdu, 'univ_no')),
      univSi: num(sEdu, 'univ_si'),
      vivOcupPct: safeDiv(num(sViv, 'viv_ocupadas'), totViv),
      vivDesocPct: safeDiv(num(sViv, 'viv_desocupadas'), totViv),
      vivConstPct: safeDiv(num(sViv, 'viv_en_construccion'), totViv),
      casaPct: safeDiv(num(sViv, 'viv_fam_ocup_casa') + num(sViv, 'viv_fam_no_ocup_casa'), totViv),
      aptoPct: safeDiv(num(sViv, 'viv_fam_ocup_apartamento') + num(sViv, 'viv_fam_no_ocup_apartamento'), totViv),
      srv: sSrv,
      hogNucPct: safeDiv(num(sEst, 'tipo_hogar__nuc'), totHog),
      banoExclPct: safeDiv(num(sEst, 'bano_ducha_exclusivo__1'), num(sEst, 'bano_ducha_exclusivo__1') + num(sEst, 'bano_ducha_exclusivo__2')),
      cocExclPct: safeDiv(num(sEst, 'cocina_exclusiva__1'), num(sEst, 'cocina_exclusiva__1') + num(sEst, 'cocina_exclusiva__2')),
      internet: safeDiv(num(sEq, 'tec_internet__1'), totEq),
      movil: safeDiv(num(sEq, 'tec_movil__1'), totEq),
      computadora: safeDiv(num(sEq, 'tec_computadora__1'), totEq),
      nevera: safeDiv(num(sEq, 'art_nevera__1'), totEq),
      lavadora: safeDiv(num(sEq, 'art_lavadora__1'), totEq),
      aire: safeDiv(num(sEq, 'art_aire__1'), totEq),
      carro: safeDiv(num(sEq, 'veh_carro__1'), totEq),
      moto: safeDiv(num(sEq, 'veh_moto__1'), totEq),
    };
  };

  if (cmpMode === 'censos') {
    return (
      <IntercensalPanel
        yearA={yearA}
        yearB={yearB}
        onChangeYears={setIntercensalYears}
        modeToggle={
          <div className="segmented" role="tablist" aria-label="Modo de comparación">
            <button type="button" onClick={() => setCmpMode('territorios')}>
              <GitCompare size={13} /> Territorio vs Territorio
            </button>
            <button type="button" className="active" onClick={() => setCmpMode('censos')}>
              <History size={13} /> Censo vs Censo
            </button>
          </div>
        }
      />
    );
  }

  if (isLoading) return <PageLoading label="Cargando las 7 tablas censales para el comparador territorial..." />;
  if (error) return <PageError message={(error as Error).message} />;

  const A = summarize(cmpA);
  const B = summarize(cmpB);

  const dumbbellRows: DumbbellRow[] = [
    { label: 'Alfabetismo 15+', aVal: A.alfa15 * 100, bVal: B.alfa15 * 100 },
    { label: 'Título Univ.', aVal: A.univ * 100, bVal: B.univ * 100 },
    { label: 'Viv. Ocupadas', aVal: A.vivOcupPct * 100, bVal: B.vivOcupPct * 100 },
    { label: 'Electricidad', aVal: A.srv.pctElec * 100, bVal: B.srv.pctElec * 100 },
    { label: 'Agua', aVal: A.srv.pctAgua * 100, bVal: B.srv.pctAgua * 100 },
    { label: 'Excretas', aVal: A.srv.pctExcretas * 100, bVal: B.srv.pctExcretas * 100 },
    { label: 'Basura', aVal: A.srv.pctBasura * 100, bVal: B.srv.pctBasura * 100 },
    { label: 'Gas Directo', aVal: A.srv.pctGas * 100, bVal: B.srv.pctGas * 100 },
    { label: 'Internet', aVal: A.internet * 100, bVal: B.internet * 100 },
    { label: 'Teléfono Móvil', aVal: A.movil * 100, bVal: B.movil * 100 },
  ];

  const winsA = dumbbellRows.filter((r) => r.aVal - r.bVal > 0.1).length;
  const winsB = dumbbellRows.filter((r) => r.bVal - r.aVal > 0.1).length;
  const topGapRow = [...dumbbellRows].sort((x, y) => Math.abs(y.aVal - y.bVal) - Math.abs(x.aVal - x.bVal))[0];
  const topGapDiff = topGapRow ? topGapRow.aVal - topGapRow.bVal : 0;
  const topGapText = `${topGapDiff >= 0 ? '+' : ''}${topGapDiff.toFixed(1)} pp`;
  const verdictSummary = `${A.label} lidera en ${winsA} de los 10 indicadores porcentuales clave y ${B.label} en ${winsB}. La mayor diferencia se observa en ${topGapRow?.label || '—'} (${topGapText} a favor de ${topGapDiff >= 0 ? A.label : B.label}).`;

  const renderPicker = (side: 'A' | 'B', val: GeoFilter, onChange: (next: GeoFilter) => void, title: string) => {
    const muns = val.ent
      ? [...new Map(terRows.filter((r) => r.cod_entidad === val.ent).map((r) => [r.cod_municipio, r.municipio])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
      : [];
    const pars = val.mun
      ? terRows.filter((r) => r.cod_municipio === val.mun).sort((a, b) => a.parroquia.localeCompare(b.parroquia))
      : [];
    return (
      <div className={`cmp-strip${side === 'B' ? ' cmp-b' : ''}`}>
        <div className="cmp-strip-head">
          <span className="cmp-dot" aria-hidden="true" />
          <span className="cmp-strip-title">Territorio {side}</span>
          <span className="cmp-strip-active">{title}</span>
        </div>
        <div className="cmp-selects">
          <select id={`cmp-${side}-ent`} name={`cmp_${side}_ent`} aria-label={`Entidad Territorio ${side}`} value={val.ent} onChange={(e) => onChange({ ent: e.target.value, mun: '', par: '' })}>
            <option value="">Toda Venezuela</option>
            {entidades.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
          <select id={`cmp-${side}-mun`} name={`cmp_${side}_mun`} aria-label={`Municipio Territorio ${side}`} value={val.mun} disabled={!val.ent} onChange={(e) => onChange({ ...val, mun: e.target.value, par: '' })}>
            <option value="">Todos municipios</option>
            {muns.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
          <select id={`cmp-${side}-par`} name={`cmp_${side}_par`} aria-label={`Parroquia Territorio ${side}`} value={val.par} disabled={!val.mun} onChange={(e) => onChange({ ...val, par: e.target.value })}>
            <option value="">Todas parroquias</option>
            {pars.map((p) => <option key={p.cod_parroquia} value={p.cod_parroquia}>{p.parroquia}</option>)}
          </select>
        </div>
      </div>
    );
  };

  const pctHA = A.dem.edadH.map((v) => (v / (A.dem.total || 1)) * 100);
  const pctMA = A.dem.edadM.map((v) => (v / (A.dem.total || 1)) * 100);
  const pctHB = B.dem.edadH.map((v) => (v / (B.dem.total || 1)) * 100);
  const pctMB = B.dem.edadM.map((v) => (v / (B.dem.total || 1)) * 100);
  const maxP = Math.max(...pctHA, ...pctMA, ...pctHB, ...pctMB, 1);

  const svgW = 640;
  const rowH = 19;
  const topPad = 22;
  const leftC = 286;
  const rightC = 354;
  const maxW = 245;
  const svgH = topPad + 18 * rowH + 14;
  const ptsHB: string[] = [];
  const ptsMB: string[] = [];
  for (let i = 17; i >= 0; i--) {
    const y = topPad + (17 - i) * rowH + (rowH - 4) / 2;
    ptsHB.push(`${leftC - (pctHB[i] / maxP) * maxW},${y}`);
    ptsMB.push(`${rightC + (pctMB[i] / maxP) * maxW},${y}`);
  }

  const rowsByCategory: Record<CmpCategory, CmpRow[]> = {
    resumen: [
      { lbl: 'Población Total', a: fmtInt(A.pob), b: fmtInt(B.pob), diff: A.pob - B.pob, fmtD: fmtIntDiff },
      { lbl: 'Viviendas Totales', a: fmtInt(A.viv), b: fmtInt(B.viv), diff: A.viv - B.viv, fmtD: fmtIntDiff },
      { lbl: 'Hogares Censados', a: fmtInt(A.hog), b: fmtInt(B.hog), diff: A.hog - B.hog, fmtD: fmtIntDiff },
      { lbl: 'Personas / Hogar', a: fmtDec(A.persHogar), b: fmtDec(B.persHogar), diff: A.persHogar - B.persHogar, fmtD: fmtDec2Diff },
      { lbl: 'Edad Mediana (años)', a: fmtDec(A.dem.edadMediana, 1), b: fmtDec(B.dem.edadMediana, 1), diff: A.dem.edadMediana - B.dem.edadMediana, fmtD: fmtDec1Diff },
      { lbl: 'Alfabetismo 15+', a: fmtPct(A.alfa15), b: fmtPct(B.alfa15), diff: (A.alfa15 - B.alfa15) * 100, fmtD: fmtPpDiff },
      { lbl: 'Título Universitario', a: fmtPct(A.univ), b: fmtPct(B.univ), diff: (A.univ - B.univ) * 100, fmtD: fmtPpDiff },
      { lbl: 'Cobertura de Agua', a: fmtPct(A.srv.pctAgua), b: fmtPct(B.srv.pctAgua), diff: (A.srv.pctAgua - B.srv.pctAgua) * 100, fmtD: fmtPpDiff },
      { lbl: 'Electricidad', a: fmtPct(A.srv.pctElec), b: fmtPct(B.srv.pctElec), diff: (A.srv.pctElec - B.srv.pctElec) * 100, fmtD: fmtPpDiff },
      { lbl: 'Gas Directo', a: fmtPct(A.srv.pctGas), b: fmtPct(B.srv.pctGas), diff: (A.srv.pctGas - B.srv.pctGas) * 100, fmtD: fmtPpDiff },
      { lbl: 'Hogares con Internet', a: fmtPct(A.internet), b: fmtPct(B.internet), diff: (A.internet - B.internet) * 100, fmtD: fmtPpDiff },
    ],
    demografia: [
      { lbl: 'Población Total', a: fmtInt(A.pob), b: fmtInt(B.pob), diff: A.pob - B.pob, fmtD: fmtIntDiff },
      { lbl: 'Hombres (%)', a: fmtPct(safeDiv(A.dem.hombres, A.dem.total)), b: fmtPct(safeDiv(B.dem.hombres, B.dem.total)), diff: (safeDiv(A.dem.hombres, A.dem.total) - safeDiv(B.dem.hombres, B.dem.total)) * 100, fmtD: fmtPpDiff },
      { lbl: 'Mujeres (%)', a: fmtPct(safeDiv(A.dem.mujeres, A.dem.total)), b: fmtPct(safeDiv(B.dem.mujeres, B.dem.total)), diff: (safeDiv(A.dem.mujeres, A.dem.total) - safeDiv(B.dem.mujeres, B.dem.total)) * 100, fmtD: fmtPpDiff },
      { lbl: 'Masculinidad (H/100M)', a: fmtDec(A.dem.indiceMasculinidad, 1), b: fmtDec(B.dem.indiceMasculinidad, 1), diff: A.dem.indiceMasculinidad - B.dem.indiceMasculinidad, fmtD: fmtDec1Diff },
      { lbl: 'Edad Mediana (años)', a: fmtDec(A.dem.edadMediana, 1), b: fmtDec(B.dem.edadMediana, 1), diff: A.dem.edadMediana - B.dem.edadMediana, fmtD: fmtDec1Diff },
      { lbl: 'Infancia 0–14 (%)', a: fmtPct(A.dem.pctJovenes), b: fmtPct(B.dem.pctJovenes), diff: (A.dem.pctJovenes - B.dem.pctJovenes) * 100, fmtD: fmtPpDiff },
      { lbl: 'Edad Activa 15–64 (%)', a: fmtPct(A.dem.pctAdultos), b: fmtPct(B.dem.pctAdultos), diff: (A.dem.pctAdultos - B.dem.pctAdultos) * 100, fmtD: fmtPpDiff },
      { lbl: 'Adulto Mayor 65+ (%)', a: fmtPct(A.dem.pctMayores), b: fmtPct(B.dem.pctMayores), diff: (A.dem.pctMayores - B.dem.pctMayores) * 100, fmtD: fmtPpDiff },
      { lbl: 'Razón Dependencia', a: fmtDec(A.dem.razonDependencia, 1), b: fmtDec(B.dem.razonDependencia, 1), diff: A.dem.razonDependencia - B.dem.razonDependencia, fmtD: fmtDec1Diff },
      { lbl: 'Índice Envejecimiento', a: fmtDec(A.dem.indiceEnvejecimiento, 1), b: fmtDec(B.dem.indiceEnvejecimiento, 1), diff: A.dem.indiceEnvejecimiento - B.dem.indiceEnvejecimiento, fmtD: fmtDec1Diff },
    ],
    educacion: [
      { lbl: 'Alfabetismo 10+', a: fmtPct(A.alfa10), b: fmtPct(B.alfa10), diff: (A.alfa10 - B.alfa10) * 100, fmtD: fmtPpDiff },
      { lbl: 'Alfabetismo 15+ (UNESCO)', a: fmtPct(A.alfa15), b: fmtPct(B.alfa15), diff: (A.alfa15 - B.alfa15) * 100, fmtD: fmtPpDiff },
      { lbl: 'Título Universitario', a: fmtPct(A.univ), b: fmtPct(B.univ), diff: (A.univ - B.univ) * 100, fmtD: fmtPpDiff },
      { lbl: 'Alfabetas 10+ (pers.)', a: fmtInt(A.alfa10Si), b: fmtInt(B.alfa10Si), diff: A.alfa10Si - B.alfa10Si, fmtD: fmtIntDiff },
      { lbl: 'No Alfabetas 15+ (pers.)', a: fmtInt(A.alfa15No), b: fmtInt(B.alfa15No), diff: A.alfa15No - B.alfa15No, fmtD: fmtIntDiff },
      { lbl: 'Con Título Univ. (pers.)', a: fmtInt(A.univSi), b: fmtInt(B.univSi), diff: A.univSi - B.univSi, fmtD: fmtIntDiff },
    ],
    vivienda: [
      { lbl: 'Viviendas Totales', a: fmtInt(A.viv), b: fmtInt(B.viv), diff: A.viv - B.viv, fmtD: fmtIntDiff },
      { lbl: 'Viviendas Ocupadas', a: fmtPct(A.vivOcupPct), b: fmtPct(B.vivOcupPct), diff: (A.vivOcupPct - B.vivOcupPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'Desocupadas', a: fmtPct(A.vivDesocPct), b: fmtPct(B.vivDesocPct), diff: (A.vivDesocPct - B.vivDesocPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'En Construcción', a: fmtPct(A.vivConstPct), b: fmtPct(B.vivConstPct), diff: (A.vivConstPct - B.vivConstPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'Tipo Casa (%)', a: fmtPct(A.casaPct), b: fmtPct(B.casaPct), diff: (A.casaPct - B.casaPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'Tipo Apartamento (%)', a: fmtPct(A.aptoPct), b: fmtPct(B.aptoPct), diff: (A.aptoPct - B.aptoPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'Electricidad', a: fmtPct(A.srv.pctElec), b: fmtPct(B.srv.pctElec), diff: (A.srv.pctElec - B.srv.pctElec) * 100, fmtD: fmtPpDiff },
      { lbl: 'Cobertura de Agua', a: fmtPct(A.srv.pctAgua), b: fmtPct(B.srv.pctAgua), diff: (A.srv.pctAgua - B.srv.pctAgua) * 100, fmtD: fmtPpDiff },
      { lbl: 'Excretas', a: fmtPct(A.srv.pctExcretas), b: fmtPct(B.srv.pctExcretas), diff: (A.srv.pctExcretas - B.srv.pctExcretas) * 100, fmtD: fmtPpDiff },
      { lbl: 'Aseo / Basura', a: fmtPct(A.srv.pctBasura), b: fmtPct(B.srv.pctBasura), diff: (A.srv.pctBasura - B.srv.pctBasura) * 100, fmtD: fmtPpDiff },
      { lbl: 'Gas Directo', a: fmtPct(A.srv.pctGas), b: fmtPct(B.srv.pctGas), diff: (A.srv.pctGas - B.srv.pctGas) * 100, fmtD: fmtPpDiff },
    ],
    hogares: [
      { lbl: 'Hogares Censados', a: fmtInt(A.hog), b: fmtInt(B.hog), diff: A.hog - B.hog, fmtD: fmtIntDiff },
      { lbl: 'Personas / Hogar', a: fmtDec(A.persHogar), b: fmtDec(B.persHogar), diff: A.persHogar - B.persHogar, fmtD: fmtDec2Diff },
      { lbl: 'Hogar Nuclear (%)', a: fmtPct(A.hogNucPct), b: fmtPct(B.hogNucPct), diff: (A.hogNucPct - B.hogNucPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'Baño Exclusivo', a: fmtPct(A.banoExclPct), b: fmtPct(B.banoExclPct), diff: (A.banoExclPct - B.banoExclPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'Cocina Exclusiva', a: fmtPct(A.cocExclPct), b: fmtPct(B.cocExclPct), diff: (A.cocExclPct - B.cocExclPct) * 100, fmtD: fmtPpDiff },
      { lbl: 'Internet', a: fmtPct(A.internet), b: fmtPct(B.internet), diff: (A.internet - B.internet) * 100, fmtD: fmtPpDiff },
      { lbl: 'Teléfono Móvil', a: fmtPct(A.movil), b: fmtPct(B.movil), diff: (A.movil - B.movil) * 100, fmtD: fmtPpDiff },
      { lbl: 'Computadora', a: fmtPct(A.computadora), b: fmtPct(B.computadora), diff: (A.computadora - B.computadora) * 100, fmtD: fmtPpDiff },
      { lbl: 'Nevera', a: fmtPct(A.nevera), b: fmtPct(B.nevera), diff: (A.nevera - B.nevera) * 100, fmtD: fmtPpDiff },
      { lbl: 'Lavadora', a: fmtPct(A.lavadora), b: fmtPct(B.lavadora), diff: (A.lavadora - B.lavadora) * 100, fmtD: fmtPpDiff },
      { lbl: 'Aire Acondicionado', a: fmtPct(A.aire), b: fmtPct(B.aire), diff: (A.aire - B.aire) * 100, fmtD: fmtPpDiff },
      { lbl: 'Carro Particular', a: fmtPct(A.carro), b: fmtPct(B.carro), diff: (A.carro - B.carro) * 100, fmtD: fmtPpDiff },
      { lbl: 'Moto Particular', a: fmtPct(A.moto), b: fmtPct(B.moto), diff: (A.moto - B.moto) * 100, fmtD: fmtPpDiff },
    ],
  };

  const cmpRows = rowsByCategory[category];

  const openCompararPdf = () => {
    const toPdfRows = (list: CmpRow[]) =>
      list.map((r) => ({ label: r.lbl, valA: r.a, valB: r.b, diffText: r.fmtD(r.diff), positive: r.diff >= 0 }));
    setPdfPayload({
      kind: 'comparar',
      data: {
        nameA: A.label,
        nameB: B.label,
        generatedAt: new Date().toLocaleDateString('es-VE', { year: 'numeric', month: 'short', day: '2-digit' }),
        bannerUrl: APP_CONFIG.bannerUrl,
        bannerRightUrl: APP_CONFIG.bannerRightUrl,
        watermarkUrl: APP_CONFIG.watermarkUrl,
        winsA,
        winsB,
        topGapLabel: topGapRow?.label || '—',
        topGapText,
        verdictSummary,
        sections: [
          { title: '1. Demografía y Estructura Etaria', rows: toPdfRows(rowsByCategory.demografia) },
          { title: '2. Educación y Capital Humano', rows: toPdfRows(rowsByCategory.educacion) },
          { title: '3. Vivienda Física y Servicios Básicos', rows: toPdfRows(rowsByCategory.vivienda) },
          { title: '4. Hogares, Equipamiento y Conectividad TIC', rows: toPdfRows(rowsByCategory.hogares) },
        ],
      },
    });
  };

  return (
    <div className="stack">
      <div className="territory-title-row cmp-mode-header">
        <h1 className="territory-title">Comparar Territorios</h1>
        <div className="cmp-header-controls">
          {canCompareCensuses && (
            <div className="segmented" role="tablist" aria-label="Modo de comparación">
              <button type="button" className="active" onClick={() => setCmpMode('territorios')}>
                <GitCompare size={13} /> Territorio vs Territorio
              </button>
              <button type="button" onClick={() => setCmpMode('censos')}>
                <History size={13} /> Censo vs Censo
              </button>
            </div>
          )}
          <CensusYearToggle
            prefetchTables={[
              'territorio',
              'demografia',
              'educacion',
              'viviendaFisica',
              'viviendaServicios',
              'hogaresEstructura',
              'hogaresEquipamiento',
            ]}
          />
        </div>
      </div>

      <div className="cmp-pickers">
        {renderPicker('A', cmpA, setCmpA, A.label)}
        <button
          type="button"
          className="cmp-swap-btn"
          title="Intercambiar Territorio A y B"
          aria-label="Intercambiar Territorio A y B"
          onClick={() => {
            const prevA = cmpA;
            setCmpA(cmpB);
            setCmpB(prevA);
          }}
        >
          <ArrowLeftRight size={14} strokeWidth={2.2} />
        </button>
        {renderPicker('B', cmpB, setCmpB, B.label)}
      </div>

      <div className="grid-asymmetric grid-stretch">
        <ChartPanel
          title={
            visual === 'dumbbell'
              ? `Dumbbell Comparativo: ${A.label} vs ${B.label}`
              : visual === 'piramide'
                ? `Pirámide Superpuesta: ${A.label} vs ${B.label}`
                : `Radar de Servicios: ${A.label} vs ${B.label}`
          }
          description={
            visual === 'dumbbell'
              ? `10 indicadores clave en puntos porcentuales · Azul: ${A.label} · Verde: ${B.label}.`
              : visual === 'piramide'
                ? `Barras: ${A.label} · Línea verde: ${B.label} (%).`
                : `Área azul: ${A.label} · Línea punteada: ${B.label}.`
          }
          info={{
            title: visual === 'dumbbell' ? 'Dumbbell A vs B' : visual === 'piramide' ? 'Pirámide Superpuesta' : 'Radar Comparativo',
            badge: `Vista: ${visual === 'dumbbell' ? 'Dumbbell' : visual === 'piramide' ? 'Pirámide' : 'Radar'}`,
            visual: {
              kind: 'legend',
              items: [
                { label: `A: ${A.label}`, color: 'var(--accent-ink)' },
                { label: `B: ${B.label}`, color: 'var(--status-ok)' },
              ],
            },
            summary: `Compara visualmente ${A.label} frente a ${B.label} en tres vistas complementarias.`,
            steps: [
              { icon: Scale, title: 'Dumbbell (10 indicadores)', text: 'Muestra la distancia exacta en pp en educación, vivienda, servicios y TIC.' },
              { icon: GitCompare, title: 'Pirámide y Radar', text: 'Superpone estructura por edad/sexo y cobertura de los 5 servicios básicos.' },
              { icon: SlidersHorizontal, title: 'PDF oficial', text: 'Usa el icono de documento en la esquina para generar el boletín comparativo.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <>
              <button
                type="button"
                className="tool-icon-btn"
                title="Generar Boletín PDF Comparativo (A vs B)"
                aria-label="Generar Boletín PDF Comparativo"
                onClick={openCompararPdf}
              >
                <FileText size={13} strokeWidth={2.2} />
              </button>
              <span className="tool-sep" />
              <EduPopover title={`Veredicto Comparativo · ${A.label} vs ${B.label}`}>
                <div className="edu-pop-section">
                  <div className="edu-pop-sec-head">
                    <TrendingUp size={14} strokeWidth={2.2} />
                    <strong>Síntesis automática</strong>
                  </div>
                  <p>{verdictSummary}</p>
                </div>
                <div className="edu-pop-section">
                  <div className="edu-pop-sec-head">
                    <Calculator size={14} strokeWidth={2.2} />
                    <strong>Interpretación de la diferencia</strong>
                  </div>
                  <div className="edu-pop-formula">
                    Diferencia (pp) = % Territorio A − % Territorio B
                  </div>
                </div>
              </EduPopover>
            </>
          }
        >
          <div style={{ marginBottom: 8 }}>
            <div className="segmented">
              <button type="button" className={visual === 'dumbbell' ? 'active' : ''} onClick={() => setVisual('dumbbell')}>Dumbbell (10)</button>
              <button type="button" className={visual === 'piramide' ? 'active' : ''} onClick={() => setVisual('piramide')}>Pirámide</button>
              <button type="button" className={visual === 'radar' ? 'active' : ''} onClick={() => setVisual('radar')}>Radar Servicios</button>
            </div>
          </div>

          {visual === 'dumbbell' ? (
            <DumbbellChart
              rows={dumbbellRows}
              min={0}
              max={100}
              aLabel={A.label}
              bLabel={B.label}
              aColor="var(--accent-ink)"
              bColor="var(--status-ok)"
              compact
            />
          ) : visual === 'piramide' ? (
            <svg className="pyramid-svg" viewBox={`0 0 ${svgW} ${svgH}`}>
              <text x={leftC - 8} y="14" textAnchor="end" fontSize="10.5" fontWeight="800" fill="var(--male-color)">HOMBRES</text>
              <text x="320" y="14" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--ink-tertiary)">EDAD</text>
              <text x={rightC + 8} y="14" textAnchor="start" fontSize="10.5" fontWeight="800" fill="var(--female-color)">MUJERES</text>
              {Array.from({ length: 18 }, (_, idx) => 17 - idx).map((i) => {
                const y = topPad + (17 - i) * rowH;
                const wHA = (pctHA[i] / maxP) * maxW;
                const wMA = (pctMA[i] / maxP) * maxW;
                return (
                  <g key={AGE_LABELS[i]}>
                    <rect className="pyr-bar" x={leftC - wHA} y={y} width={wHA} height={rowH - 4} rx="2" fill="var(--male-color)" fillOpacity="0.85">
                      <title>{`${AGE_LABELS[i]} Hombres · ${A.label}: ${pctHA[i].toFixed(1)}% vs ${B.label}: ${pctHB[i].toFixed(1)}%`}</title>
                    </rect>
                    <text x="320" y={y + 11.5} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-secondary)">{AGE_LABELS[i]}</text>
                    <rect className="pyr-bar" x={rightC} y={y} width={wMA} height={rowH - 4} rx="2" fill="var(--female-color)" fillOpacity="0.85">
                      <title>{`${AGE_LABELS[i]} Mujeres · ${A.label}: ${pctMA[i].toFixed(1)}% vs ${B.label}: ${pctMB[i].toFixed(1)}%`}</title>
                    </rect>
                  </g>
                );
              })}
              <polyline fill="none" stroke="var(--status-ok)" strokeWidth="2.4" points={ptsHB.join(' ')} />
              <polyline fill="none" stroke="var(--status-ok)" strokeWidth="2.4" points={ptsMB.join(' ')} />
            </svg>
          ) : (
            <RadarChart
              className="radar-svg radar-svg-lg"
              axes={[
                { label: 'Electricidad', val: A.srv.pctElec, nat: B.srv.pctElec },
                { label: 'Agua', val: A.srv.pctAgua, nat: B.srv.pctAgua },
                { label: 'Excretas', val: A.srv.pctExcretas, nat: B.srv.pctExcretas },
                { label: 'Basura', val: A.srv.pctBasura, nat: B.srv.pctBasura },
                { label: 'Gas Directo', val: A.srv.pctGas, nat: B.srv.pctGas },
              ]}
            />
          )}

          <div className="stat-ledger no-bottom cols-3 u-mt-8">
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--accent-ink)' } as React.CSSProperties}>
              <span className="ledger-lbl">Lidera {A.label}</span>
              <span className="ledger-val">{winsA} / 10</span>
              <span className="ledger-sub">indicadores clave</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--status-ok)' } as React.CSSProperties}>
              <span className="ledger-lbl">Lidera {B.label}</span>
              <span className="ledger-val">{winsB} / 10</span>
              <span className="ledger-sub">indicadores clave</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': '#B56C18' } as React.CSSProperties}>
              <span className="ledger-lbl">Mayor Brecha</span>
              <span className="ledger-val ledger-val-sm">{topGapRow?.label || '—'}</span>
              <span className="ledger-sub">{topGapText}</span>
            </div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Contraste Directo de Indicadores"
          description="40 indicadores censales en 5 dimensiones (Dif = A − B)."
          info={{
            title: 'Contraste Directo',
            badge: `Dimensión: ${category === 'resumen' ? 'Resumen' : category === 'demografia' ? 'Demografía' : category === 'educacion' ? 'Educación' : category === 'vivienda' ? 'Vivienda' : 'Hogares'}`,
            visual: {
              kind: 'legend',
              items: [
                { label: '(+) Ventaja A', color: 'var(--status-ok)' },
                { label: '(−) Ventaja B', color: 'var(--female-color)' },
              ],
            },
            summary: 'Compara 40 variables reales de las 7 tablas censales lado a lado.',
            steps: [
              { icon: Table2, title: 'Explorar dimensiones', text: 'Cambia entre Resumen, Demografía, Educación, Vivienda y Hogares.' },
              { icon: ArrowLeftRight, title: 'Invertir A ⇄ B', text: 'Usa el botón circular entre los selectores superiores para voltear la tabla.' },
            ],
            formula: {
              label: 'Diferencia mostrada',
              expr: 'Dif = Valor A − Valor B',
            },
          }}
          extraTools={
            <EduPopover title={`Lectura Tabular · ${A.label} vs ${B.label}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Table2 size={14} strokeWidth={2.2} />
                  <strong>Cobertura de la tabla comparativa</strong>
                </div>
                <p>
                  Integra <strong>40 indicadores</strong> de las 7 tablas del Censo Básico 2024. Los valores positivos
                  en verde indican ventaja de <strong>{A.label}</strong>; los negativos en coral indican ventaja de{' '}
                  <strong>{B.label}</strong>.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div style={{ marginBottom: 8 }}>
            <div className="segmented">
              {([
                ['resumen', 'Resumen'],
                ['demografia', 'Demog.'],
                ['educacion', 'Educ.'],
                ['vivienda', 'Vivienda'],
                ['hogares', 'Hogares'],
              ] as const).map(([k, lbl]) => (
                <button key={k} type="button" className={category === k ? 'active' : ''} onClick={() => setCategory(k)}>
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="data-table-wrap u-flex-1">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Indicador</th>
                  <th className="num">A</th>
                  <th className="num">B</th>
                  <th className="num">Dif (A−B)</th>
                </tr>
              </thead>
              <tbody>
                {cmpRows.map((r) => (
                  <tr key={r.lbl}>
                    <td><strong>{r.lbl}</strong></td>
                    <td className="num">{r.a}</td>
                    <td className="num">{r.b}</td>
                    <td className={`num u-text-bold ${r.diff >= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                      {r.fmtD(r.diff)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartPanel>
      </div>

      <PdfPreviewModal payload={pdfPayload} onClose={() => setPdfPayload(null)} />
    </div>
  );
}
