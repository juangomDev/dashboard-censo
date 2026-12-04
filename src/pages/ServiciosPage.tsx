import { useMemo, useState } from 'react';
import { ChartPanel, PageError, PageLoading } from '../components/charts/ChartPanel';
import { ChoroplethMap, RadarChart } from '../components/charts/SvgCharts';
import {
  computeServiciosRates,
  filterRowsByGeo,
  fmtInt,
  fmtPct,
  getTerritoryMeta,
  num,
  sumColumns,
} from '../core/data/aggregator';
import { useCensusTable, useGeoAdmin1, useGeoAdmin2, useGeoAdmin3 } from '../core/data/censusApi';
import { useGeoParams } from '../core/data/useGeoParams';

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

  if (qSrv.isLoading || qAdm1.isLoading) return <PageLoading />;
  if (qSrv.error) return <PageError message={(qSrv.error as Error).message} onRetry={() => qSrv.refetch()} />;

  const rows = qSrv.data || [];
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
  let features: Array<{ cod: string; name: string; d: string; val: number }> = [];

  if (isParZoom && qAdm3.data) {
    viewBox = qAdm3.data.viewBox;
    mapTitle = `${activeCfg.label} · Mun. ${meta.munName}`;
    selectedCode = geo.par;
    onSelect = (cod) => setGeo({ par: cod });
    features = (qAdm3.data.data[geo.mun] || []).map((f) => ({
      ...f,
      val: activeCfg.pick(computeServiciosRates(sumColumns(filterRowsByGeo(rows, { ent: geo.ent, mun: geo.mun, par: f.cod })))),
    }));
  } else if (isMunZoom && qAdm2.data) {
    viewBox = qAdm2.data.viewBox;
    mapTitle = `Cobertura de ${activeCfg.label} en ${meta.entName}`;
    onSelect = (cod) => setGeo({ mun: cod, par: '' });
    features = (qAdm2.data.data[geo.ent] || []).map((f) => ({
      ...f,
      val: activeCfg.pick(computeServiciosRates(sumColumns(filterRowsByGeo(rows, { ent: geo.ent, mun: f.cod, par: '' })))),
    }));
  } else if (qAdm1.data) {
    features = qAdm1.data.data.map((f) => ({
      ...f,
      val: activeCfg.pick(computeServiciosRates(sumColumns(filterRowsByGeo(rows, { ent: f.cod, mun: '', par: '' })))),
    }));
  }

  const freqPrefix = freqMode === 'agua' ? 'agua_frecuencia__' : 'basura_frecuencia__';
  const freqVals = Array.from({ length: 6 }, (_, i) => num(cur, `${freqPrefix}${i + 1}`));
  const freqTot = freqVals.reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="grid-asymmetric">
      <ChartPanel
        title={mapTitle}
        description={isParZoom ? 'Haz clic en una parroquia.' : isMunZoom ? 'Haz clic en un municipio.' : 'Haz clic en cualquier entidad para ver sus municipios.'}
        infoTitle="Mapa de Cobertura de Servicios"
        infoText="Muestra la distribución territorial de cada servicio básico (% sobre viviendas ocupadas) con zoom automático a nivel municipal y parroquial."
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
          selectedCode={selectedCode}
          onSelect={onSelect}
          formatVal={(v) => fmtPct(v)}
          metricLabel={activeCfg.label}
        />
        <div className="map-legend">
          <div className="legend-scale">
            <span>Menor</span>
            <div className="legend-swatches">
              <span style={{ background: 'var(--map-0)' }} />
              <span style={{ background: 'var(--map-1)' }} />
              <span style={{ background: 'var(--map-2)' }} />
              <span style={{ background: 'var(--map-3)' }} />
              <span style={{ background: 'var(--map-4)' }} />
            </div>
            <span>Mayor cobertura ({activeCfg.label})</span>
          </div>
          {geo.ent && (
            <button type="button" className="btn-top" style={{ height: 28, fontSize: 12 }} onClick={resetGeo}>
              ← Ver toda Venezuela
            </button>
          )}
        </div>
      </ChartPanel>

      <div className="stack">
        <ChartPanel
          className="grow-panel"
          title="Perfil Integral de Servicios"
          description="Azul: territorio activo · Línea punteada: Nacional."
          infoTitle="Radar de Cobertura vs Nacional"
          infoText="Compara simultáneamente los 5 servicios básicos (polígono azul) contra el promedio nacional (línea punteada). Cuanto más abierto el polígono, mayor cobertura integral."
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
          infoTitle="Frecuencia de Agua y Basura"
          infoText="Alterna entre la continuidad del servicio de agua y la frecuencia de recolección de basura (escala verde = mayor continuidad, rojo = menor)."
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
          <div className="stacked-bar" style={{ height: 22, marginBottom: 10 }}>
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
                  <span className="swatch" style={{ background: FREQ_COLORS[i], width: 8, height: 8 }} /> Frec. {i + 1}
                </span>
                <span className="ledger-val" style={{ fontSize: 14 }}>{fmtPct(v / freqTot)}</span>
              </div>
            ))}
          </div>
          <div className="stat-ledger no-bottom" style={{ marginTop: 8 }}>
            <div className="ledger-item"><span className="ledger-lbl">Base Viv. Ocupadas</span><span className="ledger-val" style={{ fontSize: 14 }}>{fmtInt(curRates.base)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Con Gas Directo</span><span className="ledger-val" style={{ fontSize: 14 }}>{fmtInt(curRates.gasSi)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Nacional Agua</span><span className="ledger-val" style={{ fontSize: 14 }}>{fmtPct(natRates.pctAgua)}</span></div>
          </div>
        </ChartPanel>
      </div>
    </div>
  );
}
