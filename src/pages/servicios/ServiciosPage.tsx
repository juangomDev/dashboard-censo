import './servicios.css';
import { useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  Crosshair,
  Droplets,
  Gauge,
  GitCompare,
  GraduationCap,
  Grid3X3,
  Layers,
  Map as MapIcon,
  MousePointerClick,
  Radar,
  Trash2,
  Zap,
} from 'lucide-react';
import { BulletChart, TreemapChart, type TreemapItem } from '../../components/charts/AdvancedCharts';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import { ChoroplethMap, RadarChart } from '../../components/charts/SvgCharts';
import {
  computeServiciosRates,
  filterRowsByGeo,
  fmtCompact,
  fmtInt,
  fmtPct,
  getCatalogLabel,
  getTerritoryMeta,
  groupRowsByKey,
  num,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable, useGeoAdmin1, useGeoAdmin2, useGeoAdmin3 } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';

type SrvMetric = 'elec' | 'agua' | 'excretas' | 'basura' | 'gas';
type SortKey = 'avg' | SrvMetric;
type ModTab = 'agua' | 'elec' | 'excretas' | 'basura';
const FREQ_COLORS = ['#1E7A4C', '#349368', '#60A87E', '#C9902E', '#C96D3B', '#B93838'];

const MOD_CONFIG: Record<ModTab, { title: string; short: string; group: string; prefix: string; start: number; count: number; palette: string[] }> = {
  agua: {
    title: 'Abastecimiento de Agua',
    short: 'Agua',
    group: 'agua_abastecimiento',
    prefix: 'agua_abastecimiento__',
    start: 0,
    count: 10,
    palette: ['#16447A', '#1F6396', '#2980B0', '#3E9BC2', '#5AB2CE', '#3D6C8A', '#567E99', '#6F90A8', '#5E6E7E', '#7A8896'],
  },
  elec: {
    title: 'Tipo de Electricidad',
    short: 'Electricidad',
    group: 'servicio_electrico',
    prefix: 'servicio_electrico__',
    start: 1,
    count: 6,
    palette: ['#9E5316', '#C26B24', '#D98C3E', '#DFAB5F', '#8C7A6B', '#A8988A'],
  },
  excretas: {
    title: 'Eliminación de Excretas',
    short: 'Excretas',
    group: 'excretas',
    prefix: 'excretas__',
    start: 1,
    count: 5,
    palette: ['#17663F', '#238254', '#399F6E', '#5EB88D', '#6B8578'],
  },
  basura: {
    title: 'Eliminación de Basura',
    short: 'Basura',
    group: 'basura_eliminacion',
    prefix: 'basura_eliminacion__',
    start: 1,
    count: 6,
    palette: ['#3B4C7A', '#526596', '#6D7FB0', '#8999C4', '#6E7A8A', '#8D98A6'],
  },
};

const SRV_ZONES = [
  { upTo: 60, label: 'Rezago (<60%)', opacity: 0.08 },
  { upTo: 80, label: 'Medio (60–80%)', opacity: 0.15 },
  { upTo: 100, label: 'Alto (80%+)', opacity: 0.24 },
] as const;

function heatStyle(pct: number): { background: string; color: string } {
  const v = pct * 100;
  if (v >= 90) return { background: '#1E7A4C', color: '#FFFFFF' };
  if (v >= 75) return { background: '#2E86AB', color: '#FFFFFF' };
  if (v >= 55) return { background: '#D49B38', color: '#141821' };
  if (v >= 35) return { background: '#D17045', color: '#FFFFFF' };
  return { background: '#B93838', color: '#FFFFFF' };
}

