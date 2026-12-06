import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownWideNarrow, ArrowUpRight, ChevronDown, FileText, List, Map as MapIcon, MapPin, MousePointerClick, SlidersHorizontal } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../components/charts/ChartPanel';
import { FichaPdfModal, type PdfPreviewPayload } from '../components/charts/FichaPdfModal';
import { ChoroplethMap } from '../components/charts/SvgCharts';
import { APP_CONFIG } from '../core/config/env';
import type { FichaPdfData } from '../core/export/fichaPdfTypes';
import {
  computeDemografia,
  computeServiciosRates,
  filterRowsByGeo,
  fmtDec,
  fmtInt,
  fmtPct,
  getTerritoryMeta,
  groupRowsByKey,
  num,
  safeDiv,
  sumColumns,
} from '../core/data/aggregator';
import { useCensusTable, useGeoAdmin1, useGeoAdmin2, useGeoAdmin3 } from '../core/data/censusApi';
import { useGeoParams } from '../core/data/useGeoParams';
import { AGE_LABELS, type GeoRowBase } from '../core/data/types';

type FichaTab = 'resumen' | 'demografia' | 'vivienda' | 'hogares';

const FICHA_CTA: Record<FichaTab, { label: string; to: string }> = {
  resumen: { label: 'Explorar Análisis y Brechas', to: '/analisis' },
  demografia: { label: 'Explorar Demografía y Pirámide', to: '/demografia' },
  vivienda: { label: 'Explorar Vivienda Física', to: '/vivienda' },
  hogares: { label: 'Explorar Hogares y TIC', to: '/hogares' },
};

const HOUSING_TYPES = [
  { key: 'casa', label: 'Casa' },
  { key: 'apartamento', label: 'Apto.' },
  { key: 'quinta', label: 'Quinta' },
  { key: 'apto_quinta', label: 'Apto. Qta.' },
  { key: 'rancho', label: 'Rancho' },
  { key: 'indigena', label: 'Indígena' },
] as const;

type MetricKey =
  | 'pob'
  | 'sexo'
  | 'alfa15'
  | 'internet'
  | 'agua'
  | 'viv_ocup'
  | 'viv_desoc'
  | 'viv_apto'
  | 'viv_casa'
  | 'viv_rancho'
  | 'edad_med'
  | 'envejec'
  | 'srv_prom'
  | 'elec'
  | 'gas'
  | 'univ';

const PRIMARY_METRICS: Array<{ key: MetricKey; label: string }> = [
  { key: 'pob', label: 'Población' },
  { key: 'sexo', label: 'Sexo' },
  { key: 'alfa15', label: 'Alfabetismo' },
  { key: 'internet', label: 'Internet' },
  { key: 'agua', label: 'Agua' },
];

const EXTRA_METRIC_GROUPS: Array<{ group: string; items: Array<{ key: MetricKey; label: string }> }> = [
  {
    group: 'Vivienda',
    items: [
      { key: 'viv_ocup', label: 'Viviendas Ocupadas' },
      { key: 'viv_desoc', label: 'Viviendas Desocupadas' },
      { key: 'viv_casa', label: 'Casas (%)' },
      { key: 'viv_apto', label: 'Apartamentos (%)' },
      { key: 'viv_rancho', label: 'Ranchos (%)' },
    ],
  },
  {
    group: 'Demografía',
    items: [
      { key: 'edad_med', label: 'Edad Mediana' },
      { key: 'envejec', label: 'Envejecimiento' },
    ],
  },
  {
    group: 'Servicios y Educación',
    items: [
      { key: 'srv_prom', label: 'Cobertura Servicios' },
      { key: 'elec', label: 'Electricidad' },
      { key: 'gas', label: 'Gas Directo' },
      { key: 'univ', label: 'Título Universitario' },
    ],
  },
];

const EXTRA_METRIC_SET = new Set<MetricKey>(EXTRA_METRIC_GROUPS.flatMap((g) => g.items.map((i) => i.key)));

