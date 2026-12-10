import { memo, useCallback, useMemo, useState } from 'react';
import { Columns2, History, MousePointerClick } from 'lucide-react';
import { ChartPanel, PageLoading } from '../../../components/charts/ChartPanel';
import {
  BumpChart,
  divergingColorFor,
  SlopegraphChart,
  type BumpSeries,
  type SlopeItem,
} from '../../../components/charts/IntercensalCharts';
import { ChoroplethMap } from '../../../components/charts/SvgCharts';
import type { CensusTableKey, CensusYear } from '../../../config/env';
import { useGeoAdmin1, useGeoAdmin2, useGeoAdmin3, useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { getTerritoryMeta, groupRowsByKey, num, sumColumns } from '../../../services/data/aggregator';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { MetricSelector } from '../../panorama/components/MetricSelector';
import { METRICS_MAP, type MetricKey } from '../../panorama/logic/metricsConfig';
import { getDefaultYearPair, PeriodPills, type YearPair } from './PeriodPills';

const EMPTY: GeoRowBase[] = [];

interface MapaCambioTabProps {
  geo: GeoFilter;
  onChangeGeo: (next: GeoFilter) => void;
  allYears: readonly CensusYear[];
  terByYear: Record<CensusYear, GeoRowBase[]>;
}

export const MapaCambioTab = memo(function MapaCambioTab({
  geo,
  onChangeGeo,
  allYears,
  terByYear,
}: MapaCambioTabProps) {
  const [mapMode, setMapMode] = useState<'cambio' | 'dual'>('cambio');
  const [metric, setMetric] = useState<MetricKey>('pob');
  const [pair, setPair] = useState<YearPair>(() => getDefaultYearPair(allYears));
  const [dualYearL, setDualYearL] = useState<CensusYear>(() => allYears[0] || '2001');
  const [dualYearR, setDualYearR] = useState<CensusYear>(() => allYears[allYears.length - 1] || '2024');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [rightViz, setRightViz] = useState<'slope' | 'bump' | 'lista'>('slope');

  const yearA = pair.a;
  const yearB = pair.b;
  const latestYear = allYears[allYears.length - 1] || '2024';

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

  const qMultiMetric = useMultiCensusTable(activeTableKey, allYears, activeTableKey !== 'territorio');
  const qAdm1 = useGeoAdmin1();
  const qAdm2 = useGeoAdmin2(Boolean(geo.ent));
  const qAdm3 = useGeoAdmin3(Boolean(geo.mun));

  const metricByYear = activeTableKey === 'territorio' ? terByYear : qMultiMetric.dataByYear;
  const metricCfg = METRICS_MAP[metric];
  const isPctMetric = !['pob', 'sexo', 'edad_med', 'envejec'].includes(metric);

  const levelKeyField: 'cod_entidad' | 'cod_municipio' | 'cod_parroquia' = geo.mun
    ? 'cod_parroquia'
    : geo.ent
      ? 'cod_municipio'
      : 'cod_entidad';

  const terRefRows = terByYear[latestYear]?.length ? terByYear[latestYear] : EMPTY;
  const meta = useMemo(() => getTerritoryMeta(terRefRows, geo), [terRefRows, geo]);

  const terByYearCode = useMemo(() => {
    const out: Record<CensusYear, Map<string, GeoRowBase[]>> = {};
    for (const y of allYears) out[y] = groupRowsByKey(terByYear[y] || EMPTY, levelKeyField);
    return out;
  }, [allYears, terByYear, levelKeyField]);

  const metricByYearCode = useMemo(() => {
    const out: Record<CensusYear, Map<string, GeoRowBase[]>> = {};
    for (const y of allYears) out[y] = groupRowsByKey(metricByYear[y] || EMPTY, levelKeyField);
    return out;
  }, [allYears, metricByYear, levelKeyField]);

  const calcSafeMetricForYear = useCallback(
    (y: CensusYear, cod: string): number | null => {
      const tSub = terByYearCode[y]?.get(cod) || EMPTY;
      if (num(sumColumns(tSub), 'total_personas') <= 0) return null;
      const mSub = metricByYearCode[y]?.get(cod) || EMPTY;
      if (mSub.length === 0) return null;
      if (metric === 'gas') {
        const s = sumColumns(mSub);
        if (num(s, 'gas_directo_si') + num(s, 'gas_directo_no') <= 0) return null;
      }
      return metricCfg.calc(mSub);
    },
    [terByYearCode, metricByYearCode, metric, metricCfg]
  );

  const formatDeltaVal = useCallback(
    (d: number) => {
      const sign = d >= 0 ? '+' : '';
      if (metric === 'pob') return `${sign}${d.toFixed(1)}%`;
      if (isPctMetric) return `${sign}${d.toFixed(1)} pp`;
      return `${sign}${d.toFixed(1)}`;
    },
    [metric, isPctMetric]
  );

  const isParZoom = Boolean(geo.mun && qAdm3.data?.data[geo.mun]);
  const isMunZoom = !isParZoom && Boolean(geo.ent && qAdm2.data?.data[geo.ent]);

  const handleSelectGeo = useCallback(
    (cod: string) => {
      if (isParZoom) onChangeGeo({ ...geo, par: cod });
      else if (isMunZoom) onChangeGeo({ ent: geo.ent, mun: cod, par: '' });
      else onChangeGeo({ ent: cod, mun: '', par: '' });
    },
    [isParZoom, isMunZoom, geo, onChangeGeo]
  );

  const rawFeats = useMemo(
    () =>
      isParZoom && qAdm3.data
        ? qAdm3.data.data[geo.mun] || []
        : isMunZoom && qAdm2.data
          ? qAdm2.data.data[geo.ent] || []
          : qAdm1.data?.data || [],
    [isParZoom, isMunZoom, qAdm1.data, qAdm2.data, qAdm3.data, geo.ent, geo.mun]
  );

  const viewBox =
    isParZoom && qAdm3.data
      ? qAdm3.data.viewBox
      : isMunZoom && qAdm2.data
        ? qAdm2.data.viewBox
        : qAdm1.data?.viewBox || '0 0 720 580';

  const mapBaseTitle = isParZoom
    ? `Mun. ${meta.munName}`
    : isMunZoom
      ? meta.entName
      : 'Venezuela';

  // Features for Cambio (Δ) mode
  const { deltaFeatures, maxAbsChange } = useMemo(() => {
    if (mapMode !== 'cambio') return { deltaFeatures: [], maxAbsChange: 1 };
    const computed = rawFeats.map((f) => {
      const vA = calcSafeMetricForYear(yearA, f.cod);
      const vB = calcSafeMetricForYear(yearB, f.cod);
      const pob = num(sumColumns(terByYearCode[yearB]?.get(f.cod) || EMPTY), 'total_personas');
      if (vA === null || vB === null || (metric === 'pob' && vA <= 0)) {
        return { ...f, val: 0, pob, hasData: false };
      }
      const delta = metric === 'pob' ? ((vB - vA) / vA) * 100 : isPctMetric ? (vB - vA) * 100 : vB - vA;
      return { ...f, val: delta, pob, hasData: true };
    });
    const maxAbs = Math.max(1, ...computed.filter((f) => f.hasData).map((f) => Math.abs(f.val)));
    return { deltaFeatures: computed, maxAbsChange: maxAbs };
  }, [mapMode, rawFeats, calcSafeMetricForYear, yearA, yearB, terByYearCode, metric, isPctMetric]);

  // Features + shared color scale for 2 Mapas (Año L vs Año R) mode
  const { dualFeatsL, dualFeatsR, sharedMin, sharedMax } = useMemo(() => {
    if (mapMode !== 'dual') return { dualFeatsL: [], dualFeatsR: [], sharedMin: 0, sharedMax: 1 };
    const buildForYear = (y: CensusYear) =>
      rawFeats.map((f) => {
        const v = calcSafeMetricForYear(y, f.cod);
        const pob = num(sumColumns(terByYearCode[y]?.get(f.cod) || EMPTY), 'total_personas');
        if (v === null) return { ...f, val: 0, pob, hasData: false };
        return { ...f, val: v, pob, hasData: true };
      });
    const fL = buildForYear(dualYearL);
    const fR = buildForYear(dualYearR);
    const allValid = [...fL, ...fR].filter((f) => f.hasData).map((f) => f.val);
    const minV = allValid.length ? Math.min(...allValid) : 0;
    const maxV = allValid.length ? Math.max(...allValid) : 1;
    return { dualFeatsL: fL, dualFeatsR: fR, sharedMin: minV, sharedMax: maxV };
  }, [mapMode, rawFeats, calcSafeMetricForYear, dualYearL, dualYearR, terByYearCode]);

  const isSexoMetric = metric === 'sexo';

  const dualColorFor = useCallback(
    (v: number) => {
      if (isSexoMetric) return v >= 100 ? 'var(--male-color)' : 'var(--female-color)';
      const ratio = sharedMax === sharedMin ? 0.5 : (v - sharedMin) / (sharedMax - sharedMin);
      const clamped = Math.max(0, Math.min(1, ratio));
      return `var(--map-${Math.min(4, Math.floor(clamped * 5))})`;
    },
    [isSexoMetric, sharedMin, sharedMax]
  );

  // Live hover comparison summary in Dual mode
  const dualHoverSummary = useMemo(() => {
    if (mapMode !== 'dual' || !hoveredCode) return null;
    const fL = dualFeatsL.find((f) => f.cod === hoveredCode);
    const fR = dualFeatsR.find((f) => f.cod === hoveredCode);
    if (!fL && !fR) return null;
    const name = fR?.name || fL?.name || hoveredCode;
    const txtL = fL?.hasData ? metricCfg.fmt(fL.val) : 'N/D';
    const txtR = fR?.hasData ? metricCfg.fmt(fR.val) : 'N/D';
    return { name, txtL, txtR };
  }, [mapMode, hoveredCode, dualFeatsL, dualFeatsR, metricCfg]);

  // Right panel data for Cambio (Δ) mode
  const { rankTitle, slopeItems, bumpSeries, deltaList } = useMemo(() => {
    if (mapMode !== 'cambio') return { rankTitle: '', slopeItems: [], bumpSeries: [], deltaList: [] };

    let title = 'Entidades Federales';
    const units: Array<{ id: string; name: string; valB: number }> = [];

    if (!geo.ent) {
      for (const [cod, rows] of terByYearCode[yearB]?.entries() || []) {
        const vB = calcSafeMetricForYear(yearB, cod);
        units.push({ id: cod, name: rows[0]?.entidad || cod, valB: vB ?? -Infinity });
      }
    } else if (!geo.mun) {
      title = `Municipios de ${meta.entName}`;
      const entRows = terRefRows.filter((r) => r.cod_entidad === geo.ent);
      const muns = [...new Map(entRows.map((r) => [r.cod_municipio, r.municipio])).entries()];
      for (const [cod, name] of muns) {
        const vB = calcSafeMetricForYear(yearB, cod);
        units.push({ id: cod, name, valB: vB ?? -Infinity });
      }
    } else {
      title = `Parroquias de ${meta.munName}`;
      const pars = terRefRows.filter((r) => r.cod_municipio === geo.mun);
      for (const p of pars) {
        const vB = calcSafeMetricForYear(yearB, p.cod_parroquia);
        units.push({ id: p.cod_parroquia, name: p.parroquia || 'Sin nombre', valB: vB ?? -Infinity });
      }
    }

    units.sort((a, b) => b.valB - a.valB);

    const slopes: SlopeItem[] =
      rightViz === 'slope'
        ? units
            .map((u) => {
              const vA = calcSafeMetricForYear(yearA, u.id);
              const vB = calcSafeMetricForYear(yearB, u.id);
              if (vA === null || vB === null) return null;
              return { cod: u.id, name: u.name, vA, vB };
            })
            .filter((x): x is SlopeItem => Boolean(x))
            .slice(0, 8)
        : [];

    const bumps: BumpSeries[] =
      rightViz === 'bump'
        ? (() => {
            const topIds = units.slice(0, 10);
            const rankByYear = new Map<CensusYear, Map<string, { rank: number; val: number }>>();
            for (const y of allYears) {
              const scored = units
                .map((u) => ({ id: u.id, val: calcSafeMetricForYear(y, u.id) }))
                .filter((x): x is { id: string; val: number } => x.val !== null)
                .sort((a, b) => b.val - a.val);
              const m = new Map<string, { rank: number; val: number }>();
              scored.forEach((s, idx) => m.set(s.id, { rank: idx + 1, val: s.val }));
              rankByYear.set(y, m);
            }
            return topIds.map((u) => ({
              cod: u.id,
              name: u.name,
              ranks: allYears.map((y) => {
                const entry = rankByYear.get(y)?.get(u.id);
                return { year: y, rank: entry?.rank ?? null, valLabel: entry ? metricCfg.fmt(entry.val) : 'N/D' };
              }),
            }));
          })()
        : [];

    const byCod = new Map(deltaFeatures.map((f) => [f.cod, f]));
    const list =
      rightViz === 'lista'
        ? units
            .map((u) => {
              const f = byCod.get(u.id);
              return { id: u.id, name: u.name, val: f && f.hasData ? f.val : Number.NEGATIVE_INFINITY };
            })
            .filter((x) => Number.isFinite(x.val))
            .sort((a, b) => b.val - a.val)
        : [];

    return { rankTitle: title, slopeItems: slopes, bumpSeries: bumps, deltaList: list };
  }, [mapMode, geo.ent, geo.mun, terByYearCode, terRefRows, yearA, yearB, allYears, meta.entName, meta.munName, calcSafeMetricForYear, rightViz, metricCfg, deltaFeatures]);

  if (qAdm1.isLoading) {
    return <PageLoading label="Cargando mapa geográfico…" />;
  }

  const selectedCode = isParZoom ? geo.par : '';
  const levelKey = isParZoom ? `par-${geo.mun}` : isMunZoom ? `mun-${geo.ent}` : 'national';
  const levelDepth = isParZoom ? 2 : isMunZoom ? 1 : 0;
  const backLabel = geo.par ? `Mun. ${meta.munName}` : isParZoom ? meta.entName : isMunZoom ? 'Venezuela' : undefined;
  const onBack = geo.par
    ? () => onChangeGeo({ ent: geo.ent, mun: geo.mun, par: '' })
    : isParZoom
      ? () => onChangeGeo({ ent: geo.ent, mun: '', par: '' })
      : isMunZoom
        ? () => onChangeGeo({ ent: '', mun: '', par: '' })
        : undefined;
  const onReset = geo.ent ? () => onChangeGeo({ ent: '', mun: '', par: '' }) : undefined;

  const sharedLegendNode = isSexoMetric ? (
    <>
      <span className="legend-dot">
        <span className="swatch swatch-male" /> Más Hombres
      </span>
      <span className="legend-dot">
        <span className="swatch swatch-female" /> Más Mujeres
      </span>
    </>
  ) : (
    <>
      <span>{metricCfg.fmt(sharedMin)}</span>
      <div className="legend-swatches">
        <span className="map-swatch-0" />
        <span className="map-swatch-1" />
        <span className="map-swatch-2" />
        <span className="map-swatch-3" />
        <span className="map-swatch-4" />
      </div>
      <span>{metricCfg.fmt(sharedMax)}</span>
    </>
  );

  return (
    <div className="stack">
      {/* Barra compacta superior: Switch Cambio (Δ) | 2 Mapas + Selector de Variable + Período local */}
      <div className="ic-dual-sync-bar">
        <div className="ic-map-header-controls">
          <div className="segmented is-compact" role="tablist" aria-label="Modalidad cartográfica">
            <button type="button" className={mapMode === 'cambio' ? 'active' : ''} onClick={() => setMapMode('cambio')}>
              <History size={12} /> Cambio (Δ)
            </button>
            <button type="button" className={mapMode === 'dual' ? 'active' : ''} onClick={() => setMapMode('dual')}>
              <Columns2 size={12} /> 2 Mapas
            </button>
          </div>
          <MetricSelector metric={metric} onChange={setMetric} />
          {qMultiMetric.isAnyLoading && <span className="sync-pill">Sincronizando {metricCfg.short}…</span>}
        </div>

        {mapMode === 'cambio' ? (
          <PeriodPills allYears={allYears} value={pair} onChange={setPair} ariaLabel="Período para Mapa de Cambio" />
        ) : dualHoverSummary ? (
          <span className="sync-pill mono">
            {dualHoverSummary.name} · {dualYearL}: {dualHoverSummary.txtL} → {dualYearR}: {dualHoverSummary.txtR}
          </span>
        ) : (
          <span className="ic-filter-lbl">
            {isSexoMetric
              ? `Predominio por sexo (${dualYearL} y ${dualYearR}) · Azul: Hombres · Coral: Mujeres`
              : `Escala compartida (${dualYearL} y ${dualYearR}) · Pasa el cursor o haz clic para zoom sincronizado`}
          </span>
        )}
      </div>

      {mapMode === 'dual' ? (
        <div className="grid-2 grid-stretch">
          {(
            [
              { side: 'L', year: dualYearL, setYear: setDualYearL, feats: dualFeatsL },
              { side: 'R', year: dualYearR, setYear: setDualYearR, feats: dualFeatsR },
            ] as const
          ).map(({ side, year, setYear, feats }) => (
            <ChartPanel
              key={side}
              className="map-panel"
              title={`Censo ${year} · ${mapBaseTitle} / ${metricCfg.short}`}
              allowSvgExport
              headerRight={
                <div className="segmented is-compact" role="tablist" aria-label={`Año mapa ${side === 'L' ? 'izquierdo' : 'derecho'}`}>
                  {allYears.map((y) => (
                    <button key={y} type="button" className={year === y ? 'active' : ''} onClick={() => setYear(y)}>
                      {y}
                    </button>
                  ))}
                </div>
              }
              info={{
                title: `Mapa Sincronizado · Censo ${year}`,
                badge: isSexoMetric ? 'Predominio H/M' : `Escala compartida ${dualYearL}–${dualYearR}`,
                visual: isSexoMetric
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
                      minLabel: metricCfg.fmt(sharedMin),
                      maxLabel: metricCfg.fmt(sharedMax),
                    },
                summary: isSexoMetric
                  ? 'Colorea cada territorio en azul si predominan los hombres (≥100 H/100M) o en coral si predominan las mujeres.'
                  : `Compara ${metricCfg.label.toLowerCase()} en ${mapBaseTitle} usando la misma escala de color en ambos mapas.`,
                steps: [
                  {
                    icon: Columns2,
                    title: isSexoMetric ? 'Cambio de predominio' : 'Escala unificada',
                    text: isSexoMetric
                      ? 'Detecta de un vistazo qué territorios cambiaron de mayoría masculina a femenina (o viceversa).'
                      : 'Ambos mapas comparten mínimo y máximo para comparar visualmente la intensidad.',
                  },
                  { icon: MousePointerClick, title: 'Zoom sincronizado', text: 'Hacer clic en cualquier territorio acerca ambos mapas al mismo tiempo.' },
                ],
              }}
            >
              <ChoroplethMap
                viewBox={viewBox}
                features={feats}
                esequibo={!isMunZoom && !isParZoom ? qAdm1.data?.esequibo : undefined}
                contextPaths={qAdm1.data?.context}
                lakePath={qAdm1.data?.lake}
                showContext={!isMunZoom && !isParZoom}
                selectedCode={selectedCode}
                highlightedCode={hoveredCode}
                onSelect={handleSelectGeo}
                onHoverCode={setHoveredCode}
                formatVal={metricCfg.fmt}
                metricLabel={`${metricCfg.short} (${year})`}
                customColorFor={dualColorFor}
                customLegend={sharedLegendNode}
                sourceLabelOverride={`INE · Censo ${year}`}
                levelKey={levelKey}
                levelDepth={levelDepth}
                backLabel={backLabel}
                onBack={onBack}
                onReset={onReset}
              />
            </ChartPanel>
          ))}
        </div>
      ) : (
        <div className="grid-asymmetric grid-panorama">
          <ChartPanel
            className="map-panel"
            title={`Mapa de Cambio · ${mapBaseTitle} / ${metricCfg.short} (${yearA} → ${yearB})`}
            allowSvgExport
            info={{
              title: 'Mapa de Cambio Intercensal',
              badge: `${yearA} → ${yearB}`,
              visual: {
                kind: 'gradient',
                colors: ['var(--map-div-n2)', 'var(--map-div-n1)', 'var(--map-div-0)', 'var(--map-div-p1)', 'var(--map-div-p2)'],
                minLabel: 'Contracción',
                maxLabel: 'Crecimiento',
              },
              summary: `Muestra la variación de ${metricCfg.label.toLowerCase()} entre ${yearA} y ${yearB}.`,
              steps: [
                { icon: History, title: 'Escala divergente', text: 'Verde señala avance/crecimiento; terracota señala retroceso/contracción.' },
                { icon: MousePointerClick, title: 'Zoom territorial', text: 'Haz clic en un estado o municipio para explorar el cambio en su interior.' },
              ],
            }}
          >
            <ChoroplethMap
              viewBox={viewBox}
              features={deltaFeatures}
              esequibo={!isMunZoom && !isParZoom ? qAdm1.data?.esequibo : undefined}
              contextPaths={qAdm1.data?.context}
              lakePath={qAdm1.data?.lake}
              showContext={!isMunZoom && !isParZoom}
              selectedCode={selectedCode}
              onSelect={handleSelectGeo}
              formatVal={formatDeltaVal}
              metricLabel={`Cambio ${metricCfg.short} (${yearA}→${yearB})`}
              customColorFor={(v) => divergingColorFor(v, maxAbsChange)}
              customLegend={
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
              }
              sourceLabelOverride={`INE · Variación ${yearA} → ${yearB}`}
              levelKey={levelKey}
              levelDepth={levelDepth}
              backLabel={backLabel}
              onBack={onBack}
              onReset={onReset}
            />
          </ChartPanel>

          <ChartPanel
            className="ranking-panel"
            title={`Evolución · ${rankTitle}`}
            description={`${metricCfg.short}: ${rightViz === 'bump' ? allYears.join(' → ') : `${yearA} → ${yearB}`}`}
            allowSvgExport={rightViz !== 'lista'}
            headerRight={
              <div className="segmented is-compact" role="tablist" aria-label="Vista de evolución territorial">
                <button type="button" className={rightViz === 'slope' ? 'active' : ''} onClick={() => setRightViz('slope')}>
                  Slopegraph
                </button>
                <button type="button" className={rightViz === 'bump' ? 'active' : ''} onClick={() => setRightViz('bump')}>
                  Bump Chart
                </button>
                <button type="button" className={rightViz === 'lista' ? 'active' : ''} onClick={() => setRightViz('lista')}>
                  Lista Δ
                </button>
              </div>
            }
            info={{
              title: rightViz === 'slope' ? 'Slopegraph' : rightViz === 'bump' ? 'Bump Chart' : 'Lista de Variación (Δ)',
              badge: rightViz === 'bump' ? allYears.join(' · ') : `${yearA} → ${yearB}`,
              summary:
                rightViz === 'slope'
                  ? 'Conecta el valor base y final de los 8 territorios principales para detectar aceleraciones.'
                  : rightViz === 'bump'
                    ? 'Sigue el cambio de posición en el ranking a través de los 3 censos.'
                    : 'Ordena los territorios del mayor avance al mayor retroceso.',
              steps: [{ icon: MousePointerClick, title: 'Explorar', text: 'Haz clic en cualquier territorio para hacer zoom.' }],
            }}
          >
            {rightViz === 'slope' ? (
              <SlopegraphChart
                items={slopeItems}
                labelA={`Censo ${yearA}`}
                labelB={`Censo ${yearB}`}
                formatVal={metricCfg.fmt}
                selectedCode={selectedCode}
                onSelect={handleSelectGeo}
              />
            ) : rightViz === 'bump' ? (
              <BumpChart
                years={allYears}
                series={bumpSeries}
                selectedCode={selectedCode}
                onSelect={handleSelectGeo}
              />
            ) : (
              <div className="ranking-scroll-wrap">
                <div className="ranking-scroll">
                  {deltaList.map((it) => (
                    <button key={it.id} type="button" className="rank-row" onClick={() => handleSelectGeo(it.id)}>
                      <div className="hbar-head">
                        <span className="hbar-label">{it.name}</span>
                        <span className={`hbar-nums ${it.val >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                          {formatDeltaVal(it.val)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </ChartPanel>
        </div>
      )}
    </div>
  );
});
