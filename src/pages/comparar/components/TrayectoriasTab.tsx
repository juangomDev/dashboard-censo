import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { GitCompare, MousePointerClick, Pause, Play, TrendingUp, X, ZoomIn } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import type { CensusTableKey, CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import {
  computeDemografia,
  computeServiciosRates,
  filterRowsByGeo,
  fmtInt,
  getTerritoryMeta,
  groupRowsByKey,
  num,
  sumColumns,
} from '../../../services/data/aggregator';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { computeGapStats } from '../logic/compararMetrics';
import {
  BubblePlayerChart,
  QuadrantChangeChart,
  TerritorialGapChart,
  type BubbleTerritory,
  type QuadrantDeltaItem,
} from './TrayectoriasCharts';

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

const PRESETS: ReadonlyArray<{ label: string; x: AxisKey; y: AxisKey }> = [
  { label: 'Internet vs Univ.', x: 'internet', y: 'univ' },
  { label: 'Agua vs Electricidad', x: 'agua', y: 'elec' },
  { label: 'Edad vs Ocupación', x: 'edad', y: 'ocup' },
  { label: 'Gas vs Internet', x: 'gas', y: 'internet' },
];

const EMPTY: GeoRowBase[] = [];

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

interface TrayectoriasTabProps {
  geo: GeoFilter;
  onChangeGeo: (next: GeoFilter) => void;
  allYears: readonly CensusYear[];
  yearB: CensusYear;
  terByYear: Record<CensusYear, GeoRowBase[]>;
}

export const TrayectoriasTab = memo(function TrayectoriasTab({
  geo,
  onChangeGeo,
  allYears,
  yearB,
  terByYear,
}: TrayectoriasTabProps) {
  const [axisX, setAxisX] = useState<AxisKey>('internet');
  const [axisY, setAxisY] = useState<AxisKey>('univ');
  const [activeYearIdx, setActiveYearIdx] = useState<number>(() => Math.max(0, allYears.length - 1));
  const [isPlaying, setIsPlaying] = useState(false);
  const [hoveredCod, setHoveredCod] = useState<string | null>(null);
  const [pinnedCod, setPinnedCod] = useState<string | null>(null);

  const safeYearIdx = Math.min(activeYearIdx, Math.max(0, allYears.length - 1));
  const activeYear = allYears[safeYearIdx] || yearB;

  useEffect(() => {
    if (!isPlaying || allYears.length < 2) return;
    const id = window.setInterval(() => {
      setActiveYearIdx((prev) => (prev + 1) % allYears.length);
    }, 1500);
    return () => window.clearInterval(id);
  }, [isPlaying, allYears.length]);

  const handleTogglePlay = () => {
    if (!isPlaying && safeYearIdx === allYears.length - 1) {
      setActiveYearIdx(0);
    }
    setIsPlaying((p) => !p);
  };

  const handlePin = useCallback((cod: string) => {
    setPinnedCod((prev) => (prev === cod ? null : cod));
  }, []);

  const tableX = axisKeyToTable(axisX);
  const tableY = axisKeyToTable(axisY);
  const qMultiX = useMultiCensusTable(tableX, allYears, tableX !== 'territorio');
  const qMultiY = useMultiCensusTable(tableY, allYears, tableY !== 'territorio' && tableY !== tableX);

  const dataXByYear = tableX === 'territorio' ? terByYear : qMultiX.dataByYear;
  const dataYByYear = tableY === 'territorio' ? terByYear : tableY === tableX ? dataXByYear : qMultiY.dataByYear;

  const levelKeyField: 'cod_entidad' | 'cod_municipio' | 'cod_parroquia' = !geo.ent
    ? 'cod_entidad'
    : !geo.mun
      ? 'cod_municipio'
      : 'cod_parroquia';

  const terRefRows = terByYear[yearB]?.length ? terByYear[yearB] : EMPTY;
  const meta = useMemo(() => getTerritoryMeta(terRefRows, geo), [terRefRows, geo]);

  const { scopeLabel, territories, movers, quadrantItems, xGapStats, yGapStats } = useMemo(() => {
    const scopeFilter: GeoFilter = { ent: !geo.ent ? '' : geo.ent, mun: !geo.mun ? '' : geo.mun, par: '' };
    const scopedTer = filterRowsByGeo(terRefRows, scopeFilter);

    const units: Array<{ id: string; name: string }> = !geo.ent
      ? [...new Map(scopedTer.map((r) => [r.cod_entidad, r.entidad])).entries()].map(([id, name]) => ({ id, name }))
      : !geo.mun
        ? [...new Map(scopedTer.map((r) => [r.cod_municipio, r.municipio])).entries()].map(([id, name]) => ({ id, name }))
        : scopedTer.map((r) => ({ id: r.cod_parroquia, name: r.parroquia }));

    const terByYearCode: Record<string, Map<string, GeoRowBase[]>> = {};
    const xByYearCode: Record<string, Map<string, GeoRowBase[]>> = {};
    const yByYearCode: Record<string, Map<string, GeoRowBase[]>> = {};
    for (const y of allYears) {
      terByYearCode[y] = groupRowsByKey(filterRowsByGeo(terByYear[y] || EMPTY, scopeFilter), levelKeyField);
      xByYearCode[y] =
        tableX === 'territorio'
          ? terByYearCode[y]
          : groupRowsByKey(filterRowsByGeo(dataXByYear[y] || EMPTY, scopeFilter), levelKeyField);
      yByYearCode[y] =
        tableY === 'territorio'
          ? terByYearCode[y]
          : tableY === tableX
            ? xByYearCode[y]
            : groupRowsByKey(filterRowsByGeo(dataYByYear[y] || EMPTY, scopeFilter), levelKeyField);
    }

    const list: BubbleTerritory[] = units
      .map((u) => {
        const pts = [];
        for (const y of allYears) {
          const xv = calcSingleAxisValue(axisX, xByYearCode[y]?.get(u.id) || EMPTY);
          const yv = calcSingleAxisValue(axisY, yByYearCode[y]?.get(u.id) || EMPTY);
          const pob = num(sumColumns(terByYearCode[y]?.get(u.id) || EMPTY), 'total_personas');
          if (xv !== null && yv !== null && pob > 0) {
            pts.push({ year: y, x: xv, y: yv, pob });
          }
        }
        return { cod: u.id, name: u.name, points: pts };
      })
      .filter((t) => t.points.length > 0);

    const deltas: Array<QuadrantDeltaItem & { dist: number }> = list
      .filter((t) => t.points.length >= 2)
      .map((t) => {
        const p0 = t.points[0];
        const pN = t.points[t.points.length - 1];
        const dx = pN.x - p0.x;
        const dy = pN.y - p0.y;
        return { cod: t.cod, name: t.name, dx, dy, dist: Math.hypot(dx, dy) };
      })
      .sort((a, b) => b.dist - a.dist);

    const label = !geo.ent
      ? `${units.length} Entidades Federales`
      : !geo.mun
        ? `Municipios de ${meta.entName}`
        : `Parroquias de ${meta.munName}`;

    return {
      scopeLabel: label,
      territories: list,
      movers: deltas,
      quadrantItems: deltas,
      xGapStats: computeGapStats(list, allYears, (p) => p.x),
      yGapStats: computeGapStats(list, allYears, (p) => p.y),
    };
  }, [geo.ent, geo.mun, terRefRows, terByYear, allYears, dataXByYear, dataYByYear, tableX, tableY, levelKeyField, axisX, axisY, meta.entName, meta.munName]);

  const handleDrillDown = useCallback(
    (cod: string) => {
      setPinnedCod(null);
      if (!geo.ent) onChangeGeo({ ent: cod, mun: '', par: '' });
      else if (!geo.mun) onChangeGeo({ ent: geo.ent, mun: cod, par: '' });
      else onChangeGeo({ ...geo, par: cod });
    },
    [geo, onChangeGeo]
  );

  const cfgX = AXES[axisX];
  const cfgY = AXES[axisY];
  const pinnedTerritory = pinnedCod ? territories.find((t) => t.cod === pinnedCod) || null : null;

  return (
    <div className="stack">
      {/* Fila 1: Reproductor de Burbujas estilo Hans Rosling + Inspector / Ranking sincronizado */}
      <div className="grid-asymmetric grid-stretch">
        <ChartPanel
          title={`Reproductor de Burbujas · ${scopeLabel}`}
          allowSvgExport
          headerRight={
            <div className="ic-pyr-card-tools">
              <select aria-label="Variable eje X" value={axisX} onChange={(e) => setAxisX(e.target.value as AxisKey)} className="ic-axis-sel">
                {Object.entries(AXES).map(([k, c]) => (
                  <option key={k} value={k}>X: {c.short}</option>
                ))}
              </select>
              <select aria-label="Variable eje Y" value={axisY} onChange={(e) => setAxisY(e.target.value as AxisKey)} className="ic-axis-sel">
                {Object.entries(AXES).map(([k, c]) => (
                  <option key={k} value={k}>Y: {c.short}</option>
                ))}
              </select>
            </div>
          }
          info={{
            title: 'Reproductor Intercensal (Hans Rosling)',
            badge: `Censo ${activeYear}`,
            visual: {
              kind: 'legend',
              items: [
                { label: `Alto ${cfgX.short} y ${cfgY.short}`, color: 'var(--status-ok)' },
                { label: 'Rezago en ambos', color: 'var(--female-color)' },
              ],
            },
            summary: 'Cada burbuja es un territorio; su tamaño representa la población. Dale a Reproducir para ver cómo se mueven entre censos, o haz clic en una burbuja para ver su estela individual.',
            steps: [
              { icon: Play, title: 'Animación temporal', text: 'Reproduce automáticamente 2001 → 2011 → 2024 o salta a cualquier año.' },
              { icon: MousePointerClick, title: 'Estela individual', text: 'Haz clic en una burbuja o en la lista derecha para fijar solo su recorrido sin ruido visual.' },
            ],
          }}
        >
          {/* Barra compacta de reproducción + presets */}
          <div className="rosling-controls">
            <div className="rosling-play-group">
              <button
                type="button"
                className={`rosling-play-btn${isPlaying ? ' is-playing' : ''}`}
                onClick={handleTogglePlay}
              >
                {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
              </button>
              <div className="segmented is-compact" role="tablist" aria-label="Año activo del reproductor">
                {allYears.map((y, idx) => (
                  <button
                    key={y}
                    type="button"
                    className={idx === safeYearIdx ? 'active' : ''}
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveYearIdx(idx);
                    }}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>

            <div className="scatter-presets">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`preset-pill${axisX === p.x && axisY === p.y ? ' active' : ''}`}
                  onClick={() => {
                    setAxisX(p.x);
                    setAxisY(p.y);
                  }}
                >
                  {p.label}
                </button>
              ))}
              {(qMultiX.isAnyLoading || qMultiY.isAnyLoading) && <span className="sync-pill">Sincronizando…</span>}
            </div>
          </div>

          <BubblePlayerChart
            territories={territories}
            activeYear={activeYear}
            xLabel={cfgX.label}
            yLabel={cfgY.label}
            xShort={cfgX.short}
            yShort={cfgY.short}
            xUnit={cfgX.unit}
            yUnit={cfgY.unit}
            pinnedCod={pinnedCod}
            hoveredCod={hoveredCod}
            onHover={setHoveredCod}
            onPin={handlePin}
          />
        </ChartPanel>

        <ChartPanel
          className="ranking-panel"
          title={pinnedTerritory ? `Trayectoria · ${pinnedTerritory.name}` : 'Desplazamientos (2001 → 2024)'}
          description={
            pinnedTerritory
              ? `Evolución exacta de ${cfgX.short} y ${cfgY.short}`
              : `Pasa el cursor para ver estela · Clic para fijar`
          }
          headerRight={
            pinnedTerritory ? (
              <div className="ic-pyr-card-tools">
                {!geo.mun && (
                  <button
                    type="button"
                    className="btn-pyr-xs"
                    onClick={() => handleDrillDown(pinnedTerritory.cod)}
                    title={`Entrar a ${pinnedTerritory.name}`}
                  >
                    <ZoomIn size={11} /> Zoom
                  </button>
                )}
                <button type="button" className="btn-pyr-xs" onClick={() => setPinnedCod(null)}>
                  <X size={11} /> Ver todos
                </button>
              </div>
            ) : undefined
          }
          info={{
            title: 'Inspector de Desplazamiento',
            badge: allYears.join(' → '),
            summary: 'Muestra los territorios ordenados por cambio combinado en X e Y. Al seleccionar uno, detalla sus 3 censos.',
            steps: [{ icon: TrendingUp, title: 'Fijar estela', text: 'Haz clic en cualquier fila para resaltar únicamente ese territorio en todas las gráficas.' }],
          }}
        >
          {pinnedTerritory ? (
            <div className="rosling-inspector">
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Censo</th>
                      <th className="num">{cfgX.short}</th>
                      <th className="num">{cfgY.short}</th>
                      <th className="num">Población</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pinnedTerritory.points.map((pt) => (
                      <tr key={pt.year} className={pt.year === activeYear ? 'is-active-row' : undefined}>
                        <td><strong>{pt.year}</strong></td>
                        <td className="num mono">{`${pt.x.toFixed(1)}${cfgX.unit}`}</td>
                        <td className="num mono">{`${pt.y.toFixed(1)}${cfgY.unit}`}</td>
                        <td className="num mono">{fmtInt(pt.pob)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {pinnedTerritory.points.length >= 2 && (() => {
                const p0 = pinnedTerritory.points[0];
                const pN = pinnedTerritory.points[pinnedTerritory.points.length - 1];
                const dx = pN.x - p0.x;
                const dy = pN.y - p0.y;
                return (
                  <div className="stat-ledger no-bottom cols-2 u-mt-8">
                    <div className="ledger-item">
                      <span className="ledger-lbl">{`Δ ${cfgX.short} (${p0.year}→${pN.year})`}</span>
                      <span className={`ledger-val ${dx >= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                        {`${dx >= 0 ? '+' : ''}${dx.toFixed(1)}${cfgX.unit}`}
                      </span>
                    </div>
                    <div className="ledger-item">
                      <span className="ledger-lbl">{`Δ ${cfgY.short} (${p0.year}→${pN.year})`}</span>
                      <span className={`ledger-val ${dy >= 0 ? 'u-text-ok' : 'u-text-female'}`}>
                        {`${dy >= 0 ? '+' : ''}${dy.toFixed(1)}${cfgY.unit}`}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="ranking-scroll-wrap">
              <div className="ranking-scroll">
                <div className="rosling-rank-head">
                  <span>Territorio</span>
                  <span className="num">{`Δ ${cfgX.short}`}</span>
                  <span className="num">{`Δ ${cfgY.short}`}</span>
                </div>
                {movers.map((m) => (
                  <button
                    key={m.cod}
                    type="button"
                    className={`rank-row rosling-rank-row${hoveredCod === m.cod ? ' is-hovered' : ''}`}
                    onMouseEnter={() => setHoveredCod(m.cod)}
                    onMouseLeave={() => setHoveredCod(null)}
                    onClick={() => handlePin(m.cod)}
                  >
                    <span className="rosling-rank-name">{m.name}</span>
                    <span className={`mono num ${m.dx >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                      {`${m.dx >= 0 ? '+' : ''}${m.dx.toFixed(1)}${cfgX.unit}`}
                    </span>
                    <span className={`mono num ${m.dy >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                      {`${m.dy >= 0 ? '+' : ''}${m.dy.toFixed(1)}${cfgY.unit}`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </ChartPanel>
      </div>

      {/* Fila 2: 2 gráficas complementarias sincronizadas con el mismo par X / Y */}
      <div className="grid-2 grid-stretch">
        <ChartPanel
          title={`4 Cuadrantes de Cambio (Δ ${cfgX.short} vs Δ ${cfgY.short})`}
          description={`Balance neto del primer al último censo disponible · Clic para fijar territorio`}
          allowSvgExport
          info={{
            title: 'Cuadrantes de Variación',
            badge: allYears.join(' → '),
            summary: 'Separa de inmediato qué territorios avanzaron en ambas variables (verde), solo en una (azul) o retrocedieron en ambas (rojo).',
            steps: [{ icon: GitCompare, title: 'Sincronizado', text: 'Al pasar el cursor o hacer clic aquí, se resalta la misma burbuja en el reproductor superior.' }],
          }}
        >
          <QuadrantChangeChart
            items={quadrantItems}
            xShort={cfgX.short}
            yShort={cfgY.short}
            xUnit={cfgX.unit}
            yUnit={cfgY.unit}
            hoveredCod={hoveredCod}
            pinnedCod={pinnedCod}
            onHover={setHoveredCod}
            onPin={handlePin}
          />
        </ChartPanel>

        <ChartPanel
          title={`Brecha Territorial · Mínimo, Promedio y Máximo (${allYears.join(' · ')})`}
          description={`Mide si la distancia entre el territorio más alto y el más bajo se cerró (↓) o se amplió (↑)`}
          info={{
            title: 'Convergencia o Divergencia Territorial',
            badge: allYears.join(' · '),
            summary: 'Muestra el rango completo entre el valor mínimo y máximo en cada censo, junto con el promedio territorial.',
            steps: [{ icon: TrendingUp, title: 'Lectura de brecha', text: 'Si la amplitud (Máx − Mín) baja, los territorios se están nivelando; si sube, la desigualdad creció.' }],
          }}
        >
          <TerritorialGapChart
            xShort={cfgX.short}
            xUnit={cfgX.unit}
            xStats={xGapStats}
            yShort={cfgY.short}
            yUnit={cfgY.unit}
            yStats={yGapStats}
          />
        </ChartPanel>
      </div>
    </div>
  );
});