export default function PanoramaPage() {
  const { geo, setGeo, resetGeo, queryString } = useGeoParams();
  const [metric, setMetric] = useState<MetricKey>('pob');
  const [rightView, setRightView] = useState<'lista' | 'ficha'>(() => (geo.par ? 'ficha' : 'lista'));
  const [fichaTab, setFichaTab] = useState<FichaTab>('resumen');
  const [moreVarsOpen, setMoreVarsOpen] = useState(false);
  const [pdfPayload, setPdfPayload] = useState<PdfPreviewPayload | null>(null);
  const moreVarsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRightView(geo.par ? 'ficha' : 'lista');
  }, [geo.par]);

  useEffect(() => {
    if (!moreVarsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (moreVarsRef.current && !moreVarsRef.current.contains(e.target as Node)) {
        setMoreVarsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreVarsOpen(false);
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [moreVarsOpen]);

  const qTer = useCensusTable('territorio');
  const terReady = Boolean(qTer.data);
  const qDem = useCensusTable('demografia', terReady);
  const qEdu = useCensusTable('educacion', terReady || metric === 'alfa15' || metric === 'univ');
  const qViv = useCensusTable('viviendaFisica', terReady || metric.startsWith('viv_'));
  const qEst = useCensusTable('hogaresEstructura', terReady || rightView === 'ficha');
  const qEq = useCensusTable('hogaresEquipamiento', terReady || metric === 'internet');
  const qSrv = useCensusTable('viviendaServicios', terReady || metric === 'agua' || metric === 'elec' || metric === 'gas' || metric === 'srv_prom');

  const qAdm1 = useGeoAdmin1();
  const qAdm2 = useGeoAdmin2(Boolean(geo.ent));
  const qAdm3 = useGeoAdmin3(Boolean(geo.mun));

  const activeTable =
    metric === 'pob'
      ? qTer
      : metric === 'sexo' || metric === 'edad_med' || metric === 'envejec'
        ? qDem
        : metric === 'alfa15' || metric === 'univ'
          ? qEdu
          : metric.startsWith('viv_')
            ? qViv
            : metric === 'internet'
              ? qEq
              : qSrv;

  const metricCfg = useMemo(() => {
    const map: Record<MetricKey, { label: string; short: string; fmt: (v: number) => string; calc: (rows: GeoRowBase[]) => number }> = {
      pob: {
        label: 'Población Total',
        short: 'Población',
        fmt: fmtInt,
        calc: (rows) => num(sumColumns(rows), 'total_personas'),
      },
      sexo: {
        label: 'Predominio por Sexo',
        short: 'Sexo',
        fmt: (v) => `${v.toFixed(1)} H/100M`,
        calc: (rows) => {
          const s = sumColumns(rows);
          return safeDiv(num(s, 'hombres'), num(s, 'mujeres')) * 100;
        },
      },
      alfa15: {
        label: 'Alfabetismo (15+)',
        short: 'Alfabetismo',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          const si = num(s, 'alfa15_si');
          const no = num(s, 'alfa15_no');
          return safeDiv(si, si + no);
        },
      },
      internet: {
        label: 'Hogares con Internet',
        short: 'Internet',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          return safeDiv(num(s, 'tec_internet__1'), num(s, 'total_hogares'));
        },
      },
      agua: {
        label: 'Cobertura de Agua',
        short: 'Agua',
        fmt: (v) => fmtPct(v),
        calc: (rows) => computeServiciosRates(sumColumns(rows)).pctAgua,
      },
      viv_ocup: {
        label: 'Viviendas Ocupadas',
        short: 'Viv. Ocupadas',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          return safeDiv(num(s, 'viv_ocupadas'), num(s, 'total_viviendas'));
        },
      },
      viv_desoc: {
        label: 'Viviendas Desocupadas',
        short: 'Viv. Desocupadas',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          return safeDiv(num(s, 'viv_desocupadas'), num(s, 'total_viviendas'));
        },
      },
      viv_casa: {
        label: 'Viviendas Tipo Casa',
        short: 'Casas',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          return safeDiv(num(s, 'viv_fam_ocup_casa') + num(s, 'viv_fam_no_ocup_casa'), num(s, 'total_viviendas'));
        },
      },
      viv_apto: {
        label: 'Viviendas Tipo Apartamento',
        short: 'Apartamentos',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          return safeDiv(num(s, 'viv_fam_ocup_apartamento') + num(s, 'viv_fam_no_ocup_apartamento'), num(s, 'total_viviendas'));
        },
      },
      viv_rancho: {
        label: 'Viviendas Tipo Rancho',
        short: 'Ranchos',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          return safeDiv(num(s, 'viv_fam_ocup_rancho') + num(s, 'viv_fam_no_ocup_rancho'), num(s, 'total_viviendas'));
        },
      },
      edad_med: {
        label: 'Edad Mediana',
        short: 'Edad Mediana',
        fmt: (v) => `${fmtDec(v, 1)} años`,
        calc: (rows) => computeDemografia(sumColumns(rows)).edadMediana,
      },
      envejec: {
        label: 'Índice de Envejecimiento',
        short: 'Envejecimiento',
        fmt: (v) => `${fmtDec(v, 1)} /100`,
        calc: (rows) => computeDemografia(sumColumns(rows)).indiceEnvejecimiento,
      },
      srv_prom: {
        label: 'Cobertura Promedio de Servicios',
        short: 'Servicios',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const r = computeServiciosRates(sumColumns(rows));
          return (r.pctElec + r.pctAgua + r.pctGas + r.pctBasura + r.pctExcretas) / 5;
        },
      },
      elec: {
        label: 'Servicio Eléctrico',
        short: 'Electricidad',
        fmt: (v) => fmtPct(v),
        calc: (rows) => computeServiciosRates(sumColumns(rows)).pctElec,
      },
      gas: {
        label: 'Gas Directo',
        short: 'Gas Directo',
        fmt: (v) => fmtPct(v),
        calc: (rows) => computeServiciosRates(sumColumns(rows)).pctGas,
      },
      univ: {
        label: 'Título Universitario',
        short: 'Universitarios',
        fmt: (v) => fmtPct(v),
        calc: (rows) => {
          const s = sumColumns(rows);
          const si = num(s, 'univ_si');
          const no = num(s, 'univ_no');
          return safeDiv(si, si + no);
        },
      },
    };
    return map[metric];
  }, [metric]);

  const levelKeyField: 'cod_entidad' | 'cod_municipio' | 'cod_parroquia' = geo.mun
    ? 'cod_parroquia'
    : geo.ent
      ? 'cod_municipio'
      : 'cod_entidad';

  const terRows = qTer.data || [];
  const isMetricReady = Boolean(activeTable.data);
  const metricRows = activeTable.data || terRows;
  const demRows = qDem.data || [];

  const terByCode = useMemo(() => groupRowsByKey(terRows, levelKeyField), [terRows, levelKeyField]);
  const metricByCode = useMemo(() => groupRowsByKey(metricRows, levelKeyField), [metricRows, levelKeyField]);
  const demByCode = useMemo(() => groupRowsByKey(demRows, levelKeyField), [demRows, levelKeyField]);

  if (qTer.isLoading || qAdm1.isLoading) return <PageLoading />;
  if (qTer.error) return <PageError message={(qTer.error as Error).message} onRetry={() => qTer.refetch()} />;
  if (activeTable.error) return <PageError message={(activeTable.error as Error).message} onRetry={() => activeTable.refetch()} />;

  const effectiveCfg = isMetricReady ? metricCfg : { label: 'Cargando...', short: metricCfg.short, fmt: () => '—', calc: () => 0 };
  const meta = getTerritoryMeta(terRows, geo);

  const isParZoom = Boolean(geo.mun && qAdm3.data?.data[geo.mun]);
  const isMunZoom = !isParZoom && Boolean(geo.ent && qAdm2.data?.data[geo.ent]);

  let mapBaseTitle = 'Mapa Interactivo de Venezuela';
  let viewBox = qAdm1.data?.viewBox || '0 0 720 580';
  let features: Array<{ cod: string; name: string; d: string; val: number; pob: number; hasData: boolean }> = [];
  let selectedCode = '';
  let onMapSelect = (cod: string) => setGeo({ ent: cod, mun: '', par: '' });

  if (isParZoom && qAdm3.data) {
    mapBaseTitle = `Mapa Parroquial · Mun. ${meta.munName}`;
    viewBox = qAdm3.data.viewBox;
    selectedCode = geo.par;
    onMapSelect = (cod) => setGeo({ par: cod });
    features = (qAdm3.data.data[geo.mun] || []).map((f) => {
      const mSub = metricByCode.get(f.cod) || [];
      const tSub = terByCode.get(f.cod) || [];
      const pob = num(sumColumns(tSub), 'total_personas');
      return { ...f, val: metricCfg.calc(mSub), pob, hasData: tSub.length > 0 && pob > 0 };
    });
  } else if (isMunZoom && qAdm2.data) {
    mapBaseTitle = `Mapa Municipal de ${meta.entName}`;
    viewBox = qAdm2.data.viewBox;
    onMapSelect = (cod) => setGeo({ mun: cod, par: '' });
    features = (qAdm2.data.data[geo.ent] || []).map((f) => {
      const mSub = metricByCode.get(f.cod) || [];
      const tSub = terByCode.get(f.cod) || [];
      const pob = num(sumColumns(tSub), 'total_personas');
      return { ...f, val: metricCfg.calc(mSub), pob, hasData: tSub.length > 0 && pob > 0 };
    });
  } else if (qAdm1.data) {
    features = qAdm1.data.data.map((f) => {
      const mSub = metricByCode.get(f.cod) || [];
      const tSub = terByCode.get(f.cod) || [];
      const pob = num(sumColumns(tSub), 'total_personas');
      return { ...f, val: metricCfg.calc(mSub), pob, hasData: tSub.length > 0 && pob > 0 };
    });
  }

  const mapTitle = `${mapBaseTitle} / ${metricCfg.short}`;

  const mapFeatureCodes = new Set(features.map((f) => f.cod));

  const showSexBars = metric === 'pob' || metric === 'sexo';
  const sexSplitByCode = (cod: string) => {
    if (!showSexBars || demRows.length === 0) return { hombres: 0, mujeres: 0 };
    const s = sumColumns(demByCode.get(cod) || []);
    return { hombres: num(s, 'hombres'), mujeres: num(s, 'mujeres') };
  };

  let rankTitle = 'Entidades Federales';
  let missingGeoCount = 0;
  let rankItems: Array<{
    id: string;
    name: string;
    sub: string;
    noPoly?: boolean;
    val: number;
    hombres: number;
    mujeres: number;
    onClick: () => void;
    active: boolean;
  }> = [];

  if (!geo.ent) {
    const ents = [...new Map(terRows.map((r) => [r.cod_entidad, r.entidad])).entries()];
    rankItems = ents.map(([cod, name]) => {
      const mSub = metricByCode.get(cod) || [];
      const tSub = terByCode.get(cod) || [];
      const { hombres, mujeres } = sexSplitByCode(cod);
      return {
        id: cod,
        name,
        sub: `${tSub.length} ${tSub.length === 1 ? 'parroquia' : 'parroquias'}`,
        val: metricCfg.calc(mSub),
        hombres,
        mujeres,
        onClick: () => setGeo({ ent: cod, mun: '', par: '' }),
        active: geo.ent === cod,
      };
    });
  } else if (!geo.mun) {
    rankTitle = `Municipios de ${meta.entName}`;
    const muns = [
      ...new Map(
        filterRowsByGeo(terRows, { ent: geo.ent, mun: '', par: '' }).map((r) => [r.cod_municipio, r.municipio])
      ).entries(),
    ];
    rankItems = muns.map(([cod, name]) => {
      const mSub = metricByCode.get(cod) || [];
      const tSub = terByCode.get(cod) || [];
      const { hombres, mujeres } = sexSplitByCode(cod);
      return {
        id: cod,
        name,
        sub: `${tSub.length} ${tSub.length === 1 ? 'parroquia' : 'parroquias'}`,
        val: metricCfg.calc(mSub),
        hombres,
        mujeres,
        onClick: () => setGeo({ mun: cod, par: '' }),
        active: geo.mun === cod,
      };
    });
  } else {
    rankTitle = `Parroquias de ${meta.munName}`;
    const pars = filterRowsByGeo(terRows, { ent: geo.ent, mun: geo.mun, par: '' });
    rankItems = pars.map((p) => {
      const mSub = metricByCode.get(p.cod_parroquia) || [];
      const { hombres, mujeres } = sexSplitByCode(p.cod_parroquia);
      const pob = Number(p.total_personas || 0);
      const noPoly = !mapFeatureCodes.has(p.cod_parroquia);
      if (noPoly && pob > 0) missingGeoCount++;
      return {
        id: p.cod_parroquia,
        name: p.parroquia || p.cod_parroquia,
        sub: p.cod_parroquia,
        noPoly: noPoly && pob > 0,
        val: metricCfg.calc(mSub),
        hombres,
        mujeres,
        onClick: () => setGeo({ par: p.cod_parroquia }),
        active: geo.par === p.cod_parroquia,
      };
    });
  }

  const missingNotice =
    geo.mun && missingGeoCount > 0
      ? `${missingGeoCount} ${missingGeoCount === 1 ? 'parroquia sin polígono' : 'parroquias sin polígono'} · ver lista →`
      : undefined;

  const showFicha = rightView === 'ficha';

  const territoryProfile = (() => {
    if (!showFicha) return null;

    const curFilter = { ent: geo.ent, mun: geo.mun, par: geo.par };
    const refFilter = geo.par
      ? { ent: geo.ent, mun: geo.mun, par: '' }
      : geo.mun
        ? { ent: geo.ent, mun: '', par: '' }
        : geo.ent
          ? { ent: '', mun: '', par: '' }
          : null;

    const curTer = sumColumns(filterRowsByGeo(terRows, curFilter));
    const curDem = computeDemografia(sumColumns(filterRowsByGeo(demRows, curFilter)));
    const curEdu = sumColumns(filterRowsByGeo(qEdu.data || [], curFilter));
    const curViv = sumColumns(filterRowsByGeo(qViv.data || [], curFilter));
    const curSrv = computeServiciosRates(sumColumns(filterRowsByGeo(qSrv.data || [], curFilter)));
    const curEst = sumColumns(filterRowsByGeo(qEst.data || [], curFilter));
    const curEq = sumColumns(filterRowsByGeo(qEq.data || [], curFilter));

    const refTer = refFilter ? sumColumns(filterRowsByGeo(terRows, refFilter)) : null;
    const refDem = refFilter ? computeDemografia(sumColumns(filterRowsByGeo(demRows, refFilter))) : null;
    const refEdu = refFilter ? sumColumns(filterRowsByGeo(qEdu.data || [], refFilter)) : null;
    const refSrv = refFilter ? computeServiciosRates(sumColumns(filterRowsByGeo(qSrv.data || [], refFilter))) : null;
    const refEq = refFilter ? sumColumns(filterRowsByGeo(qEq.data || [], refFilter)) : null;

    const pobCur = num(curTer, 'total_personas');
    const vivCur = num(curTer, 'total_viviendas');
    const hogCur = num(curTer, 'total_hogares');
    const pobRef = refTer ? num(refTer, 'total_personas') : 0;

    let title = 'Ficha Nacional';
    let infoTitle = 'Ficha Nacional';
    let badge = 'República Bolivariana';
    let stat1Label = 'Entidades';
    let stat1Val = '25';
    let stat1Sub = '';
    let stat2Label = 'Municipios';
    let stat2Val = '336';
    let refShort = '';
    let refName = '';
    let summary = 'Resumen demográfico, educativo y de servicios básicos de toda Venezuela en el Censo Básico 2024.';

    if (geo.par) {
      const munPars = filterRowsByGeo(terRows, { ent: geo.ent, mun: geo.mun, par: '' }).sort(
        (a, b) => Number(b.total_personas || 0) - Number(a.total_personas || 0)
      );
      const rankPos = Math.max(1, munPars.findIndex((p) => p.cod_parroquia === geo.par) + 1);
      title = `Parroquia ${meta.parName}`;
      infoTitle = 'Ficha Parroquial';
      badge = `Cód. ${geo.par}`;
      stat1Label = 'Puesto Mun.';
      stat1Val = `#${rankPos}`;
      stat1Sub = `de ${munPars.length}`;
      stat2Label = 'Peso en Mun.';
      stat2Val = fmtPct(safeDiv(pobCur, pobRef));
      refShort = 'Mun';
      refName = `Mun. ${meta.munName}`;
      summary = `Resumen demográfico, educativo y de servicios de ${meta.parName} frente al promedio de Mun. ${meta.munName}.`;
    } else if (geo.mun) {
      const entMunsMap = groupRowsByKey(filterRowsByGeo(terRows, { ent: geo.ent, mun: '', par: '' }), 'cod_municipio');
      const entMuns = Array.from(entMunsMap.entries())
        .map(([cod, rows]) => ({ cod, pob: num(sumColumns(rows), 'total_personas') }))
        .sort((a, b) => b.pob - a.pob);
      const rankPos = Math.max(1, entMuns.findIndex((m) => m.cod === geo.mun) + 1);
      title = `Mun. ${meta.munName}`;
      infoTitle = 'Ficha Municipal';
      badge = `Cód. ${geo.mun}`;
      stat1Label = 'Puesto Est.';
      stat1Val = `#${rankPos}`;
      stat1Sub = `de ${entMuns.length}`;
      stat2Label = 'Peso en Est.';
      stat2Val = fmtPct(safeDiv(pobCur, pobRef));
      refShort = 'Est';
      refName = meta.entName;
      summary = `Resumen demográfico, educativo y de servicios de Mun. ${meta.munName} frente al promedio de ${meta.entName}.`;
    } else if (geo.ent) {
      const allEntsMap = groupRowsByKey(terRows, 'cod_entidad');
      const allEnts = Array.from(allEntsMap.entries())
        .map(([cod, rows]) => ({ cod, pob: num(sumColumns(rows), 'total_personas') }))
        .sort((a, b) => b.pob - a.pob);
      const rankPos = Math.max(1, allEnts.findIndex((e) => e.cod === geo.ent) + 1);
      title = meta.entName;
      infoTitle = 'Ficha Estatal';
      badge = `Cód. ${geo.ent}`;
      stat1Label = 'Puesto Nac.';
      stat1Val = `#${rankPos}`;
      stat1Sub = `de ${allEnts.length}`;
      stat2Label = 'Peso Nac.';
      stat2Val = fmtPct(safeDiv(pobCur, pobRef));
      refShort = 'Nac';
      refName = 'Venezuela';
      summary = `Resumen demográfico, educativo y de servicios de ${meta.entName} frente al promedio nacional.`;
    } else {
      const entCount = new Set(terRows.map((r) => r.cod_entidad).filter(Boolean)).size;
      const munCount = new Set(terRows.map((r) => r.cod_municipio).filter(Boolean)).size;
      stat1Val = fmtInt(entCount);
      stat2Val = fmtInt(munCount);
    }

    const totViv = num(curViv, 'total_viviendas') || 1;
    const totHog = num(curEst, 'total_hogares') || 1;
    const totEq = num(curEq, 'total_hogares') || 1;
    const totEqRef = refEq ? num(refEq, 'total_hogares') || 1 : 1;

    const occ = [
      { label: 'Ocupadas', pct: safeDiv(num(curViv, 'viv_ocupadas'), totViv), color: 'var(--accent-ink)' },
      { label: 'Desocup.', pct: safeDiv(num(curViv, 'viv_desocupadas'), totViv), color: '#B56C18' },
      { label: 'Construc.', pct: safeDiv(num(curViv, 'viv_en_construccion'), totViv), color: 'var(--female-color)' },
      { label: 'Ocasional', pct: safeDiv(num(curViv, 'viv_ocasionales'), totViv), color: 'var(--ink-tertiary)' },
    ];

    const tiposViv = HOUSING_TYPES.map((t) => ({
      label: t.label,
      pct: safeDiv(num(curViv, `viv_fam_ocup_${t.key}`) + num(curViv, `viv_fam_no_ocup_${t.key}`), totViv),
    }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 4);

    const servicios = [
      { label: 'Electricidad', val: curSrv.pctElec, ref: refSrv ? refSrv.pctElec : null },
      { label: 'Agua', val: curSrv.pctAgua, ref: refSrv ? refSrv.pctAgua : null },
      { label: 'Gas Directo', val: curSrv.pctGas, ref: refSrv ? refSrv.pctGas : null },
      { label: 'Basura', val: curSrv.pctBasura, ref: refSrv ? refSrv.pctBasura : null },
      { label: 'Excretas', val: curSrv.pctExcretas, ref: refSrv ? refSrv.pctExcretas : null },
    ];
    const srvPromedio = servicios.reduce((acc, s) => acc + s.val, 0) / servicios.length;

    const tiposHogar = [
      { label: 'Nuclear', pct: safeDiv(num(curEst, 'tipo_hogar__nuc'), totHog) },
      { label: 'Extendido', pct: safeDiv(num(curEst, 'tipo_hogar__ext'), totHog) },
      { label: 'Unipersonal', pct: safeDiv(num(curEst, 'tipo_hogar__uni'), totHog) },
      { label: 'Compuesto', pct: safeDiv(num(curEst, 'tipo_hogar__comp'), totHog) },
    ];

    const banoExcl = safeDiv(
      num(curEst, 'bano_ducha_exclusivo__1'),
      num(curEst, 'bano_ducha_exclusivo__1') + num(curEst, 'bano_ducha_exclusivo__2')
    );
    const cocExcl = safeDiv(
      num(curEst, 'cocina_exclusiva__1'),
      num(curEst, 'cocina_exclusiva__1') + num(curEst, 'cocina_exclusiva__2')
    );

    const equip = [
      { label: 'Móvil', key: 'tec_movil__1' },
      { label: 'Internet', key: 'tec_internet__1' },
      { label: 'Computadora', key: 'tec_computadora__1' },
      { label: 'Nevera', key: 'art_nevera__1' },
      { label: 'Lavadora', key: 'art_lavadora__1' },
      { label: 'Aire Acond.', key: 'art_aire__1' },
      { label: 'Carro', key: 'veh_carro__1' },
      { label: 'Moto', key: 'veh_moto__1' },
    ].map((item) => ({
      label: item.label,
      val: safeDiv(num(curEq, item.key), totEq),
      ref: refEq ? safeDiv(num(refEq, item.key), totEqRef) : null,
    }));

    // 18 official quinquennial bands (85+ down to 0-4)
    const bands = AGE_LABELS.map((label, idx) => ({
      label,
      h: curDem.edadH[idx] || 0,
      m: curDem.edadM[idx] || 0,
    })).reverse();
    const bandMax = Math.max(...bands.map((b) => Math.max(b.h, b.m)), 1);

    return {
      title,
      infoTitle,
      badge,
      pobCur,
      vivCur,
      hogCur,
      persHogar: safeDiv(pobCur, hogCur),
      refEdadMediana: refDem ? refDem.edadMediana : null,
      stat1Label,
      stat1Val,
      stat1Sub,
      stat2Label,
      stat2Val,
      refShort,
      refName,
      hasRef: Boolean(refFilter),
      summary,
      dem: curDem,
      modalGroup: AGE_LABELS[curDem.modalIdx] || '—',
      occ,
      tiposViv,
      servicios,
      srvPromedio,
      tiposHogar,
      banoExcl,
      cocExcl,
      equip,
      bands,
      bandMax,
      indicators: [
        {
          label: 'Alfabetismo 15+',
          val: safeDiv(num(curEdu, 'alfa15_si'), num(curEdu, 'alfa15_si') + num(curEdu, 'alfa15_no')),
          ref: refEdu ? safeDiv(num(refEdu, 'alfa15_si'), num(refEdu, 'alfa15_si') + num(refEdu, 'alfa15_no')) : null,
        },
        {
          label: 'Título Univ.',
          val: safeDiv(num(curEdu, 'univ_si'), num(curEdu, 'univ_si') + num(curEdu, 'univ_no')),
          ref: refEdu ? safeDiv(num(refEdu, 'univ_si'), num(refEdu, 'univ_si') + num(refEdu, 'univ_no')) : null,
        },
        { label: 'Electricidad', val: curSrv.pctElec, ref: refSrv ? refSrv.pctElec : null },
        { label: 'Agua', val: curSrv.pctAgua, ref: refSrv ? refSrv.pctAgua : null },
        { label: 'Gas Directo', val: curSrv.pctGas, ref: refSrv ? refSrv.pctGas : null },
        {
          label: 'Internet',
          val: safeDiv(num(curEq, 'tec_internet__1'), totEq),
          ref: refEq ? safeDiv(num(refEq, 'tec_internet__1'), totEqRef) : null,
        },
      ],
    };
  })();

  rankItems.sort((a, b) => b.val - a.val);
  const maxRank = Math.max(...rankItems.map((i) => i.val), 0.0001);

  const handleOpenFichaPdf = () => {
    if (!territoryProfile) return;

    // Extract territory silhouette path(s) without internal divisions
    let mapPaths: string[] = [];
    let mapIsMulti = false;
    if (geo.par && qAdm3.data?.data[geo.mun]) {
      const f = qAdm3.data.data[geo.mun].find((x) => x.cod === geo.par);
      if (f) mapPaths = [f.d];
    } else if (geo.mun && qAdm2.data?.data[geo.ent]) {
      const f = qAdm2.data.data[geo.ent].find((x) => x.cod === geo.mun);
      if (f) mapPaths = [f.d];
    } else if (geo.ent && qAdm1.data) {
      const f = qAdm1.data.data.find((x) => x.cod === geo.ent);
      if (f) mapPaths = [f.d];
    } else if (qAdm1.data) {
      mapPaths = [
        ...qAdm1.data.data.map((x) => x.d),
        ...(qAdm1.data.esequibo ? [qAdm1.data.esequibo.d] : []),
      ];
      mapIsMulti = true;
    }

    const level: FichaPdfData['level'] = geo.par
      ? 'parroquia'
      : geo.mun
        ? 'municipio'
        : geo.ent
          ? 'entidad'
          : 'nacional';

    const breadcrumb = geo.par
      ? `Venezuela / ${meta.entName} / ${meta.munName} / ${meta.parName}`
      : geo.mun
        ? `Venezuela / ${meta.entName} / ${meta.munName}`
        : geo.ent
          ? `Venezuela / ${meta.entName}`
          : 'Venezuela';

    const shortMapName = geo.par
      ? meta.parName
      : geo.mun
        ? meta.munName
        : geo.ent
          ? meta.entName
          : 'Venezuela';

    const displayName = geo.par
      ? `Parroquia ${meta.parName}`
      : geo.mun
        ? `Municipio ${meta.munName}`
        : geo.ent
          ? meta.entName
          : 'Venezuela';

    const slug = displayName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    const now = new Date();
    const generatedAt = now.toLocaleString('es-VE', {
      day: 'numeric',
      month: 'numeric',
      year: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    const bannerUrl = APP_CONFIG.bannerUrl;

    const curFilter = { ent: geo.ent, mun: geo.mun, par: geo.par };
    const refFilter = geo.par
      ? { ent: geo.ent, mun: geo.mun, par: '' }
      : geo.mun
        ? { ent: geo.ent, mun: '', par: '' }
        : geo.ent
          ? { ent: '', mun: '', par: '' }
          : null;

    const curViv = sumColumns(filterRowsByGeo(qViv.data || [], curFilter));
    const totV = num(curViv, 'total_viviendas') || 1;
    const tiposVivAll = HOUSING_TYPES.map((t) => ({
      label: t.label,
      pct: safeDiv(num(curViv, `viv_fam_ocup_${t.key}`) + num(curViv, `viv_fam_no_ocup_${t.key}`), totV),
    })).sort((a, b) => b.pct - a.pct);

    const curEdu = sumColumns(filterRowsByGeo(qEdu.data || [], curFilter));
    const refEdu = refFilter ? sumColumns(filterRowsByGeo(qEdu.data || [], refFilter)) : null;
    const educacionAll = [
      {
        label: 'Alfabetismo 10+',
        val: safeDiv(num(curEdu, 'alfa10_si'), num(curEdu, 'alfa10_si') + num(curEdu, 'alfa10_no')),
        ref: refEdu ? safeDiv(num(refEdu, 'alfa10_si'), num(refEdu, 'alfa10_si') + num(refEdu, 'alfa10_no')) : null,
      },
      ...territoryProfile.indicators.slice(0, 2),
    ];

    const curEst = sumColumns(filterRowsByGeo(qEst.data || [], curFilter));
    const totH = num(curEst, 'total_hogares') || 1;
    const tamanoHogar = [
      { label: '1 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k1'), totH) },
      { label: '2 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k2'), totH) },
      { label: '3 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k3'), totH) },
      { label: '4 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k4'), totH) },
      { label: '5 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k5'), totH) },
      { label: '6+ pers.', pct: safeDiv(num(curEst, 'tamano_clase__k6mas'), totH) },
    ];

    const cuartosRaw = [
      num(curEst, 'cuartos_dormir__0'),
      num(curEst, 'cuartos_dormir__1'),
      num(curEst, 'cuartos_dormir__2'),
      num(curEst, 'cuartos_dormir__3'),
      num(curEst, 'cuartos_dormir__4'),
      num(curEst, 'cuartos_dormir__5mas'),
    ];
    const cuartosTot = cuartosRaw.reduce((a, b) => a + b, 0) || totH;
    const cuartosDormir = ['0 dorm.', '1 dorm.', '2 dorm.', '3 dorm.', '4 dorm.', '5+ dorm.'].map((label, i) => ({
      label,
      pct: safeDiv(cuartosRaw[i], cuartosTot),
    }));

    const curEq = sumColumns(filterRowsByGeo(qEq.data || [], curFilter));
    const refEq = refFilter ? sumColumns(filterRowsByGeo(qEq.data || [], refFilter)) : null;
    const totEq = num(curEq, 'total_hogares') || 1;
    const totEqRef = refEq ? num(refEq, 'total_hogares') || 1 : 1;
    const mapEqList = (pairs: Array<[string, string]>) =>
      pairs.map(([key, label]) => ({
        label,
        val: safeDiv(num(curEq, key), totEq),
        ref: refEq ? safeDiv(num(refEq, key), totEqRef) : null,
      }));

    const tic = mapEqList([
      ['tec_televisor__1', 'Televisor'],
      ['tec_movil__1', 'Teléfono móvil'],
      ['tec_tv_suscripcion__1', 'TV suscripción'],
      ['tec_telefono_fijo__1', 'Teléfono fijo'],
      ['tec_internet__1', 'Internet'],
      ['tec_computadora__1', 'Computadora'],
    ]);
    const electrodomesticos = mapEqList([
      ['art_nevera__1', 'Nevera'],
      ['art_cocina__1', 'Cocina'],
      ['art_lavadora__1', 'Lavadora'],
      ['art_radio__1', 'Radio'],
      ['art_aire__1', 'Aire acond.'],
      ['art_microondas__1', 'Microondas'],
    ]);
    const movilidad = mapEqList([
      ['veh_carro__1', 'Carro'],
      ['veh_bicicleta__1', 'Bicicleta'],
      ['veh_moto__1', 'Moto'],
    ]);

    setPdfPayload({
      kind: 'ficha',
      data: {
      bannerUrl,
      watermarkUrl: APP_CONFIG.watermarkUrl,
      generatedAt,
      fileSlug: slug || 'Venezuela',
      breadcrumb,
      territoryName: displayName,
      shortMapName,
      badge: territoryProfile.badge,
      level,
      refName: territoryProfile.refName,
      refShort: territoryProfile.refShort,
      hasRef: territoryProfile.hasRef,
      pob: territoryProfile.pobCur,
      viv: territoryProfile.vivCur,
      hog: territoryProfile.hogCur,
      persHogar: territoryProfile.persHogar,
      stat1Label: territoryProfile.stat1Label,
      stat1Val: territoryProfile.stat1Val,
      stat1Sub: territoryProfile.stat1Sub,
      stat2Label: territoryProfile.stat2Label,
      stat2Val: territoryProfile.stat2Val,
      mapPaths,
      mapIsMulti,
      hombres: territoryProfile.dem.hombres,
      mujeres: territoryProfile.dem.mujeres,
      edadMediana: territoryProfile.dem.edadMediana,
      refEdadMediana: territoryProfile.refEdadMediana,
      indiceMasculinidad: territoryProfile.dem.indiceMasculinidad,
      indiceEnvejecimiento: territoryProfile.dem.indiceEnvejecimiento,
      razonDependencia: territoryProfile.dem.razonDependencia,
      depJuvenil: territoryProfile.dem.depJuvenil,
      depVejez: territoryProfile.dem.depVejez,
      pctJovenes: territoryProfile.dem.pctJovenes,
      pctAdultos: territoryProfile.dem.pctAdultos,
      pctMayores: territoryProfile.dem.pctMayores,
      pctMujeresFertiles: territoryProfile.dem.pctMujeresFertiles,
      modalGroup: territoryProfile.modalGroup,
      ageBands: territoryProfile.bands,
      educacion: educacionAll,
      occ: territoryProfile.occ.map((o) => ({
        label: o.label,
        pct: o.pct,
        color:
          o.label === 'Ocupadas'
            ? '#1B4F8A'
            : o.label === 'Desocup.'
              ? '#B56C18'
              : o.label === 'Construc.'
                ? '#C25943'
                : '#94A3B8',
      })),
      tiposViv: tiposVivAll,
      servicios: territoryProfile.servicios,
      srvPromedio: territoryProfile.srvPromedio,
      tiposHogar: territoryProfile.tiposHogar,
      tamanoHogar,
      cuartosDormir,
      banoExcl: territoryProfile.banoExcl,
      cocExcl: territoryProfile.cocExcl,
      tic,
      electrodomesticos,
      movilidad,
      },
    });
  };

  const handleOpenRankingPdf = () => {
    const breadcrumb = geo.par
      ? `Venezuela / ${meta.entName} / ${meta.munName} / ${meta.parName}`
      : geo.mun
        ? `Venezuela / ${meta.entName} / ${meta.munName}`
        : geo.ent
          ? `Venezuela / ${meta.entName}`
          : 'Venezuela';

    const slug = `${rankTitle}_${metricCfg.short}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    const generatedAt = new Date().toLocaleString('es-VE', {
      day: 'numeric',
      month: 'numeric',
      year: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    const rows = rankItems.map((it, idx) => {
      const hasSplit = showSexBars && it.hombres + it.mujeres > 0;
      const sexTot = it.hombres + it.mujeres || 1;
      const totalPct = metric === 'sexo' ? 100 : (it.val / maxRank) * 100;
      return {
        rank: idx + 1,
        name: it.name,
        sub: it.sub,
        valFormatted: metricCfg.fmt(it.val),
        totalPct,
        malePct: totalPct * (it.hombres / sexTot),
        femalePct: totalPct * (it.mujeres / sexTot),
        hasSplit,
        noPoly: it.noPoly,
      };
    });

    setPdfPayload({
      kind: 'ranking',
      data: {
        bannerUrl: APP_CONFIG.bannerUrl,
        watermarkUrl: APP_CONFIG.watermarkUrl,
        generatedAt,
        fileSlug: slug || 'Ranking',
        breadcrumb,
        title: rankTitle,
        metricLabel: metricCfg.label,
        metricShort: metricCfg.short,
        totalUnits: rows.length,
        showSexLegend: showSexBars,
        rows,
      },
    });
  };

  return (
    <div className="grid-asymmetric grid-panorama">
      <ChartPanel
        className="map-panel"
        title={mapTitle}
        info={{
          title: 'Guía del mapa',
          badge: `Indicador: ${metricCfg.short}`,
          visual:
            metric === 'sexo'
              ? {
                  kind: 'legend',
                  items: [
                    { label: 'Más Hombres (≥100 H/100M)', color: 'var(--male-color)' },
                    { label: 'Más Mujeres (<100 H/100M)', color: 'var(--female-color)' },
                  ],
                }
              : {
                  kind: 'gradient',
                  colors: ['var(--map-0)', 'var(--map-1)', 'var(--map-2)', 'var(--map-3)', 'var(--map-4)'],
                  minLabel: 'Menor valor',
                  maxLabel: 'Mayor valor',
                },
          summary:
            metric === 'sexo'
              ? 'Colorea cada territorio en azul si predominan los hombres o en coral si predominan las mujeres.'
              : `Los tonos más oscuros indican valores más altos en ${metricCfg.label.toLowerCase()}.`,
          steps: [
            {
              icon: MapIcon,
              title: metric === 'sexo' ? 'Ver predominio' : 'Explorar intensidad',
              text:
                metric === 'sexo'
                  ? 'Identifica de un vistazo dónde hay mayoría masculina (azul) o femenina (coral).'
                  : `Identifica las zonas con mayor ${metricCfg.label.toLowerCase()}.`,
            },
            { icon: MousePointerClick, title: 'Bajar a municipio', text: 'Haz clic en cualquier estado para ver el detalle municipal.' },
            { icon: MapPin, title: 'Ver parroquia', text: 'Haz clic en un municipio para inspeccionar sus parroquias.' },
          ],
        }}
        allowSvgExport
        headerRight={
          <div className="segmented-wrap" ref={moreVarsRef}>
            <div className="segmented">
              {PRIMARY_METRICS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={metric === item.key ? 'active' : ''}
                  onClick={() => {
                    setMetric(item.key);
                    setMoreVarsOpen(false);
                  }}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                className={`seg-more-btn${EXTRA_METRIC_SET.has(metric) ? ' active' : ''}`}
                aria-expanded={moreVarsOpen}
                aria-haspopup="menu"
                onClick={() => setMoreVarsOpen((v) => !v)}
              >
                <span>{EXTRA_METRIC_SET.has(metric) ? metricCfg.short : 'Más'}</span>
                <ChevronDown size={12} strokeWidth={2.3} />
              </button>
            </div>
            {moreVarsOpen && (
              <div className="seg-more-menu" role="menu" aria-label="Más variables del mapa">
                {EXTRA_METRIC_GROUPS.map((grp) => (
                  <div key={grp.group} className="seg-more-group">
                    <div className="seg-more-group-lbl">{grp.group}</div>
                    {grp.items.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitem"
                        className={`seg-more-item${metric === item.key ? ' active' : ''}`}
                        onClick={() => {
                          setMetric(item.key);
                          setMoreVarsOpen(false);
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        }
      >
        <ChoroplethMap
          viewBox={viewBox}
          features={features}
          esequibo={!isMunZoom && !isParZoom ? qAdm1.data?.esequibo : undefined}
          contextPaths={qAdm1.data?.context}
          lakePath={qAdm1.data?.lake}
          showContext={!isMunZoom && !isParZoom}
          selectedCode={selectedCode}
          onSelect={onMapSelect}
          formatVal={effectiveCfg.fmt}
          metricLabel={metricCfg.label}
          legendLabel={metric === 'sexo' ? undefined : metricCfg.label}
          customColorFor={
            metric === 'sexo' ? (v) => (v >= 100 ? 'var(--male-color)' : 'var(--female-color)') : undefined
          }
          customLegend={
            metric === 'sexo' ? (
              <>
                <span className="legend-dot"><span className="swatch swatch-male" /> Más Hombres</span>
                <span className="legend-dot"><span className="swatch swatch-female" /> Más Mujeres</span>
              </>
            ) : undefined
          }
          missingNotice={missingNotice}
          levelKey={isParZoom ? `par-${geo.mun}` : isMunZoom ? `mun-${geo.ent}` : 'national'}
          levelDepth={isParZoom ? 2 : isMunZoom ? 1 : 0}
          backLabel={
            geo.par
              ? `Mun. ${meta.munName}`
              : isParZoom
                ? meta.entName
                : isMunZoom
                  ? 'Venezuela'
                  : undefined
          }
          onBack={
            geo.par
              ? () => setGeo({ ent: geo.ent, mun: geo.mun, par: '' })
              : isParZoom
                ? () => setGeo({ ent: geo.ent, mun: '', par: '' })
                : isMunZoom
                  ? resetGeo
                  : undefined
          }
          onReset={geo.ent ? resetGeo : undefined}
        />
      </ChartPanel>

      <ChartPanel
        title={showFicha && territoryProfile ? territoryProfile.title : rankTitle}
        allowPrint
        onCustomDownload={showFicha && territoryProfile ? handleOpenFichaPdf : handleOpenRankingPdf}
        downloadTitle={
          showFicha
            ? 'Previsualizar y descargar Boletín PDF completo'
            : `Previsualizar y descargar lista completa (${rankItems.length} unidades) en PDF`
        }
        info={
          showFicha && territoryProfile
            ? {
                title: territoryProfile.infoTitle,
                badge: territoryProfile.badge,
                visual: {
                  kind: 'legend',
                  items: territoryProfile.hasRef
                    ? [
                        { label: territoryProfile.title, color: 'var(--accent-ink)' },
                        { label: `Promedio ${territoryProfile.refName}`, color: 'var(--ink-primary)' },
                      ]
                    : [{ label: 'Indicadores nacionales', color: 'var(--accent-ink)' }],
                },
                summary: territoryProfile.summary,
                steps: [
                  { icon: ArrowDownWideNarrow, title: 'Resumen clave', text: 'Concentra peso poblacional, edad mediana, sexo e indicadores básicos.' },
                  { icon: MousePointerClick, title: 'Alternar vista', text: 'Usa los íconos superiores para cambiar entre Ficha y Lista.' },
                  { icon: ArrowUpRight, title: 'Profundizar', text: 'Usa los accesos inferiores para abrir Pirámide, Servicios u Hogares.' },
                ],
              }
            : {
                title: 'Ranking territorial',
                badge: `Nivel: ${!geo.ent ? 'Estatal' : !geo.mun ? 'Municipal' : 'Parroquial'}`,
                visual: {
                  kind: 'legend',
                  items: showSexBars
                    ? [
                        { label: 'Hombres', color: 'var(--male-color)' },
                        { label: 'Mujeres', color: 'var(--female-color)' },
                      ]
                    : [{ label: `Barra proporcional (${metricCfg.short})`, color: 'var(--accent-ink)' }],
                },
                summary: showSexBars
                  ? 'Ordena de mayor a menor mostrando en cada barra la división proporcional entre hombres y mujeres.'
                  : `Ordena de mayor a menor según ${metricCfg.label.toLowerCase()} dentro del nivel actual.`,
                steps: [
                  { icon: ArrowDownWideNarrow, title: 'Orden descendente', text: 'Las unidades con mayor valor aparecen primero.' },
                  { icon: MousePointerClick, title: 'Entrar al detalle', text: 'Haz clic en una fila para filtrar todo el dashboard.' },
                  { icon: SlidersHorizontal, title: 'Cambiar métrica', text: 'Usa los botones del mapa para reordenar el ranking.' },
                ],
              }
        }
        extraTools={
          <>
            <button
              type="button"
              className={`tool-icon-btn${rightView === 'ficha' ? ' active' : ''}`}
              aria-pressed={rightView === 'ficha'}
              title="Ver Ficha Territorial"
              aria-label="Ver Ficha Territorial"
              onClick={() => setRightView('ficha')}
            >
              <FileText size={13} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              className={`tool-icon-btn${rightView === 'lista' ? ' active' : ''}`}
              aria-pressed={rightView === 'lista'}
              title="Ver Lista territorial"
              aria-label="Ver Lista territorial"
              onClick={() => setRightView('lista')}
            >
              <List size={13} strokeWidth={2.1} />
            </button>
          </>
        }
        headerRight={
          !showFicha && showSexBars ? (
            <div className="rank-sex-legend" aria-label="Leyenda por sexo">
              <span><span className="swatch swatch-male" /> Hombres</span>
              <span><span className="swatch swatch-female" /> Mujeres</span>
            </div>
          ) : undefined
        }
        className="ranking-panel"
      >
        {showFicha && territoryProfile ? (
          <div className="parish-ficha">
            <div className="stat-ledger no-top cols-3">
              <div className="ledger-item">
                <span className="ledger-lbl">{territoryProfile.stat1Label}</span>
                <span className="ledger-val">
                  {territoryProfile.stat1Val}
                  {territoryProfile.stat1Sub && <span className="parish-of"> {territoryProfile.stat1Sub}</span>}
                </span>
              </div>
              <div className="ledger-item">
                <span className="ledger-lbl">{territoryProfile.stat2Label}</span>
                <span className="ledger-val">{territoryProfile.stat2Val}</span>
              </div>
              <div className="ledger-item">
                <span className="ledger-lbl">Edad Mediana</span>
                <span className="ledger-val">{fmtDec(territoryProfile.dem.edadMediana, 1)} a.</span>
              </div>
            </div>

            <div className="parish-sex-block">
              <div className="hbar-head u-mb-5">
                <span className="parish-sex-lbl">
                  <span className="swatch swatch-male" /> Hombres {fmtPct(safeDiv(territoryProfile.dem.hombres, territoryProfile.dem.total))}
                </span>
                <span className="parish-sex-lbl">
                  Mujeres {fmtPct(safeDiv(territoryProfile.dem.mujeres, territoryProfile.dem.total))} <span className="swatch swatch-female" />
                </span>
              </div>
              <div className="bar-track bar-track-split">
                <div className="bar-fill-male" style={{ width: `${safeDiv(territoryProfile.dem.hombres, territoryProfile.dem.total) * 100}%` }} />
                <div className="bar-fill-female" style={{ width: `${safeDiv(territoryProfile.dem.mujeres, territoryProfile.dem.total) * 100}%` }} />
              </div>
            </div>

            <div className="ficha-tabs" role="tablist" aria-label="Secciones de la ficha territorial">
              {([
                ['resumen', 'Resumen'],
                ['demografia', 'Demog.'],
                ['vivienda', 'Vivienda'],
                ['hogares', 'Hogares y TIC'],
              ] as Array<[FichaTab, string]>).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={fichaTab === k}
                  className={`ficha-tab-btn${fichaTab === k ? ' active' : ''}`}
                  onClick={() => setFichaTab(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {fichaTab === 'resumen' && (
              <div className="ficha-tab-body">
                <div className="ficha-flat-strip cols-3">
                  <div className="ficha-flat-item">
                    <span>Viv. Ocupadas</span>
                    <strong>{fmtPct(territoryProfile.occ[0].pct)}</strong>
                  </div>
                  <div className="ficha-flat-item">
                    <span>Predomina</span>
                    <strong>{territoryProfile.tiposViv[0]?.label} ({fmtPct(territoryProfile.tiposViv[0]?.pct || 0, 0)})</strong>
                  </div>
                  <div className="ficha-flat-item">
                    <span>Prom. Servicios</span>
                    <strong>{fmtPct(territoryProfile.srvPromedio)}</strong>
                  </div>
                </div>
                <div className="parish-ind-list">
                  <div className="parish-ind-title">
                    {territoryProfile.hasRef ? `Indicadores clave vs ${territoryProfile.refName}` : 'Indicadores clave nacionales'}
                  </div>
                  {territoryProfile.indicators.map((ind) => (
                    <div key={ind.label} className="hbar-item">
                      <div className="hbar-head">
                        <span className="hbar-label">{ind.label}</span>
                        <span className="hbar-nums">
                          <strong>{fmtPct(ind.val)}</strong>
                          {ind.ref !== null && (
                            <span className="u-muted-70"> ({territoryProfile.refShort}: {fmtPct(ind.ref)})</span>
                          )}
                        </span>
                      </div>
                      <div className="bar-track bar-track-sm">
                        <div className="bar-fill" style={{ width: `${Math.min(100, ind.val * 100)}%` }} />
                        {ind.ref !== null && (
                          <div
                            className="bar-ref-line"
                            style={{ left: `${Math.min(100, ind.ref * 100)}%` }}
                            title={`Promedio ${territoryProfile.refName}: ${fmtPct(ind.ref)}`}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {fichaTab === 'demografia' && (
              <div className="ficha-tab-body">
                <div className="ficha-flat-strip cols-4">
                  <div className="ficha-flat-item">
                    <span>Masculinidad</span>
                    <strong>{fmtDec(territoryProfile.dem.indiceMasculinidad, 1)} <small>H/100M</small></strong>
                  </div>
                  <div className="ficha-flat-item">
                    <span>Envejecimiento</span>
                    <strong>{fmtDec(territoryProfile.dem.indiceEnvejecimiento, 1)}</strong>
                  </div>
                  <div className="ficha-flat-item">
                    <span>Dependencia</span>
                    <strong>{fmtDec(territoryProfile.dem.razonDependencia, 1)}%</strong>
                  </div>
                  <div className="ficha-flat-item">
                    <span>Mujeres 15–49</span>
                    <strong>{fmtPct(territoryProfile.dem.pctMujeresFertiles)}</strong>
                  </div>
                </div>

                <div className="parish-age-row">
                  <span>0–14: <strong>{fmtPct(territoryProfile.dem.pctJovenes)}</strong></span>
                  <span>15–64: <strong>{fmtPct(territoryProfile.dem.pctAdultos)}</strong></span>
                  <span>65+: <strong>{fmtPct(territoryProfile.dem.pctMayores)}</strong></span>
                  <span>Modal: <strong>{territoryProfile.modalGroup}</strong></span>
                </div>

                <div className="ficha-mini-pyr">
                  <div className="parish-ind-title">Estructura etaria quinquenal</div>
                  {territoryProfile.bands.map((b) => (
                    <div key={b.label} className="mini-pyr-row">
                      <div className="mini-pyr-left" title={`${b.label} · Hombres: ${fmtInt(b.h)} (${fmtPct(safeDiv(b.h, territoryProfile.dem.total))})`}>
                        <div className="mini-pyr-bar male" style={{ width: `${(b.h / territoryProfile.bandMax) * 100}%` }} />
                      </div>
                      <span className="mini-pyr-lbl">{b.label}</span>
                      <div className="mini-pyr-right" title={`${b.label} · Mujeres: ${fmtInt(b.m)} (${fmtPct(safeDiv(b.m, territoryProfile.dem.total))})`}>
                        <div className="mini-pyr-bar female" style={{ width: `${(b.m / territoryProfile.bandMax) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {fichaTab === 'vivienda' && (
              <div className="ficha-tab-body">
                <div>
                  <div className="parish-ind-title u-mb-5">Condición de ocupación ({fmtInt(territoryProfile.vivCur)} viv.)</div>
                  <div className="ficha-stacked-bar">
                    {territoryProfile.occ.map((seg) => (
                      <div
                        key={seg.label}
                        style={{ width: `${seg.pct * 100}%`, background: seg.color }}
                        title={`${seg.label}: ${fmtPct(seg.pct)}`}
                      />
                    ))}
                  </div>
                  <div className="ficha-occ-legend">
                    {territoryProfile.occ.map((seg) => (
                      <span key={seg.label}>
                        <i style={{ background: seg.color }} /> {seg.label} <strong>{fmtPct(seg.pct, 0)}</strong>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="ficha-flat-strip cols-4">
                  {territoryProfile.tiposViv.map((t) => (
                    <div key={t.label} className="ficha-flat-item">
                      <span>{t.label}</span>
                      <strong>{fmtPct(t.pct, 1)}</strong>
                    </div>
                  ))}
                </div>

                <div className="parish-ind-list">
                  <div className="parish-ind-title">
                    {territoryProfile.hasRef ? `Servicios básicos vs ${territoryProfile.refName}` : 'Servicios básicos'}
                  </div>
                  {territoryProfile.servicios.map((ind) => (
                    <div key={ind.label} className="hbar-item">
                      <div className="hbar-head">
                        <span className="hbar-label">{ind.label}</span>
                        <span className="hbar-nums">
                          <strong>{fmtPct(ind.val)}</strong>
                          {ind.ref !== null && (
                            <span className="u-muted-70"> ({territoryProfile.refShort}: {fmtPct(ind.ref)})</span>
                          )}
                        </span>
                      </div>
                      <div className="bar-track bar-track-sm">
                        <div className="bar-fill" style={{ width: `${Math.min(100, ind.val * 100)}%` }} />
                        {ind.ref !== null && (
                          <div
                            className="bar-ref-line"
                            style={{ left: `${Math.min(100, ind.ref * 100)}%` }}
                            title={`Promedio ${territoryProfile.refName}: ${fmtPct(ind.ref)}`}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {fichaTab === 'hogares' && (
              <div className="ficha-tab-body">
                <div className="ficha-flat-strip cols-4">
                  {territoryProfile.tiposHogar.map((th) => (
                    <div key={th.label} className="ficha-flat-item">
                      <span>{th.label}</span>
                      <strong>{fmtPct(th.pct, 0)}</strong>
                    </div>
                  ))}
                </div>

                <div className="ficha-flat-strip cols-2">
                  <div className="ficha-flat-item">
                    <span>Baño exclusivo</span>
                    <strong>{fmtPct(territoryProfile.banoExcl)}</strong>
                  </div>
                  <div className="ficha-flat-item">
                    <span>Cocina exclusiva</span>
                    <strong>{fmtPct(territoryProfile.cocExcl)}</strong>
                  </div>
                </div>

                <div className="parish-ind-list">
                  <div className="parish-ind-title">
                    {territoryProfile.hasRef ? `TIC y Equipamiento vs ${territoryProfile.refName}` : 'TIC y Equipamiento'}
                  </div>
                  <div className="ficha-two-col-bars">
                    {territoryProfile.equip.map((ind) => (
                      <div key={ind.label} className="hbar-item">
                        <div className="hbar-head">
                          <span className="hbar-label">{ind.label}</span>
                          <span className="hbar-nums">
                            <strong>{fmtPct(ind.val)}</strong>
                            {ind.ref !== null && (
                              <span className="u-muted-70"> ({territoryProfile.refShort}: {fmtPct(ind.ref)})</span>
                            )}
                          </span>
                        </div>
                        <div className="bar-track bar-track-sm">
                          <div className="bar-fill" style={{ width: `${Math.min(100, ind.val * 100)}%` }} />
                          {ind.ref !== null && (
                            <div
                              className="bar-ref-line"
                              style={{ left: `${Math.min(100, ind.ref * 100)}%` }}
                              title={`Promedio ${territoryProfile.refName}: ${fmtPct(ind.ref)}`}
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <Link to={`${FICHA_CTA[fichaTab].to}${queryString}`} className="ficha-single-cta">
              <span>{FICHA_CTA[fichaTab].label}</span>
              <ArrowUpRight size={14} strokeWidth={2.2} />
            </Link>
          </div>
        ) : (
          <div className="ranking-scroll-wrap">
            <div className="hbar-list ranking-scroll">
              {rankItems.map((it) => {
                const hasSplit = showSexBars && it.hombres + it.mujeres > 0;
                const sexTot = it.hombres + it.mujeres || 1;
                const totalPct = metric === 'sexo' ? 100 : (it.val / maxRank) * 100;
                const malePct = totalPct * (it.hombres / sexTot);
                const femalePct = totalPct * (it.mujeres / sexTot);
                const tip = hasSplit
                  ? `${it.name}: ${fmtInt(it.val)} · Hombres: ${fmtInt(it.hombres)} (${fmtPct(it.hombres / sexTot)}) · Mujeres: ${fmtInt(it.mujeres)} (${fmtPct(it.mujeres / sexTot)})`
                  : `${it.name}: ${metricCfg.fmt(it.val)}`;

                return (
                  <button
                    key={it.id}
                    type="button"
                    className={`rank-row${it.active ? ' active' : ''}`}
                    title={tip}
                    onClick={it.onClick}
                  >
                    <div className="hbar-head u-mb-5">
                      <span className="hbar-label">
                        {it.name} <span className="code-tag">{it.sub}</span>
                        {it.noPoly && <span className="code-tag">Sin polígono</span>}
                      </span>
                      <span className="hbar-nums">
                        <strong>{metricCfg.fmt(it.val)}</strong>
                      </span>
                    </div>
                    {hasSplit ? (
                      <div className="bar-track bar-track-split">
                        <div className="bar-fill-male" style={{ width: `${malePct}%` }} />
                        <div className="bar-fill-female" style={{ width: `${femalePct}%` }} />
                      </div>
                    ) : (
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${totalPct}%` }} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </ChartPanel>

      <FichaPdfModal payload={pdfPayload} onClose={() => setPdfPayload(null)} />
    </div>
  );
}
