import './panorama.css';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  FileText,
  History,
  List,
  Map as MapIcon,
  MapPin,
  MousePointerClick,
  SlidersHorizontal,
} from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import {
  BumpChart,
  divergingColorFor,
  SlopegraphChart,
  type BumpSeries,
  type SlopeItem,
} from '../../components/charts/IntercensalCharts';
import { ChoroplethMap } from '../../components/charts/SvgCharts';
import type { CensusTableKey, CensusYear } from '../../config/env';
import { useCensusCatalog, useCensusTable, useGeoAdmin1, useGeoAdmin2, useGeoAdmin3, useMultiCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams, useShowHistoricalCensuses } from '../../hooks/useGeoParams';
import { PdfPreviewModal, type PdfPreviewPayload } from '../../pdf/shared/PdfPreviewModal';
import { getTerritoryMeta, groupRowsByKey, num, sumColumns } from '../../services/data/aggregator';
import { sortEditionsChrono } from '../../services/data/intercensal';
import type { GeoRowBase } from '../../services/data/types';
import { MetricSelector } from './components/MetricSelector';
import { RankingList } from './components/RankingList';
import { TerritoryFicha } from './components/TerritoryFicha';
import { buildFichaPdfPayload, buildRankingPdfPayload, type RankItem } from './logic/buildPdfPayloads';
import { buildTerritoryProfile } from './logic/buildTerritoryProfile';
import { METRICS_MAP, type MetricKey } from './logic/metricsConfig';

