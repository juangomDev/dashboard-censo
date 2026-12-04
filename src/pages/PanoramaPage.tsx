import { useMemo, useState } from 'react';
import { ChartPanel, PageError, PageLoading } from '../components/charts/ChartPanel';
import { ChoroplethMap } from '../components/charts/SvgCharts';
import {
  computeServiciosRates,
  filterRowsByGeo,
  fmtInt,
  fmtPct,
  getTerritoryMeta,
  num,
  safeDiv,
  sumColumns,
} from '../core/data/aggregator';
import { useCensusTable, useGeoAdmin1, useGeoAdmin2, useGeoAdmin3 } from '../core/data/censusApi';
import { useGeoParams } from '../core/data/useGeoParams';
import type { GeoRowBase } from '../core/data/types';

type MetricKey = 'pob' | 'alfa15' | 'internet' | 'agua';

export default function PanoramaPage() {
  const { geo, setGeo, resetGeo } = useGeoParams();
  const [metric, setMetric] = useState<MetricKey>('pob');

  const qTer = useCensusTable('territorio');
  const qEdu = useCensusTable('educacion', metric === 'alfa15');
  const qEq = useCensusTable('hogaresEquipamiento', metric === 'internet');
  const qSrv = useCensusTable('viviendaServicios', metric === 'agua');

  const qAdm1 = useGeoAdmin1();
  const qAdm2 = useGeoAdmin2(Boolean(geo.ent));
  const qAdm3 = useGeoAdmin3(Boolean(geo.mun));

  const activeTable = metric === 'pob' ? qTer : metric === 'alfa15' ? qEdu : metric === 'internet' ? qEq : qSrv;

  const metricCfg = useMemo(() => {
    const map: Record<MetricKey, { label: string; short: string; fmt: (v: number) => string; calc: (rows: GeoRowBase[]) => number }> = {
      pob: {
        label: 'Población Total',
        short: 'Población',
        fmt: fmtInt,
        calc: (rows) => num(sumColumns(rows), 'total_personas'),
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
    };
    return map[metric];
  }, [metric]);

  if (qTer.isLoading || activeTable.isLoading || qAdm1.isLoading) return <PageLoading />;
  if (qTer.error) return <PageError message={(qTer.error as Error).message} onRetry={() => qTer.refetch()} />;
  if (activeTable.error) return <PageError message={(activeTable.error as Error).message} onRetry={() => activeTable.refetch()} />;

  const terRows = qTer.data || [];
  const metricRows = activeTable.data || [];
  const meta = getTerritoryMeta(terRows, geo);

  const isParZoom = Boolean(geo.mun && qAdm3.data?.data[geo.mun]);
  const isMunZoom = !isParZoom && Boolean(geo.ent && qAdm2.data?.data[geo.ent]);

  let mapTitle = 'Mapa Interactivo de Venezuela';
  let mapSub = 'Haz clic en cualquier entidad para ver sus municipios.';
  let viewBox = qAdm1.data?.viewBox || '0 0 720 580';
  let features: Array<{ cod: string; name: string; d: string; val: number; pob: number }> = [];
  let selectedCode = '';
  let onMapSelect = (cod: string) => setGeo({ ent: cod, mun: '', par: '' });

  if (isParZoom && qAdm3.data) {
    mapTitle = `Mapa Parroquial · Mun. ${meta.munName}`;
    mapSub = 'Haz clic en cualquier parroquia para inspeccionarla.';
    viewBox = qAdm3.data.viewBox;
    selectedCode = geo.par;
    onMapSelect = (cod) => setGeo({ par: cod });
    features = (qAdm3.data.data[geo.mun] || []).map((f) => {
      const mSub = filterRowsByGeo(metricRows, { ent: geo.ent, mun: geo.mun, par: f.cod });
      const tSub = filterRowsByGeo(terRows, { ent: geo.ent, mun: geo.mun, par: f.cod });
      return { ...f, val: metricCfg.calc(mSub), pob: num(sumColumns(tSub), 'total_personas') };
    });
  } else if (isMunZoom && qAdm2.data) {
    mapTitle = `Mapa Municipal de ${meta.entName}`;
    mapSub = 'Haz clic en cualquier municipio para ver sus parroquias.';
    viewBox = qAdm2.data.viewBox;
    onMapSelect = (cod) => setGeo({ mun: cod, par: '' });
    features = (qAdm2.data.data[geo.ent] || []).map((f) => {
      const mSub = filterRowsByGeo(metricRows, { ent: geo.ent, mun: f.cod, par: '' });
      const tSub = filterRowsByGeo(terRows, { ent: geo.ent, mun: f.cod, par: '' });
      return { ...f, val: metricCfg.calc(mSub), pob: num(sumColumns(tSub), 'total_personas') };
    });
  } else if (qAdm1.data) {
    features = qAdm1.data.data.map((f) => {
      const mSub = filterRowsByGeo(metricRows, { ent: f.cod, mun: '', par: '' });
      const tSub = filterRowsByGeo(terRows, { ent: f.cod, mun: '', par: '' });
      return { ...f, val: metricCfg.calc(mSub), pob: num(sumColumns(tSub), 'total_personas') };
    });
  }

  let rankTitle = 'Entidades Federales';
  let rankItems: Array<{ id: string; name: string; sub: string; val: number; onClick: () => void; active: boolean }> = [];

  if (!geo.ent) {
    const ents = [...new Map(terRows.map((r) => [r.cod_entidad, r.entidad])).entries()];
    rankItems = ents.map(([cod, name]) => {
      const mSub = filterRowsByGeo(metricRows, { ent: cod, mun: '', par: '' });
      const tSub = filterRowsByGeo(terRows, { ent: cod, mun: '', par: '' });
      return {
        id: cod,
        name,
        sub: `${tSub.length} ${tSub.length === 1 ? 'parroquia' : 'parroquias'}`,
        val: metricCfg.calc(mSub),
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
      const mSub = filterRowsByGeo(metricRows, { ent: geo.ent, mun: cod, par: '' });
      const tSub = filterRowsByGeo(terRows, { ent: geo.ent, mun: cod, par: '' });
      return {
        id: cod,
        name,
        sub: `${tSub.length} ${tSub.length === 1 ? 'parroquia' : 'parroquias'}`,
        val: metricCfg.calc(mSub),
        onClick: () => setGeo({ mun: cod, par: '' }),
        active: geo.mun === cod,
      };
    });
  } else {
    rankTitle = `Parroquias de ${meta.munName}`;
    const pars = filterRowsByGeo(terRows, { ent: geo.ent, mun: geo.mun, par: '' });
    rankItems = pars.map((p) => {
      const mSub = filterRowsByGeo(metricRows, { ent: geo.ent, mun: geo.mun, par: p.cod_parroquia });
      return {
        id: p.cod_parroquia,
        name: p.parroquia,
        sub: p.cod_parroquia,
        val: metricCfg.calc(mSub),
        onClick: () => setGeo({ par: p.cod_parroquia }),
        active: geo.par === p.cod_parroquia,
      };
    });
  }

  rankItems.sort((a, b) => b.val - a.val);
  const maxRank = Math.max(...rankItems.map((i) => i.val), 0.0001);

  return (
    <div className="grid-asymmetric">
      <ChartPanel
        title={mapTitle}
        description={mapSub}
        infoTitle="¿Cómo leer el mapa coroplético?"
        infoText="Los tonos más oscuros indican valores más altos en el indicador elegido. Haz clic en un estado para ver sus municipios, y en un municipio para ver sus parroquias."
        allowSvgExport
        headerRight={
          <div className="segmented">
            {(['pob', 'alfa15', 'internet', 'agua'] as MetricKey[]).map((k) => (
              <button key={k} type="button" className={metric === k ? 'active' : ''} onClick={() => setMetric(k)}>
                {k === 'pob' ? 'Población' : k === 'alfa15' ? 'Alfabetismo' : k === 'internet' ? 'Internet' : 'Agua'}
              </button>
            ))}
          </div>
        }
      >
        <ChoroplethMap
          viewBox={viewBox}
          features={features}
          selectedCode={selectedCode}
          onSelect={onMapSelect}
          formatVal={metricCfg.fmt}
          metricLabel={metricCfg.label}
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
            <span>Mayor ({metricCfg.label})</span>
          </div>
          {geo.ent && (
            <button type="button" className="btn-top" style={{ height: 28, fontSize: 12 }} onClick={resetGeo}>
              ← Ver toda Venezuela
            </button>
          )}
        </div>
      </ChartPanel>

      <ChartPanel
        title={rankTitle}
        description={`Ordenado por ${metricCfg.label.toLowerCase()} · Clic para entrar.`}
        infoTitle="Ranking territorial"
        infoText="Ordena de mayor a menor las entidades, municipios o parroquias según la métrica activa del mapa. Haz clic en cualquier fila para profundizar."
        className="ranking-panel"
      >
        <div className="ranking-scroll-wrap">
          <div className="hbar-list ranking-scroll">
            {rankItems.map((it) => (
              <button
                key={it.id}
                type="button"
                className={`rank-row${it.active ? ' active' : ''}`}
                onClick={it.onClick}
              >
                <div className="hbar-head" style={{ marginBottom: 5 }}>
                  <span className="hbar-label">
                    {it.name} <span className="code-tag">{it.sub}</span>
                  </span>
                  <span className="hbar-nums">
                    <strong>{metricCfg.fmt(it.val)}</strong>
                  </span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${(it.val / maxRank) * 100}%` }} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </ChartPanel>
    </div>
  );
}
