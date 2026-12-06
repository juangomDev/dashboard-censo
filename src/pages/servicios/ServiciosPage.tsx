import './servicios.css';
import { useMemo, useState } from 'react';
import { Activity, ArrowLeftRight, Crosshair, GitCompare, Layers, Map as MapIcon, MousePointerClick, Radar } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { ChoroplethMap, RadarChart } from '../../components/charts/SvgCharts';
import {
  computeServiciosRates,
  filterRowsByGeo,
  fmtInt,
  fmtPct,
  getTerritoryMeta,
  groupRowsByKey,
  num,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable, useGeoAdmin1, useGeoAdmin2, useGeoAdmin3 } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';

type SrvMetric = 'elec' | 'agua' | 'excretas' | 'basura' | 'gas';
const FREQ_COLORS = ['#1E7A4C', '#3D9970', '#70AD86', '#D49B38', '#C96D3B', '#B93838'];

export default function ServiciosPage() {
  const { geo, setGeo, resetGeo } = useGeoParams();
  const [srvMetric, setSrvMetric] = useState<SrvMetric>('agua');
  const [freqMode, setFreqMode] = useState<'agua' | 'basura'>('agua');

  const qSrv = useCensusTable('viviendaServicios');
  const qAdm1 = useGeoAdmin1();
  const qAdm2 = useGeoAdmin2(Boolean(geo.ent));
  const qAdm3 = useGeoAdmin3(Boolean(geo.mun));

  const { cur, curRates, natRates } = useMemo(() => {
    const rows = qSrv.data || [];
    const nSums = sumColumns(rows);
    const cSums = sumColumns(filterRowsByGeo(rows, geo));
    return {
      cur: cSums,
      natRates: computeServiciosRates(nSums),
      curRates: computeServiciosRates(cSums),
    };
  }, [qSrv.data, geo]);

  const levelKeyField: 'cod_entidad' | 'cod_municipio' | 'cod_parroquia' = geo.mun
    ? 'cod_parroquia'
    : geo.ent
      ? 'cod_municipio'
      : 'cod_entidad';
  const rows = qSrv.data || [];
  const rowsByCode = useMemo(() => groupRowsByKey(rows, levelKeyField), [rows, levelKeyField]);

  if (qSrv.isLoading || qAdm1.isLoading) return <PageLoading />;
  if (qSrv.error) return <PageError message={(qSrv.error as Error).message} onRetry={() => qSrv.refetch()} />;

  const meta = getTerritoryMeta(rows, geo);

  const cfgMap: Record<SrvMetric, { label: string; pick: (r: ReturnType<typeof computeServiciosRates>) => number }> = {
    elec: { label: 'Electricidad', pick: (r) => r.pctElec },
    agua: { label: 'Agua', pick: (r) => r.pctAgua },
    excretas: { label: 'Excretas', pick: (r) => r.pctExcretas },
    basura: { label: 'Basura', pick: (r) => r.pctBasura },
    gas: { label: 'Gas Directo', pick: (r) => r.pctGas },
  };
  const activeCfg = cfgMap[srvMetric];

  const isParZoom = Boolean(geo.mun && qAdm3.data?.data[geo.mun]);
  const isMunZoom = !isParZoom && Boolean(geo.ent && qAdm2.data?.data[geo.ent]);

  let viewBox = qAdm1.data?.viewBox || '0 0 720 580';
  let mapTitle = `Mapa de Cobertura: ${activeCfg.label}`;
  let selectedCode = '';
  let onSelect = (cod: string) => setGeo({ ent: cod, mun: '', par: '' });
  let features: Array<{ cod: string; name: string; d: string; val: number; hasData: boolean }> = [];

  if (isParZoom && qAdm3.data) {
    viewBox = qAdm3.data.viewBox;
    mapTitle = `${activeCfg.label} · Mun. ${meta.munName}`;
    selectedCode = geo.par;
    onSelect = (cod) => setGeo({ par: cod });
    features = (qAdm3.data.data[geo.mun] || []).map((f) => {
      const sub = rowsByCode.get(f.cod) || [];
      const rates = computeServiciosRates(sumColumns(sub));
      return { ...f, val: activeCfg.pick(rates), hasData: sub.length > 0 && rates.base > 0 };
    });
  } else if (isMunZoom && qAdm2.data) {
    viewBox = qAdm2.data.viewBox;
    mapTitle = `Cobertura de ${activeCfg.label} en ${meta.entName}`;
    onSelect = (cod) => setGeo({ mun: cod, par: '' });
    features = (qAdm2.data.data[geo.ent] || []).map((f) => {
      const sub = rowsByCode.get(f.cod) || [];
      const rates = computeServiciosRates(sumColumns(sub));
      return { ...f, val: activeCfg.pick(rates), hasData: sub.length > 0 && rates.base > 0 };
    });
  } else if (qAdm1.data) {
    features = qAdm1.data.data.map((f) => {
      const sub = rowsByCode.get(f.cod) || [];
      const rates = computeServiciosRates(sumColumns(sub));
      return { ...f, val: activeCfg.pick(rates), hasData: sub.length > 0 && rates.base > 0 };
    });
  }

  let missingNotice: string | undefined;
  if (geo.mun) {
    const mapCodes = new Set(features.map((f) => f.cod));
    const missing = filterRowsByGeo(rows, { ent: geo.ent, mun: geo.mun, par: '' }).filter(
      (r) => !mapCodes.has(r.cod_parroquia) && Number(r.viv_ocupadas || 0) > 0
    ).length;
    if (missing > 0) {
      missingNotice = `${missing} ${missing === 1 ? 'parroquia sin polígono' : 'parroquias sin polígono'} · usa el selector superior`;
    }
  }

  const freqPrefix = freqMode === 'agua' ? 'agua_frecuencia__' : 'basura_frecuencia__';
  const freqVals = Array.from({ length: 6 }, (_, i) => num(cur, `${freqPrefix}${i + 1}`));
  const freqTot = freqVals.reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="grid-asymmetric">
      <ChartPanel
        className="map-panel"
        title={mapTitle}
        info={{
          title: 'Mapa de Cobertura',
          badge: `Servicio: ${activeCfg.label}`,
          visual: {
            kind: 'gradient',
            colors: ['var(--map-0)', 'var(--map-1)', 'var(--map-2)', 'var(--map-3)', 'var(--map-4)'],
            minLabel: 'Menor cobertura',
            maxLabel: 'Mayor cobertura',
          },
          summary: `Porcentaje de viviendas ocupadas con acceso a ${activeCfg.label.toLowerCase()}.`,
          steps: [
            { icon: MapIcon, title: 'Detectar brechas', text: 'Los tonos más claros evidencian zonas con rezago en el servicio.' },
            { icon: MousePointerClick, title: 'Zoom territorial', text: 'Haz clic en estados o municipios para bajar hasta parroquias.' },
            { icon: Layers, title: 'Alternar servicio', text: 'Cambia entre Electricidad, Agua, Excretas, Basura y Gas.' },
          ],
        }}
        allowSvgExport
        headerRight={
          <div className="segmented">
            {(['elec', 'agua', 'excretas', 'basura', 'gas'] as SrvMetric[]).map((k) => (
              <button key={k} type="button" className={srvMetric === k ? 'active' : ''} onClick={() => setSrvMetric(k)}>
                {cfgMap[k].label}
              </button>
            ))}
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
          onSelect={onSelect}
          formatVal={(v) => fmtPct(v)}
          metricLabel={activeCfg.label}
          legendLabel={activeCfg.label}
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

      <div className="stack">
        <ChartPanel
          className="grow-panel"
          title="Perfil Integral de Servicios"
          description="Azul: territorio activo · Línea punteada: Nacional."
          info={{
            title: 'Radar de Cobertura',
            badge: `Base: ${meta.name}`,
            visual: {
              kind: 'legend',
              items: [
                { label: meta.name, color: 'var(--accent-ink)' },
                { label: 'Promedio Nacional', color: 'var(--ink-tertiary)', dashed: true },
              ],
            },
            summary: 'Evalúa los 5 servicios básicos simultáneamente frente al promedio de Venezuela.',
            steps: [
              { icon: Radar, title: 'Leer amplitud', text: 'Cuanto más abierto el polígono azul, mayor cobertura integral.' },
              { icon: GitCompare, title: 'Contraste nacional', text: 'Los vértices fuera de la línea punteada superan la media nacional.' },
              { icon: Crosshair, title: 'Ver cifra exacta', text: 'Pasa el cursor sobre cada punto o consulta la tira inferior.' },
            ],
          }}
          allowSvgExport
        >
          <RadarChart
            axes={[
              { label: 'Electricidad', val: curRates.pctElec, nat: natRates.pctElec },
              { label: 'Agua', val: curRates.pctAgua, nat: natRates.pctAgua },
              { label: 'Excretas', val: curRates.pctExcretas, nat: natRates.pctExcretas },
              { label: 'Basura', val: curRates.pctBasura, nat: natRates.pctBasura },
              { label: 'Gas Directo', val: curRates.pctGas, nat: natRates.pctGas },
            ]}
          />
          <div className="stat-ledger no-bottom">
            <div className="ledger-item"><span className="ledger-lbl">Electricidad</span><span className="ledger-val">{fmtPct(curRates.pctElec)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Agua</span><span className="ledger-val">{fmtPct(curRates.pctAgua)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Excretas</span><span className="ledger-val">{fmtPct(curRates.pctExcretas)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Basura</span><span className="ledger-val">{fmtPct(curRates.pctBasura)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Gas</span><span className="ledger-val">{fmtPct(curRates.pctGas)}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel
          title={`Frecuencia de ${freqMode === 'agua' ? 'Servicio de Agua' : 'Recolección de Basura'}`}
          description="Distribución ordinal de continuidad."
          info={{
            title: 'Frecuencia del Servicio',
            badge: `Modo: ${freqMode === 'agua' ? 'Agua' : 'Basura'}`,
            visual: {
              kind: 'gradient',
              colors: FREQ_COLORS,
              minLabel: 'Frec. 1 (Mayor)',
              maxLabel: 'Frec. 6 (Menor)',
            },
            summary: `Distribución de hogares según la continuidad de ${freqMode === 'agua' ? 'suministro de agua' : 'recolección de basura'}.`,
            steps: [
              { icon: Activity, title: 'Escala de continuidad', text: 'Verde representa mayor frecuencia; rojo indica intermitencia crítica.' },
              { icon: ArrowLeftRight, title: 'Cambiar servicio', text: 'Usa los botones Agua / Basura para alternar la barra.' },
            ],
          }}
          headerRight={
            <div className="segmented">
              <button type="button" className={freqMode === 'agua' ? 'active' : ''} onClick={() => setFreqMode('agua')}>
                Agua
              </button>
              <button type="button" className={freqMode === 'basura' ? 'active' : ''} onClick={() => setFreqMode('basura')}>
                Basura
              </button>
            </div>
          }
        >
          <div className="stacked-bar stacked-bar-md u-mb-10">
            {freqVals.map((v, i) => (
              <div
                key={i}
                className="stacked-seg"
                style={{ width: `${(v / freqTot) * 100}%`, background: FREQ_COLORS[i] }}
                title={`Frecuencia ${i + 1}: ${fmtPct(v / freqTot)} (${fmtInt(v)})`}
              />
            ))}
          </div>
          <div className="stat-ledger no-bottom cols-6">
            {freqVals.map((v, i) => (
              <div key={i} className="ledger-item">
                <span className="ledger-lbl">
                  <span className="swatch swatch-sm" style={{ background: FREQ_COLORS[i] }} /> Frec. {i + 1}
                </span>
                <span className="ledger-val ledger-val-sm">{fmtPct(v / freqTot)}</span>
              </div>
            ))}
          </div>
          <div className="stat-ledger no-bottom u-mt-8">
            <div className="ledger-item"><span className="ledger-lbl">Base Viv. Ocupadas</span><span className="ledger-val ledger-val-sm">{fmtInt(curRates.base)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Con Gas Directo</span><span className="ledger-val ledger-val-sm">{fmtInt(curRates.gasSi)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Nacional Agua</span><span className="ledger-val ledger-val-sm">{fmtPct(natRates.pctAgua)}</span></div>
          </div>
        </ChartPanel>
      </div>
    </div>
  );
}