export default function ServiciosPage() {
  const { geo, setGeo, resetGeo } = useGeoParams();
  const [srvMetric, setSrvMetric] = useState<SrvMetric>('agua');
  const [sortBy, setSortBy] = useState<SortKey>('avg');
  const [modTab, setModTab] = useState<ModTab>('agua');
  const [modScale, setModScale] = useState<'readable' | 'real'>('readable');

  const qSrv = useCensusTable('viviendaServicios');
  const qAdm1 = useGeoAdmin1();
  const qAdm2 = useGeoAdmin2(Boolean(geo.ent));
  const qAdm3 = useGeoAdmin3(Boolean(geo.mun));

  const { cur, nat, curRates, natRates } = useMemo(() => {
    const rows = qSrv.data || [];
    const nSums = sumColumns(rows);
    const cSums = sumColumns(filterRowsByGeo(rows, geo));
    return {
      cur: cSums,
      nat: nSums,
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

  const heatmapRows = useMemo(() => {
    const scopeRows = filterRowsByGeo(rows, { ent: geo.ent, mun: geo.mun, par: '' });
    const byUnit = new Map<string, { cod: string; name: string; rows: typeof scopeRows }>();
    for (const r of scopeRows) {
      const cod = geo.mun ? r.cod_parroquia : geo.ent ? r.cod_municipio : r.cod_entidad;
      const name = geo.mun ? r.parroquia : geo.ent ? r.municipio : r.entidad;
      const item = byUnit.get(cod) || { cod, name, rows: [] };
      item.rows.push(r);
      byUnit.set(cod, item);
    }
    const list = [...byUnit.values()].map((u) => {
      const r = computeServiciosRates(sumColumns(u.rows));
      const avg = (r.pctElec + r.pctAgua + r.pctExcretas + r.pctBasura + r.pctGas) / 5;
      return {
        cod: u.cod,
        name: u.name,
        elec: r.pctElec,
        agua: r.pctAgua,
        excretas: r.pctExcretas,
        basura: r.pctBasura,
        gas: r.pctGas,
        avg,
      };
    });
    return list.sort((a, b) => b[sortBy] - a[sortBy]);
  }, [rows, geo.ent, geo.mun, sortBy]);

  if (qSrv.isLoading || qAdm1.isLoading) return <PageLoading />;
  if (qSrv.error) return <PageError message={(qSrv.error as Error).message} onRetry={() => qSrv.refetch()} />;

  const meta = getTerritoryMeta(rows, geo);

  const cfgMap: Record<SrvMetric, { label: string; short: string; pick: (r: ReturnType<typeof computeServiciosRates>) => number }> = {
    elec: { label: 'Electricidad', short: 'Elec.', pick: (r) => r.pctElec },
    agua: { label: 'Agua', short: 'Agua', pick: (r) => r.pctAgua },
    excretas: { label: 'Excretas', short: 'Excretas', pick: (r) => r.pctExcretas },
    basura: { label: 'Basura', short: 'Basura', pick: (r) => r.pctBasura },
    gas: { label: 'Gas Directo', short: 'Gas', pick: (r) => r.pctGas },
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

  const all5 = [
    { label: 'Electricidad', val: curRates.pctElec },
    { label: 'Agua', val: curRates.pctAgua },
    { label: 'Excretas', val: curRates.pctExcretas },
    { label: 'Basura', val: curRates.pctBasura },
    { label: 'Gas Directo', val: curRates.pctGas },
  ].sort((a, b) => b.val - a.val);
  const topSrv = all5[0];
  const lowSrv = all5[all5.length - 1];
  const curComposite = all5.reduce((s, x) => s + x.val, 0) / 5;
  const natComposite = (natRates.pctElec + natRates.pctAgua + natRates.pctExcretas + natRates.pctBasura + natRates.pctGas) / 5;
  const compStage = curComposite * 100 >= 80 ? 'Alto' : curComposite * 100 >= 60 ? 'Medio' : 'Rezago';
  const estWithoutLow = Math.round(curRates.base * Math.max(0, 1 - lowSrv.val));

  const buildFreq = (prefix: string) => {
    const items = Array.from({ length: 6 }, (_, idx) => {
      const code = idx + 1;
      return { code, label: `Frec. ${code}`, val: num(cur, `${prefix}${code}`) };
    });
    const total = items.reduce((a, b) => a + b.val, 0) || 1;
    const highPct = (items[0].val + items[1].val) / total;
    const lowPct = (items[4].val + items[5].val) / total;
    return { items, total, highPct, lowPct };
  };

  const buildModTreemap = (tab: ModTab): { items: TreemapItem[]; topLabel: string; topPct: number; topVal: number; activeCount: number; total: number } => {
    const cfg = MOD_CONFIG[tab];
    const all = Array.from({ length: cfg.count }, (_, idx) => {
      const code = cfg.start + idx;
      const key = `${cfg.prefix}${code}`;
      return { key, val: num(cur, key), natVal: num(nat, key) };
    }).filter((x) => x.val > 0).sort((a, b) => b.val - a.val);
    const total = all.reduce((s, x) => s + x.val, 0) || 1;
    const natTot = Array.from({ length: cfg.count }, (_, idx) => num(nat, `${cfg.prefix}${cfg.start + idx}`)).reduce((a, b) => a + b, 0) || 1;
    const items: TreemapItem[] = all.map((x, i) => {
      const lbl = getCatalogLabel(cfg.group, x.key).replace(/^.*código /i, 'Cód. ');
      const natPct = x.natVal / natTot;
      return {
        label: lbl,
        value: x.val,
        color: cfg.palette[i % cfg.palette.length],
        sub: `${fmtCompact(x.val)} viv.`,
        natText: `Nac: ${fmtPct(natPct)}`,
        tip: `${getCatalogLabel(cfg.group, x.key)}: ${fmtInt(x.val)} viviendas (${fmtPct(x.val / total)}) · Nacional: ${fmtPct(natPct)}`,
      };
    });
    return {
      items,
      topLabel: items[0]?.label || '—',
      topPct: items[0] ? items[0].value / total : 0,
      topVal: items[0]?.value || 0,
      activeCount: items.length,
      total,
    };
  };

  const frecAgua = buildFreq('agua_frecuencia__');
  const frecBasura = buildFreq('basura_frecuencia__');
  const modAgua = buildModTreemap('agua');
  const modElec = buildModTreemap('elec');
  const modExcretas = buildModTreemap('excretas');
  const modBasura = buildModTreemap('basura');
  const activeMod = modTab === 'agua' ? modAgua : modTab === 'elec' ? modElec : modTab === 'excretas' ? modExcretas : modBasura;

  const grpW = 640;
  const grpH = 260;
  const gPadL = 36;
  const gPadR = 12;
  const gPadT = 24;
  const gPadB = 40;
  const gPlotH = grpH - gPadT - gPadB;
  const gSlotW = (grpW - gPadL - gPadR) / 6;
  const maxFreqPct = Math.max(
    ...frecAgua.items.map((it) => it.val / frecAgua.total),
    ...frecBasura.items.map((it) => it.val / frecBasura.total),
    0.25
  );
  const yCeiling = Math.ceil((maxFreqPct * 100) / 10) * 10 || 50;
  const gYTicks = [0, yCeiling * 0.5, yCeiling];

  return (
    <div className="srv-page">
      <div className="srv-row-top">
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
          extraTools={
            <EduPopover title={`Lectura de Cobertura · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Gauge size={14} strokeWidth={2.2} />
                  <strong>Servicio líder y principal brecha</strong>
                </div>
                <p>
                  En {meta.name}, la mayor cobertura corresponde a <strong>{topSrv.label}</strong> (
                  <mark>{fmtPct(topSrv.val)}</mark>), mientras que el mayor rezago está en <strong>{lowSrv.label}</strong>{' '}
                  (<mark>{fmtPct(lowSrv.val)}</mark>), dejando aproximadamente{' '}
                  <mark>{fmtInt(estWithoutLow)} viviendas ocupadas</mark> sin acceso directo a ese servicio.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="srv-map-bar">
            <div className="segmented">
              {(['elec', 'agua', 'excretas', 'basura', 'gas'] as SrvMetric[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={srvMetric === k ? 'active' : ''}
                  onClick={() => {
                    setSrvMetric(k);
                    setSortBy(k);
                  }}
                >
                  {cfgMap[k].short}
                </button>
              ))}
            </div>
          </div>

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

        <ChartPanel
          title={`Matriz Heatmap · ${geo.mun ? meta.munName : geo.ent ? meta.entName : '25 Entidades'}`}
          description="Clic en un servicio para ordenar y sincronizar el mapa · Clic en una fila para entrar."
          info={{
            title: 'Matriz Heatmap (5 Servicios)',
            badge: `${heatmapRows.length} unidades`,
            summary: 'Permite detectar déficit múltiple observando los 5 servicios simultáneamente por territorio.',
            steps: [
              { icon: Grid3X3, title: 'Detectar déficit múltiple', text: 'Las filas en rojo/ámbar en varias columnas señalan carencias simultáneas.' },
              { icon: MousePointerClick, title: 'Sincronizada con el mapa', text: 'Ordenar por un servicio actualiza el mapa de la izquierda automáticamente.' },
            ],
          }}
          extraTools={
            <EduPopover title={`Lectura de Matriz Heatmap · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Grid3X3 size={14} strokeWidth={2.2} />
                  <strong>Identificación de déficit múltiple</strong>
                </div>
                <p>
                  La Matriz Heatmap compara las <mark>{heatmapRows.length} unidades territoriales</mark> del nivel activo
                  en los 5 servicios básicos simultáneamente. La unidad con mayor índice promedio es{' '}
                  <strong>{heatmapRows[0]?.name || '—'}</strong> (<mark>{fmtPct(heatmapRows[0]?.avg || 0)}</mark>),
                  mientras que la menor es <strong>{heatmapRows[heatmapRows.length - 1]?.name || '—'}</strong> (
                  <mark>{fmtPct(heatmapRows[heatmapRows.length - 1]?.avg || 0)}</mark>).
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="heatmap-wrap">
            <table className="heatmap-table">
              <thead>
                <tr>
                  <th>Territorio</th>
                  {([
                    ['elec', 'Elec.'],
                    ['agua', 'Agua'],
                    ['excretas', 'Excr.'],
                    ['basura', 'Basura'],
                    ['gas', 'Gas'],
                    ['avg', 'Prom.'],
                  ] as Array<[SortKey, string]>).map(([k, lbl]) => (
                    <th
                      key={k}
                      className={sortBy === k ? 'is-sort' : ''}
                      onClick={() => {
                        setSortBy(k);
                        if (k !== 'avg') setSrvMetric(k);
                      }}
                    >
                      {lbl}{sortBy === k ? ' ↓' : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmapRows.map((u) => (
                  <tr key={u.cod} onClick={() => onSelect(u.cod)} title={`Clic para explorar ${u.name}`}>
                    <td className="heatmap-name">{u.name}</td>
                    <td className="heatmap-cell" style={heatStyle(u.elec)}>{(u.elec * 100).toFixed(1)}</td>
                    <td className="heatmap-cell" style={heatStyle(u.agua)}>{(u.agua * 100).toFixed(1)}</td>
                    <td className="heatmap-cell" style={heatStyle(u.excretas)}>{(u.excretas * 100).toFixed(1)}</td>
                    <td className="heatmap-cell" style={heatStyle(u.basura)}>{(u.basura * 100).toFixed(1)}</td>
                    <td className="heatmap-cell" style={heatStyle(u.gas)}>{(u.gas * 100).toFixed(1)}</td>
                    <td className="heatmap-cell heatmap-avg" style={heatStyle(u.avg)}>{(u.avg * 100).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="heatmap-legend">
            <span>Valores en %</span>
            <span className="heatmap-swatches">
              <span className="legend-dot"><span className="swatch" style={{ background: '#B93838' }} /> &lt;35%</span>
              <span className="legend-dot"><span className="swatch" style={{ background: '#D17045' }} /> 35–55%</span>
              <span className="legend-dot"><span className="swatch" style={{ background: '#D49B38' }} /> 55–75%</span>
              <span className="legend-dot"><span className="swatch" style={{ background: '#2E86AB' }} /> 75–90%</span>
              <span className="legend-dot"><span className="swatch" style={{ background: '#1E7A4C' }} /> 90%+</span>
            </span>
          </div>
        </ChartPanel>
      </div>

      <div className="srv-row-bot">
        <ChartPanel
          title="Perfil Integral e Índice Compuesto"
          description="Radar de 5 servicios y promedio compuesto frente a Venezuela (|)."
          info={{
            title: 'Radar e Índice Compuesto',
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
              { icon: Crosshair, title: 'Índice compuesto', text: 'Resume en una sola barra el promedio simple de los 5 servicios.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura Integral de Servicios · ${meta.name}`} placement="up">
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Radar size={14} strokeWidth={2.2} />
                  <strong>Índice compuesto de servicios</strong>
                </div>
                <p>
                  {meta.name} alcanza un índice compuesto de <mark>{fmtPct(curComposite)}</mark> (vs{' '}
                  <mark>{fmtPct(natComposite)}</mark> nacional), con una amplitud interna de{' '}
                  <mark>{((topSrv.val - lowSrv.val) * 100).toFixed(1)} pp</mark> entre su servicio más cubierto (
                  <strong>{topSrv.label}</strong>) y el más rezagado (<strong>{lowSrv.label}</strong>).
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>Fórmula del índice compuesto</strong>
                </div>
                <div className="edu-pop-formula">
                  Índice = (% Elec. + % Agua + % Excretas + % Basura + % Gas) ÷ 5
                </div>
              </div>
            </EduPopover>
          }
        >
          <RadarChart
            className="srv-radar-svg"
            axes={[
              { label: 'Electricidad', val: curRates.pctElec, nat: natRates.pctElec },
              { label: 'Agua', val: curRates.pctAgua, nat: natRates.pctAgua },
              { label: 'Excretas', val: curRates.pctExcretas, nat: natRates.pctExcretas },
              { label: 'Basura', val: curRates.pctBasura, nat: natRates.pctBasura },
              { label: 'Gas Directo', val: curRates.pctGas, nat: natRates.pctGas },
            ]}
          />
          <div className="u-mt-8">
            <BulletChart
              title="Índice Compuesto (5 Servicios)"
              value={curComposite * 100}
              valueFormatted={fmtPct(curComposite)}
              target={natComposite * 100}
              max={100}
              zones={SRV_ZONES}
              barColor="var(--accent-ink)"
              stageBadge={compStage}
            />
          </div>
          <div className="stat-ledger no-bottom u-mt-8">
            <div className="ledger-item"><span className="ledger-lbl">Electricidad</span><span className="ledger-val ledger-val-sm">{fmtPct(curRates.pctElec)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Agua</span><span className="ledger-val ledger-val-sm">{fmtPct(curRates.pctAgua)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Excretas</span><span className="ledger-val ledger-val-sm">{fmtPct(curRates.pctExcretas)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Basura</span><span className="ledger-val ledger-val-sm">{fmtPct(curRates.pctBasura)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Gas</span><span className="ledger-val ledger-val-sm">{fmtPct(curRates.pctGas)}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Continuidad del Servicio: Agua vs Basura (Escala 1–6)"
          description="Comparativa por nivel ordinal (Frec. 1 mayor continuidad · Frec. 6 mayor intermitencia)."
          info={{
            title: 'Columnas Agrupadas de Continuidad',
            badge: 'Escala 1 a 6',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Servicio de Agua', color: '#0A83B8' },
                { label: 'Recolección de Basura', color: '#C26B24' },
              ],
            },
            summary: 'Contrasta el porcentaje de viviendas en cada nivel de continuidad para Agua y Basura.',
            steps: [
              { icon: Activity, title: 'Frec. 1–2 (verde)', text: 'Niveles de mayor continuidad y regularidad del servicio.' },
              { icon: Layers, title: 'Frec. 5–6 (rojo)', text: 'Niveles de intermitencia crítica o racionamiento severo.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura de Continuidad · ${meta.name}`} placement="up">
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Activity size={14} strokeWidth={2.2} />
                  <strong>Regularidad en Agua y Basura</strong>
                </div>
                <p>
                  En {meta.name}, la alta continuidad (<code>Frec. 1–2</code>) cubre{' '}
                  <mark>{fmtPct(frecAgua.highPct)}</mark> en agua y <mark>{fmtPct(frecBasura.highPct)}</mark> en
                  recolección de basura, mientras que la intermitencia crítica (<code>Frec. 5–6</code>) alcanza{' '}
                  <mark>{fmtPct(frecAgua.lowPct)}</mark> en agua y <mark>{fmtPct(frecBasura.lowPct)}</mark> en basura.
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Uso en gestión de infraestructura</strong>
                </div>
                <p>
                  Comparar ambas distribuciones nivel a nivel revela si el territorio concentra su regularidad en
                  <code>Frec. 1</code> o si el servicio se desplaza hacia niveles intermedios e intermitentes.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="adv-chart-legend u-mb-4">
            <span className="legend-dot"><span className="swatch" style={{ background: '#0A83B8' }} /> Agua</span>
            <span className="legend-dot"><span className="swatch" style={{ background: '#C26B24' }} /> Basura</span>
          </div>

          <svg className="srv-grouped-svg" viewBox={`0 0 ${grpW} ${grpH}`} role="img" aria-label="Continuidad de Agua vs Basura por frecuencia 1 a 6">
            {gYTicks.map((t) => {
              const y = gPadT + gPlotH * (1 - t / yCeiling);
              return (
                <g key={t}>
                  <line x1={gPadL} y1={y} x2={grpW - gPadR} y2={y} stroke={t === 0 ? 'var(--hairline-strong)' : 'var(--hairline)'} strokeWidth="1" />
                  <text x={gPadL - 6} y={y + 3.5} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
                    {t.toFixed(0)}%
                  </text>
                </g>
              );
            })}

            {frecAgua.items.map((ag, i) => {
              const ba = frecBasura.items[i];
              const pctA = (ag.val / frecAgua.total) * 100;
              const pctB = (ba.val / frecBasura.total) * 100;
              const hA = Math.max(3, (pctA / yCeiling) * gPlotH);
              const hB = Math.max(3, (pctB / yCeiling) * gPlotH);
              const slotX = gPadL + i * gSlotW;
              const barW = Math.min(34, (gSlotW - 22) / 2);
              const pairGap = 5;
              const pairStart = slotX + (gSlotW - (barW * 2 + pairGap)) / 2;
              const yA = gPadT + gPlotH - hA;
              const yB = gPadT + gPlotH - hB;
              return (
                <g key={ag.code}>
                  <g className="u-pointer">
                    <title>{`Agua · ${ag.label}: ${pctA.toFixed(1)}% (${fmtInt(ag.val)} viv.)`}</title>
                    <rect x={pairStart} y={yA} width={barW} height={hA} rx="3" fill="#0A83B8" />
                    <text x={pairStart + barW / 2} y={yA - 5} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fontWeight="700" fill="#0A83B8">
                      {pctA.toFixed(1)}
                    </text>
                  </g>
                  <g className="u-pointer">
                    <title>{`Basura · ${ba.label}: ${pctB.toFixed(1)}% (${fmtInt(ba.val)} viv.)`}</title>
                    <rect x={pairStart + barW + pairGap} y={yB} width={barW} height={hB} rx="3" fill="#C26B24" />
                    <text x={pairStart + barW + pairGap + barW / 2} y={yB - 5} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fontWeight="700" fill="#C26B24">
                      {pctB.toFixed(1)}
                    </text>
                  </g>
                  {/* Indicador ordinal verde -> rojo bajo cada grupo */}
                  <rect x={pairStart} y={gPadT + gPlotH + 6} width={barW * 2 + pairGap} height="4" rx="2" fill={FREQ_COLORS[i]} />
                  <text x={slotX + gSlotW / 2} y={grpH - 12} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--ink-primary)">
                    {ag.label}
                  </text>
                  <text x={slotX + gSlotW / 2} y={grpH - 1} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="var(--ink-tertiary)">
                    {i === 0 ? 'Mayor' : i === 5 ? 'Menor' : ''}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="stat-ledger no-bottom cols-4 u-mt-6">
            <div className="ledger-item" style={{ '--ledger-accent': '#1E7A4C' } as React.CSSProperties}>
              <span className="ledger-lbl">Agua Alta (1–2)</span>
              <span className="ledger-val ledger-val-sm">{fmtPct(frecAgua.highPct)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': '#B93838' } as React.CSSProperties}>
              <span className="ledger-lbl">Agua Interm. (5–6)</span>
              <span className="ledger-val ledger-val-sm">{fmtPct(frecAgua.lowPct)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': '#1E7A4C' } as React.CSSProperties}>
              <span className="ledger-lbl">Basura Alta (1–2)</span>
              <span className="ledger-val ledger-val-sm">{fmtPct(frecBasura.highPct)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': '#B93838' } as React.CSSProperties}>
              <span className="ledger-lbl">Basura Interm. (5–6)</span>
              <span className="ledger-val ledger-val-sm">{fmtPct(frecBasura.lowPct)}</span>
            </div>
          </div>
        </ChartPanel>
      </div>

      <ChartPanel
        title={`Treemap de Modalidades de Servicios · ${MOD_CONFIG[modTab].title}`}
        description={
          modScale === 'readable'
            ? 'Escala visual suavizada para leer todas las categorías · Valores reales, viviendas y referencia nacional en cada bloque.'
            : 'Proporción real del área por modalidad censal · Pasa el cursor sobre los bloques pequeños para ver el detalle.'
        }
        info={{
          title: 'Treemap de Modalidades',
          badge: MOD_CONFIG[modTab].title,
          summary: 'Desglosa todas las modalidades registradas de abastecimiento y eliminación por servicio.',
          steps: [
            { icon: Layers, title: 'Escala Legible vs Real', text: 'Legible suaviza las diferencias extremas para ver todos los códigos; Real muestra el área exacta.' },
            { icon: Gauge, title: '4 Servicios completos', text: 'Alterna entre Abastecimiento de Agua, Electricidad, Excretas y Basura.' },
          ],
        }}
        allowSvgExport
        headerRight={
          <div className="srv-mod-controls">
            <div className="segmented">
              <button type="button" className={modScale === 'readable' ? 'active' : ''} onClick={() => setModScale('readable')}>Legible</button>
              <button type="button" className={modScale === 'real' ? 'active' : ''} onClick={() => setModScale('real')}>Real</button>
            </div>
            <div className="segmented">
              <button type="button" className={modTab === 'agua' ? 'active' : ''} onClick={() => setModTab('agua')}>Agua ({modAgua.activeCount})</button>
              <button type="button" className={modTab === 'elec' ? 'active' : ''} onClick={() => setModTab('elec')}>Elec. ({modElec.activeCount})</button>
              <button type="button" className={modTab === 'excretas' ? 'active' : ''} onClick={() => setModTab('excretas')}>Excretas ({modExcretas.activeCount})</button>
              <button type="button" className={modTab === 'basura' ? 'active' : ''} onClick={() => setModTab('basura')}>Basura ({modBasura.activeCount})</button>
            </div>
          </div>
        }
        extraTools={
          <EduPopover title={`Lectura de Modalidades · ${meta.name}`} placement="up">
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Layers size={14} strokeWidth={2.2} />
                <strong>Modalidades predominantes en {meta.name}</strong>
              </div>
              <p>
                La modalidad principal en <strong>abastecimiento de agua</strong> concentra{' '}
                <mark>{fmtPct(modAgua.topPct)}</mark> ({modAgua.topLabel}); en <strong>electricidad</strong> alcanza{' '}
                <mark>{fmtPct(modElec.topPct)}</mark> ({modElec.topLabel}); en <strong>excretas</strong> llega a{' '}
                <mark>{fmtPct(modExcretas.topPct)}</mark> ({modExcretas.topLabel}); y en <strong>basura</strong>{' '}
                <mark>{fmtPct(modBasura.topPct)}</mark> ({modBasura.topLabel}).
              </p>
            </div>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <GraduationCap size={14} strokeWidth={2.2} />
                <strong>¿Por qué un Treemap suavizado?</strong>
              </div>
              <p>
                Cuando la modalidad principal supera el 70–85%, las fuentes secundarias y soluciones precarias
                desaparecen en una barra lineal. La escala suavizada permite inspeccionar simultáneamente todos los
                códigos con sus cifras reales y su contraste nacional.
              </p>
            </div>
          </EduPopover>
        }
      >
        <TreemapChart items={activeMod.items} height={205} scaleMode={modScale} />
        <div className="stat-ledger no-bottom cols-4 u-mt-8">
          <div className="ledger-item">
            <span className="ledger-lbl"><Droplets size={11} strokeWidth={2.2} /> Predom. Agua</span>
            <span className="ledger-val">{fmtPct(modAgua.topPct)}</span>
            <span className="ledger-sub">{modAgua.topLabel} · {fmtCompact(modAgua.topVal)} viv.</span>
          </div>
          <div className="ledger-item">
            <span className="ledger-lbl"><Zap size={11} strokeWidth={2.2} /> Predom. Elec.</span>
            <span className="ledger-val">{fmtPct(modElec.topPct)}</span>
            <span className="ledger-sub">{modElec.topLabel} · {fmtCompact(modElec.topVal)} viv.</span>
          </div>
          <div className="ledger-item">
            <span className="ledger-lbl"><Layers size={11} strokeWidth={2.2} /> Predom. Excretas</span>
            <span className="ledger-val">{fmtPct(modExcretas.topPct)}</span>
            <span className="ledger-sub">{modExcretas.topLabel} · {fmtCompact(modExcretas.topVal)} viv.</span>
          </div>
          <div className="ledger-item">
            <span className="ledger-lbl"><Trash2 size={11} strokeWidth={2.2} /> Predom. Basura</span>
            <span className="ledger-val">{fmtPct(modBasura.topPct)}</span>
            <span className="ledger-sub">{modBasura.topLabel} · {fmtCompact(modBasura.topVal)} viv.</span>
          </div>
        </div>
      </ChartPanel>
    </div>
  );
}
