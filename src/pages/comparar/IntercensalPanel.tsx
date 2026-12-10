import { lazy, Suspense, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { PageError, PageLoading } from '../../components/charts/ChartPanel';
import { useCensusCatalog, useMultiCensusTable } from '../../hooks/useCensusQueries';
import { getTerritoryMeta } from '../../services/data/aggregator';
import { checkTerritorialComparability, sortEditionsChrono } from '../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../services/data/types';
import { CompararRail, type CompararView, type IntercensalSubTab } from './components/CompararRail';

const FlechasTab = lazy(() => import('./components/FlechasTab').then((m) => ({ default: m.FlechasTab })));
const PiramideTab = lazy(() => import('./components/PiramideTab').then((m) => ({ default: m.PiramideTab })));
const MapaCambioTab = lazy(() => import('./components/MapaCambioTab').then((m) => ({ default: m.MapaCambioTab })));
const EducacionIntercensalTab = lazy(() =>
  import('./components/EducacionIntercensalTab').then((m) => ({ default: m.EducacionIntercensalTab }))
);
const ViviendaIntercensalTab = lazy(() =>
  import('./components/ViviendaIntercensalTab').then((m) => ({ default: m.ViviendaIntercensalTab }))
);
const ServiciosIntercensalTab = lazy(() =>
  import('./components/ServiciosIntercensalTab').then((m) => ({ default: m.ServiciosIntercensalTab }))
);
const HogaresIntercensalTab = lazy(() =>
  import('./components/HogaresIntercensalTab').then((m) => ({ default: m.HogaresIntercensalTab }))
);
const TrayectoriasTab = lazy(() =>
  import('./components/TrayectoriasTab').then((m) => ({ default: m.TrayectoriasTab }))
);
const SerieTab = lazy(() => import('./components/SerieTab').then((m) => ({ default: m.SerieTab })));
const TablaTab = lazy(() => import('./components/TablaTab').then((m) => ({ default: m.TablaTab })));

const EMPTY_ROWS: GeoRowBase[] = [];

interface IntercensalPanelProps {
  activeSubTab: IntercensalSubTab;
  onSelectView: (view: CompararView) => void;
}

export function IntercensalPanel({ activeSubTab, onSelectView }: IntercensalPanelProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const editions = useCensusCatalog();
  const allYears = useMemo(() => sortEditionsChrono(editions).map((e) => e.year), [editions]);

  const geo: GeoFilter = useMemo(
    () => ({
      ent: searchParams.get('ent') || '',
      mun: searchParams.get('mun') || '',
      par: searchParams.get('par') || '',
    }),
    [searchParams]
  );

  const setGeo = useCallback(
    (next: GeoFilter) => {
      const p = new URLSearchParams(searchParams);
      if (next.ent) p.set('ent', next.ent);
      else p.delete('ent');
      if (next.mun) p.set('mun', next.mun);
      else p.delete('mun');
      if (next.par) p.set('par', next.par);
      else p.delete('par');
      setSearchParams(p, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const latestYear = allYears[allYears.length - 1] || '2024';
  const qTer = useMultiCensusTable('territorio', allYears, true);

  const terRefRows = qTer.dataByYear[latestYear]?.length ? qTer.dataByYear[latestYear] : EMPTY_ROWS;

  const entidades = useMemo(
    () =>
      [...new Map(terRefRows.map((r) => [r.cod_entidad, r.entidad])).entries()].sort((a, b) =>
        a[1].localeCompare(b[1])
      ),
    [terRefRows]
  );

  const municipios = useMemo(() => {
    if (!geo.ent) return [];
    return [
      ...new Map(
        terRefRows.filter((r) => r.cod_entidad === geo.ent).map((r) => [r.cod_municipio, r.municipio])
      ).entries(),
    ].sort((a, b) => a[1].localeCompare(b[1]));
  }, [terRefRows, geo.ent]);

  const parroquias = useMemo(() => {
    if (!geo.mun) return [];
    return terRefRows
      .filter((r) => r.cod_municipio === geo.mun)
      .sort((a, b) => a.parroquia.localeCompare(b.parroquia));
  }, [terRefRows, geo.mun]);

  const missingYears = useMemo(
    () => checkTerritorialComparability(qTer.dataByYear, allYears, geo),
    [qTer.dataByYear, allYears, geo]
  );

  const territoryName = useMemo(() => getTerritoryMeta(terRefRows, geo).name, [terRefRows, geo]);

  if (qTer.isLoading && terRefRows.length === 0) {
    return <PageLoading label="Cargando datos base intercensales..." />;
  }
  if (qTer.error) {
    return <PageError message={qTer.error.message} />;
  }

  return (
    <div className="stack">
      {/* Cabecera compacta de 1 sola fila: Título a la izquierda + Filtros geográficos a la derecha */}
      <header className="ic-header-bar">
        <h1 className="territory-title">Comparar Censos ({allYears.join(' · ')})</h1>

        <div className="ic-geo-group">
          <select
            aria-label="Entidad Federal"
            value={geo.ent}
            onChange={(e) => setGeo({ ent: e.target.value, mun: '', par: '' })}
          >
            <option value="">Toda Venezuela</option>
            {entidades.map(([c, n]) => (
              <option key={c} value={c}>
                {n}
              </option>
            ))}
          </select>
          <select
            aria-label="Municipio"
            value={geo.mun}
            disabled={!geo.ent}
            onChange={(e) => setGeo({ ...geo, mun: e.target.value, par: '' })}
          >
            <option value="">Todos municipios</option>
            {municipios.map(([c, n]) => (
              <option key={c} value={c}>
                {n}
              </option>
            ))}
          </select>
          <select
            aria-label="Parroquia"
            value={geo.par}
            disabled={!geo.mun}
            onChange={(e) => setGeo({ ...geo, par: e.target.value })}
          >
            <option value="">Todas parroquias</option>
            {parroquias.map((p) => (
              <option key={p.cod_parroquia} value={p.cod_parroquia}>
                {p.parroquia}
              </option>
            ))}
          </select>
        </div>
      </header>
      <div className="tricolor-divider" aria-hidden="true" />

      {/* Alerta automática de comparabilidad territorial */}
      {missingYears.length > 0 && (
        <div className="ic-alert" role="status">
          <AlertTriangle size={15} strokeWidth={2.2} />
          <span>
            <strong>Aviso de comparabilidad territorial:</strong> {territoryName} no tiene registro en{' '}
            {missingYears.map((y) => `Censo ${y}`).join(', ')} (división creada posteriormente). Los valores ausentes se muestran como{' '}
            <strong>N/D</strong> para evitar tasas distorsionadas.
          </span>
        </div>
      )}

      {/* Workspace con menú lateral permanente de solo íconos + vistas lazy-loaded */}
      <div className="ic-workspace">
        <CompararRail activeView={activeSubTab} allYears={allYears} onSelectView={onSelectView} />

        <div className="ic-workspace-main">
          <Suspense fallback={<PageLoading label="Cargando vista comparativa..." />}>
            {activeSubTab === 'flechas' && (
              <FlechasTab geo={geo} territoryName={territoryName} allYears={allYears} terByYear={qTer.dataByYear} />
            )}
            {activeSubTab === 'piramide' && (
              <PiramideTab geo={geo} territoryName={territoryName} allYears={allYears} />
            )}
            {activeSubTab === 'mapa' && (
              <MapaCambioTab geo={geo} onChangeGeo={setGeo} allYears={allYears} terByYear={qTer.dataByYear} />
            )}
            {activeSubTab === 'educacion' && (
              <EducacionIntercensalTab geo={geo} territoryName={territoryName} allYears={allYears} />
            )}
            {activeSubTab === 'vivienda' && (
              <ViviendaIntercensalTab geo={geo} territoryName={territoryName} allYears={allYears} />
            )}
            {activeSubTab === 'servicios' && (
              <ServiciosIntercensalTab geo={geo} territoryName={territoryName} allYears={allYears} />
            )}
            {activeSubTab === 'hogares' && (
              <HogaresIntercensalTab geo={geo} territoryName={territoryName} allYears={allYears} />
            )}
            {activeSubTab === 'trayectorias' && (
              <TrayectoriasTab
                geo={geo}
                onChangeGeo={setGeo}
                allYears={allYears}
                yearB={latestYear}
                terByYear={qTer.dataByYear}
              />
            )}
            {activeSubTab === 'serie' && (
              <SerieTab geo={geo} allYears={allYears} terByYear={qTer.dataByYear} />
            )}
            {activeSubTab === 'tabla' && (
              <TablaTab geo={geo} territoryName={territoryName} allYears={allYears} terByYear={qTer.dataByYear} />
            )}
          </Suspense>
        </div>
      </div>
    </div>
  );
}