export default function PanoramaPage() {
  const { geo, setGeo, resetGeo, queryString, censusMeta } = useGeoParams();
  const [showHistorical] = useShowHistoricalCensuses();
  const editions = useCensusCatalog();
  const chronoYears = useMemo(() => sortEditionsChrono(editions).map((e) => e.year), [editions]);
  const [metric, setMetric] = useState<MetricKey>('pob');
  const [rightView, setRightView] = useState<'lista' | 'ficha'>(() => (geo.par ? 'ficha' : 'lista'));
  const [panMode, setPanMode] = useState<'actual' | 'cambio'>('actual');
  const [changeYearA, setChangeYearA] = useState<CensusYear>(() => chronoYears[Math.max(0, chronoYears.length - 2)] || '2011');
  const [changeYearB, setChangeYearB] = useState<CensusYear>(() => chronoYears[chronoYears.length - 1] || '2024');
  const [changeRightViz, setChangeRightViz] = useState<'slope' | 'bump' | 'lista'>('slope');
  const [pdfPayload, setPdfPayload] = useState<PdfPreviewPayload | null>(null);

  useEffect(() => {
    setRightView(geo.par ? 'ficha' : 'lista');
  }, [geo.par]);

  const activeTableKey: CensusTableKey =
    metric === 'pob'
      ? 'territorio'
      : metric === 'sexo' || metric === 'edad_med' || metric === 'envejec'
        ? 'demografia'
        : metric === 'alfa15' || metric === 'univ'
          ? 'educacion'
          : metric.startsWith('viv_')
            ? 'viviendaFisica'
            : metric === 'internet'
              ? 'hogaresEquipamiento'
              : 'viviendaServicios';

  const canCompareCensuses = showHistorical && chronoYears.length >= 2;
  const isChangeMode = canCompareCensuses && panMode === 'cambio';
  const qMultiTer = useMultiCensusTable('territorio', chronoYears, isChangeMode);
  const qMultiMetric = useMultiCensusTable(activeTableKey, chronoYears, isChangeMode);

  const qTer = useCensusTable('territorio');
  const terReady = Boolean(qTer.data);
  const qDem = useCensusTable('demografia', terReady);
  const qEdu = useCensusTable('educacion', terReady || metric === 'alfa15' || metric === 'univ');
  const qViv = useCensusTable('viviendaFisica', terReady || metric.startsWith('viv_'));
  const qEst = useCensusTable('hogaresEstructura', terReady || rightView === 'ficha');
  const qEq = useCensusTable('hogaresEquipamiento', terReady || metric === 'internet');
  const qSrv = useCensusTable(
    'viviendaServicios',
    terReady || metric === 'agua' || metric === 'elec' || metric === 'gas' || metric === 'srv_prom'
  );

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

  const metricCfg = METRICS_MAP[metric];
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

  const multiTerByYearCode = useMemo(() => {
    const out: Record<CensusYear, Map<string, GeoRowBase[]>> = {};
    if (!isChangeMode) return out;
    for (const y of chronoYears) out[y] = groupRowsByKey(qMultiTer.dataByYear[y] || [], levelKeyField);
    return out;
  }, [isChangeMode, chronoYears, qMultiTer.dataByYear, levelKeyField]);

  const multiMetricByYearCode = useMemo(() => {
    const out: Record<CensusYear, Map<string, GeoRowBase[]>> = {};
    if (!isChangeMode) return out;
    for (const y of chronoYears) out[y] = groupRowsByKey(qMultiMetric.dataByYear[y] || [], levelKeyField);
    return out;
  }, [isChangeMode, chronoYears, qMultiMetric.dataByYear, levelKeyField]);

  const showFicha = rightView === 'ficha';
  const meta = useMemo(() => getTerritoryMeta(terRows, geo), [terRows, geo]);

  const territoryProfile = useMemo(() => {
    if (!showFicha || !terRows.length) return null;
    return buildTerritoryProfile({
      geo,
      meta,
      terRows,
      demRows,
      eduRows: qEdu.data || [],
      vivRows: qViv.data || [],
      srvRows: qSrv.data || [],
      estRows: qEst.data || [],
      eqRows: qEq.data || [],
    });
  }, [showFicha, geo, meta, terRows, demRows, qEdu.data, qViv.data, qSrv.data, qEst.data, qEq.data]);

  if (qTer.isLoading || qAdm1.isLoading) return <PageLoading />;
  if (qTer.error) return <PageError message={(qTer.error as Error).message} onRetry={() => qTer.refetch()} />;
  if (activeTable.error) return <PageError message={(activeTable.error as Error).message} onRetry={() => activeTable.refetch()} />;

  const effectiveCfg = isMetricReady ? metricCfg : { label: 'Cargando...', short: metricCfg.short, fmt: () => '—', calc: () => 0 };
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

  const rawChangeA = chronoYears.includes(changeYearA) ? changeYearA : chronoYears[Math.max(0, chronoYears.length - 2)] || '2011';
  const rawChangeB = chronoYears.includes(changeYearB) ? changeYearB : chronoYears[chronoYears.length - 1] || '2024';
  const [effChangeYearA, effChangeYearB] =
    Number(rawChangeA) <= Number(rawChangeB) ? [rawChangeA, rawChangeB] : [rawChangeB, rawChangeA];

  const mapTitle = isChangeMode
    ? `${mapBaseTitle} / Cambio ${metricCfg.short} (${effChangeYearA} → ${effChangeYearB})`
    : `${mapBaseTitle} / ${metricCfg.short}`;

  // Intercensal change calculations (only active in Cambio mode)
  const isPctMetric = !['pob', 'sexo', 'edad_med', 'envejec'].includes(metric);
  const formatDeltaVal = (d: number) => {
    const sign = d >= 0 ? '+' : '';
    if (metric === 'pob') return `${sign}${d.toFixed(1)}%`;
    if (isPctMetric) return `${sign}${d.toFixed(1)} pp`;
    return `${sign}${d.toFixed(1)}`;
  };

  const calcSafeMetricForYear = (y: CensusYear, cod: string): number | null => {
    const tSub = multiTerByYearCode[y]?.get(cod) || [];
    if (num(sumColumns(tSub), 'total_personas') <= 0) return null;
    const mSub = multiMetricByYearCode[y]?.get(cod) || [];
    if (mSub.length === 0) return null;
    if (metric === 'gas') {
      const s = sumColumns(mSub);
      if (num(s, 'gas_directo_si') + num(s, 'gas_directo_no') <= 0) return null;
    }
    return metricCfg.calc(mSub);
  };

  const changeFeatures = isChangeMode
    ? features.map((f) => {
        const vA = calcSafeMetricForYear(effChangeYearA, f.cod);
        const vB = calcSafeMetricForYear(effChangeYearB, f.cod);
        if (vA === null || vB === null || (metric === 'pob' && vA <= 0)) {
          return { ...f, val: 0, hasData: false };
        }
        const delta = metric === 'pob' ? ((vB - vA) / vA) * 100 : isPctMetric ? (vB - vA) * 100 : vB - vA;
        return { ...f, val: delta, hasData: true };
      })
    : features;

  const maxAbsChange = isChangeMode
    ? Math.max(1, ...changeFeatures.filter((f) => f.hasData).map((f) => Math.abs(f.val)))
    : 1;

  let rankTitle = 'Entidades Federales';
  let rankItems: RankItem[] = [];
  let missingGeoCount = 0;
  const showSexBars = metric === 'pob' || metric === 'sexo';

  if (!geo.ent) {
    rankItems = Array.from(terByCode.entries()).map(([cod, tSub]) => {
      const mSub = metricByCode.get(cod) || [];
      const dSums = sumColumns(demByCode.get(cod) || []);
      return {
        id: cod,
        name: tSub[0]?.entidad || cod,
        sub: `${tSub.length} parroquias`,
        val: metricCfg.calc(mSub),
        hombres: num(dSums, 'hombres'),
        mujeres: num(dSums, 'mujeres'),
        onClick: () => setGeo({ ent: cod, mun: '', par: '' }),
        active: false,
      };
    });
  } else if (!geo.mun) {
    rankTitle = `Municipios de ${meta.entName}`;
    const entRows = terRows.filter((r) => r.cod_entidad === geo.ent);
    const muns = [...new Map(entRows.map((r) => [r.cod_municipio, r.municipio])).entries()];
    rankItems = muns.map(([cod, name]) => {
      const mSub = metricByCode.get(cod) || [];
      const dSums = sumColumns(demByCode.get(cod) || []);
      return {
        id: cod,
        name,
        sub: `${(terByCode.get(cod) || []).length} parr.`,
        val: metricCfg.calc(mSub),
        hombres: num(dSums, 'hombres'),
        mujeres: num(dSums, 'mujeres'),
        onClick: () => setGeo({ mun: cod, par: '' }),
        active: false,
      };
    });
  } else {
    rankTitle = `Parroquias de ${meta.munName}`;
    const geoParSet = new Set((qAdm3.data?.data[geo.mun] || []).map((f) => f.cod));
    const pars = terRows.filter((r) => r.cod_municipio === geo.mun);
    rankItems = pars.map((p) => {
      const mSub = metricByCode.get(p.cod_parroquia) || [];
      const dSums = sumColumns(demByCode.get(p.cod_parroquia) || []);
      const pob = Number(p.total_personas || 0);
      const noPoly = geoParSet.size > 0 && !geoParSet.has(p.cod_parroquia);
      if (noPoly && pob > 0) missingGeoCount += 1;
      return {
        id: p.cod_parroquia,
        name: p.parroquia || 'Sin nombre',
        sub: p.cod_parroquia,
        noPoly: noPoly && pob > 0,
        val: metricCfg.calc(mSub),
        hombres: num(dSums, 'hombres'),
        mujeres: num(dSums, 'mujeres'),
        onClick: () => setGeo({ par: p.cod_parroquia }),
        active: geo.par === p.cod_parroquia,
      };
    });
  }

  rankItems.sort((a, b) => b.val - a.val);
  const maxRank = Math.max(...rankItems.map((i) => i.val), 0.0001);

  const slopeItems: SlopeItem[] = isChangeMode && changeRightViz === 'slope'
    ? rankItems
        .map((item) => {
          const vA = calcSafeMetricForYear(effChangeYearA, item.id);
          const vB = calcSafeMetricForYear(effChangeYearB, item.id);
          if (vA === null || vB === null) return null;
          return { cod: item.id, name: item.name, vA, vB };
        })
        .filter((x): x is SlopeItem => Boolean(x))
        .slice(0, 8)
    : [];

  const bumpSeries: BumpSeries[] = isChangeMode && changeRightViz === 'bump'
    ? (() => {
        const topIds = rankItems.slice(0, 10);
        const rankByYear = new Map<CensusYear, Map<string, { rank: number; val: number }>>();
        for (const y of chronoYears) {
          const scored = rankItems
            .map((item) => ({ id: item.id, val: calcSafeMetricForYear(y, item.id) }))
            .filter((x): x is { id: string; val: number } => x.val !== null)
            .sort((a, b) => b.val - a.val);
          const m = new Map<string, { rank: number; val: number }>();
          scored.forEach((s, idx) => m.set(s.id, { rank: idx + 1, val: s.val }));
          rankByYear.set(y, m);
        }
        return topIds.map((item) => ({
          cod: item.id,
          name: item.name,
          ranks: chronoYears.map((y) => {
            const entry = rankByYear.get(y)?.get(item.id);
            return {
              year: y,
              rank: entry?.rank ?? null,
              valLabel: entry ? metricCfg.fmt(entry.val) : 'N/D',
            };
          }),
        }));
      })()
    : [];

  const changeRankItems: RankItem[] = isChangeMode
    ? (() => {
        const byCod = new Map(changeFeatures.map((f) => [f.cod, f]));
        return rankItems
          .map((item) => {
            const cf = byCod.get(item.id);
            return {
              ...item,
              val: cf && cf.hasData ? cf.val : Number.NEGATIVE_INFINITY,
            };
          })
          .filter((item) => Number.isFinite(item.val))
          .sort((a, b) => b.val - a.val);
      })()
    : rankItems;
  const missingNotice =
    geo.mun && missingGeoCount > 0
      ? `${missingGeoCount} ${missingGeoCount === 1 ? 'parroquia sin polígono' : 'parroquias sin polígono'} · ver lista →`
      : undefined;

  const handleOpenFichaPdf = () => {
    if (!territoryProfile) return;
    setPdfPayload({
      kind: 'ficha',
      data: buildFichaPdfPayload({
        geo,
        meta,
        profile: territoryProfile,
        adm1: qAdm1.data,
        adm2: qAdm2.data,
        adm3: qAdm3.data,
        eduRows: qEdu.data || [],
        vivRows: qViv.data || [],
        estRows: qEst.data || [],
        eqRows: qEq.data || [],
      }),
    });
  };

  const handleOpenRankingPdf = () => {
    setPdfPayload({
      kind: 'ranking',
      data: buildRankingPdfPayload({
        geo,
        meta,
        rankTitle,
        metric,
        metricCfg,
        showSexBars,
        rankItems,
        maxRank,
      }),
    });
  };

  return (
    <div className="grid-asymmetric grid-panorama">
      <ChartPanel
        className="map-panel"
        title={mapTitle}
        info={
          isChangeMode
            ? {
                title: 'Mapa de Cambio Intercensal',
                badge: `${effChangeYearA} → ${effChangeYearB}`,
                visual: {
                  kind: 'gradient',
                  colors: [
                    'var(--map-div-n2)',
                    'var(--map-div-n1)',
                    'var(--map-div-0)',
                    'var(--map-div-p1)',
                    'var(--map-div-p2)',
                  ],
                  minLabel: 'Contracción',
                  maxLabel: 'Crecimiento',
                },
                summary: `Muestra la variación de ${metricCfg.label.toLowerCase()} entre ${effChangeYearA} y ${effChangeYearB}. Los tonos grises indican territorios sin registro histórico.`,
                steps: [
                  { icon: History, title: 'Escala divergente', text: 'Verde señala crecimiento/avance; terracota señala contracción/retroceso.' },
                  { icon: MousePointerClick, title: 'Zoom territorial', text: 'Haz clic en cualquier entidad o municipio para ver el cambio en su interior.' },
                ],
              }
            : {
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
              }
        }
        allowSvgExport
        headerRight={
          <div className="pan-map-controls">
            <MetricSelector metric={metric} onChange={setMetric} />
            {canCompareCensuses && (
              <div className="segmented" role="tablist" aria-label="Modo del mapa">
                <button
                  type="button"
                  className={!isChangeMode ? 'active' : ''}
                  onClick={() => setPanMode('actual')}
                >
                  Cifra
                </button>
                <button
                  type="button"
                  className={isChangeMode ? 'active' : ''}
                  onClick={() => setPanMode('cambio')}
                >
                  <History size={12} /> Cambio
                </button>
              </div>
            )}
          </div>
        }
      >
        {isChangeMode && (
          <div className="pan-change-bar">
            <span>Período intercensal:</span>
            <select
              aria-label="Censo base en Panorama"
              value={effChangeYearA}
              onChange={(e) => setChangeYearA(e.target.value)}
            >
              {chronoYears.map((y) => (
                <option key={y} value={y} disabled={Number(y) >= Number(effChangeYearB)}>
                  {y}
                </option>
              ))}
            </select>
            <span>→</span>
            <select
              aria-label="Censo final en Panorama"
              value={effChangeYearB}
              onChange={(e) => setChangeYearB(e.target.value)}
            >
              {chronoYears.map((y) => (
                <option key={y} value={y} disabled={Number(y) <= Number(effChangeYearA)}>
                  {y}
                </option>
              ))}
            </select>
            {(qMultiTer.isAnyLoading || qMultiMetric.isAnyLoading) && <span className="sync-pill">Sincronizando censos…</span>}
          </div>
        )}
        <ChoroplethMap
          viewBox={viewBox}
          features={isChangeMode ? changeFeatures : features}
          esequibo={!isMunZoom && !isParZoom ? qAdm1.data?.esequibo : undefined}
          contextPaths={qAdm1.data?.context}
          lakePath={qAdm1.data?.lake}
          showContext={!isMunZoom && !isParZoom}
          selectedCode={selectedCode}
          onSelect={onMapSelect}
          formatVal={isChangeMode ? formatDeltaVal : effectiveCfg.fmt}
          metricLabel={isChangeMode ? `Cambio ${metricCfg.short} (${effChangeYearA}→${effChangeYearB})` : metricCfg.label}
          legendLabel={isChangeMode || metric === 'sexo' ? undefined : metricCfg.label}
          customColorFor={
            isChangeMode
              ? (v) => divergingColorFor(v, maxAbsChange)
              : metric === 'sexo'
                ? (v) => (v >= 100 ? 'var(--male-color)' : 'var(--female-color)')
                : undefined
          }
          customLegend={
            isChangeMode ? (
              <>
                <span>Contracción</span>
                <div className="legend-swatches">
                  <span className="map-div-swatch-n2" />
                  <span className="map-div-swatch-n1" />
                  <span className="map-div-swatch-0" />
                  <span className="map-div-swatch-p1" />
                  <span className="map-div-swatch-p2" />
                </div>
                <span>Crecimiento</span>
              </>
            ) : metric === 'sexo' ? (
              <>
                <span className="legend-dot"><span className="swatch swatch-male" /> Más Hombres</span>
                <span className="legend-dot"><span className="swatch swatch-female" /> Más Mujeres</span>
              </>
            ) : undefined
          }
          missingNotice={missingNotice}
          levelKey={isParZoom ? `par-${geo.mun}` : isMunZoom ? `mun-${geo.ent}` : 'national'}
          levelDepth={isParZoom ? 2 : isMunZoom ? 1 : 0}
          backLabel={geo.par ? `Mun. ${meta.munName}` : isParZoom ? meta.entName : isMunZoom ? 'Venezuela' : undefined}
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
        title={
          isChangeMode
            ? `Evolución · ${rankTitle}`
            : showFicha && territoryProfile
              ? territoryProfile.title
              : rankTitle
        }
        description={
          isChangeMode
            ? `${metricCfg.short}: ${effChangeYearA} → ${effChangeYearB}`
            : showFicha && territoryProfile
              ? territoryProfile.hasRef
                ? `Perfil territorial comparado con el promedio de ${territoryProfile.refName}`
                : `Perfil general de Venezuela · ${censusMeta.fullLabel}`
              : undefined
        }
        allowPrint={!isChangeMode}
        allowSvgExport={isChangeMode && changeRightViz !== 'lista'}
        onCustomDownload={!isChangeMode ? (showFicha && territoryProfile ? handleOpenFichaPdf : handleOpenRankingPdf) : undefined}
        downloadTitle={
          showFicha
            ? 'Previsualizar y descargar Boletín PDF completo'
            : `Previsualizar y descargar lista completa (${rankItems.length} unidades) en PDF`
        }
        info={
          isChangeMode
            ? {
                title: changeRightViz === 'slope' ? 'Slopegraph Intercensal' : changeRightViz === 'bump' ? 'Bump Chart de Ranking' : 'Lista de Variación (Δ)',
                badge: `${effChangeYearA} → ${effChangeYearB}`,
                summary:
                  changeRightViz === 'slope'
                    ? 'Conecta el valor inicial y final de los 8 territorios principales para visualizar aceleraciones y cruces.'
                    : changeRightViz === 'bump'
                      ? 'Muestra cómo cambiaron de posición en el ranking los territorios a través de todos los censos.'
                      : 'Ordena los territorios del mayor crecimiento al mayor retroceso en el período seleccionado.',
                steps: [
                  { icon: MousePointerClick, title: 'Interactuar', text: 'Pasa el cursor para resaltar un territorio o haz clic para hacer zoom en el mapa.' },
                ],
              }
            : showFicha && territoryProfile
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
                  { icon: FileText, title: 'Ver Ficha Territorial', text: 'Pulsa el ícono de documento arriba para abrir el perfil completo y descargarlo en PDF.' },
                  { icon: SlidersHorizontal, title: 'Cambiar métrica', text: 'Usa los botones del mapa para reordenar el ranking.' },
                ],
              }
        }
        extraTools={
          !isChangeMode ? (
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
          ) : undefined
        }
        headerRight={
          isChangeMode ? (
            <div className="segmented" role="tablist" aria-label="Vista de cambio">
              <button
                type="button"
                className={changeRightViz === 'slope' ? 'active' : ''}
                onClick={() => setChangeRightViz('slope')}
              >
                Slopegraph
              </button>
              <button
                type="button"
                className={changeRightViz === 'bump' ? 'active' : ''}
                onClick={() => setChangeRightViz('bump')}
              >
                Bump Chart
              </button>
              <button
                type="button"
                className={changeRightViz === 'lista' ? 'active' : ''}
                onClick={() => setChangeRightViz('lista')}
              >
                Lista Δ
              </button>
            </div>
          ) : !showFicha && showSexBars ? (
            <div className="rank-sex-legend" aria-label="Leyenda por sexo">
              <span><span className="swatch swatch-male" /> Hombres</span>
              <span><span className="swatch swatch-female" /> Mujeres</span>
            </div>
          ) : undefined
        }
        className="ranking-panel"
      >
        {isChangeMode ? (
          changeRightViz === 'slope' ? (
            <SlopegraphChart
              items={slopeItems}
              labelA={`Censo ${effChangeYearA}`}
              labelB={`Censo ${effChangeYearB}`}
              formatVal={metricCfg.fmt}
              selectedCode={selectedCode}
              onSelect={onMapSelect}
            />
          ) : changeRightViz === 'bump' ? (
            <BumpChart
              years={chronoYears}
              series={bumpSeries}
              selectedCode={selectedCode}
              onSelect={onMapSelect}
            />
          ) : (
            <div className="ranking-scroll-wrap">
              <div className="ranking-scroll">
                {changeRankItems.map((it) => (
                  <button key={it.id} type="button" className="rank-row" onClick={it.onClick}>
                    <div className="rank-row-head">
                      <span className="rank-name">{it.name}</span>
                      <span className={`rank-val mono ${it.val >= 0 ? 'rank-delta-pos' : 'rank-delta-neg'}`}>
                        {formatDeltaVal(it.val)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )
        ) : showFicha && territoryProfile ? (
          <TerritoryFicha key={`${geo.ent}-${geo.mun}-${geo.par}`} profile={territoryProfile} queryString={queryString} />
        ) : (
          <RankingList
            items={rankItems}
            metric={metric}
            metricCfg={metricCfg}
            showSexBars={showSexBars}
            maxRank={maxRank}
          />
        )}
      </ChartPanel>

      <PdfPreviewModal payload={pdfPayload} onClose={() => setPdfPayload(null)} />
    </div>
  );
}
