import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Building2, Home, Layers, Scale, Table2, TrendingUp, UserCheck, Users } from 'lucide-react';
import { PageError, PageLoading } from '../../components/charts/ChartPanel';
import type { CensusYear } from '../../config/env';
import { useCensusCatalog, useMultiCensusTable } from '../../hooks/useCensusQueries';
import { filterRowsByGeo, fmtDec, fmtInt, getTerritoryMeta, num, sumColumns } from '../../services/data/aggregator';
import {
  checkTerritorialComparability,
  computeAbsDelta,
  computeCagr,
  computeRelPct,
  fmtNullableCagr,
  fmtNullableRelPct,
  getYearsSpan,
  sortEditionsChrono,
} from '../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../services/data/types';
import { FlechasTab } from './components/FlechasTab';
import { PiramideTab } from './components/PiramideTab';
import { SerieTab } from './components/SerieTab';
import { TablaTab } from './components/TablaTab';

type IntercensalSubTab = 'flechas' | 'piramide' | 'serie' | 'tabla';

const EMPTY_ROWS: GeoRowBase[] = [];

interface IntercensalPanelProps {
  yearA: CensusYear;
  yearB: CensusYear;
  onChangeYears: (yA: CensusYear, yB: CensusYear) => void;
  modeToggle?: ReactNode;
}

export function IntercensalPanel({ yearA, yearB, onChangeYears, modeToggle }: IntercensalPanelProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const editions = useCensusCatalog();
  const allYears = useMemo(() => sortEditionsChrono(editions).map((e) => e.year), [editions]);
  const [subTab, setSubTab] = useState<IntercensalSubTab>('flechas');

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

  // Ensure effYearA < effYearB chronologically
  const latestYear = allYears[allYears.length - 1] || '2024';
  const prevYear = allYears[Math.max(0, allYears.length - 2)] || latestYear;
  const rawA = allYears.includes(yearA) ? yearA : prevYear;
  const rawB = allYears.includes(yearB) ? yearB : latestYear;
  const [effYearA, effYearB] =
    Number(rawA) <= Number(rawB) ? [rawA, rawB] : [rawB, rawA];

  const qTer = useMultiCensusTable('territorio', allYears, true);

  const terRefRows = qTer.dataByYear[effYearB]?.length
    ? qTer.dataByYear[effYearB]
    : qTer.dataByYear[latestYear]?.length
      ? qTer.dataByYear[latestYear]
      : EMPTY_ROWS;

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

  const { territoryName, kpiCards } = useMemo(() => {
    const pickSums = (y: CensusYear) => {
      const rows = qTer.dataByYear[y] || EMPTY_ROWS;
      const s = sumColumns(filterRowsByGeo(rows, geo));
      const pob = num(s, 'total_personas');
      const viv = num(s, 'total_viviendas');
      const hog = num(s, 'total_hogares');
      const has = pob > 0 || viv > 0;
      return {
        pob: has ? pob : null,
        viv: has ? viv : null,
        hog: has ? hog : null,
        persHogar: has && hog > 0 ? pob / hog : null,
      };
    };
    const sA = pickSums(effYearA);
    const sB = pickSums(effYearB);
    return {
      territoryName: getTerritoryMeta(terRefRows, geo).name,
      kpiCards: [
        { label: 'Población', tone: 'tone-blue', icon: Users, valA: sA.pob, valB: sB.pob, fmt: (v: number | null) => (v === null ? 'N/D' : fmtInt(v)) },
        { label: 'Viviendas', tone: 'tone-teal', icon: Home, valA: sA.viv, valB: sB.viv, fmt: (v: number | null) => (v === null ? 'N/D' : fmtInt(v)) },
        { label: 'Hogares', tone: 'tone-emerald', icon: Building2, valA: sA.hog, valB: sB.hog, fmt: (v: number | null) => (v === null ? 'N/D' : fmtInt(v)) },
        { label: 'Pers. / Hogar', tone: 'tone-amber', icon: UserCheck, valA: sA.persHogar, valB: sB.persHogar, fmt: (v: number | null) => (v === null ? 'N/D' : fmtDec(v)) },
      ],
    };
  }, [qTer.dataByYear, terRefRows, geo, effYearA, effYearB]);

  if (qTer.isLoading && terRefRows.length === 0) {
    return <PageLoading label={`Cargando datos base (${effYearA} → ${effYearB})...`} />;
  }
  if (qTer.error) {
    return <PageError message={qTer.error.message} />;
  }

  const yearsSpan = getYearsSpan(effYearA, effYearB);

  return (
    <div className="stack">
      {/* Fila 1: Título + 4 KPIs canónicos + línea tricolor */}
      <header className="context-strip ic-top-strip">
        <div className="context-left">
          <span className="ic-kicker">{territoryName} · {effYearA} → {effYearB}</span>
          <h1 className="territory-title">Comparar Censos ({allYears.join(' · ')})</h1>
        </div>

        <div className="inline-stats ic-inline-stats" aria-label="Resumen intercensal de cifras">
          {kpiCards.map((k) => {
            const Icon = k.icon;
            const rel = computeRelPct(k.valA, k.valB);
            const absD = computeAbsDelta(k.valA, k.valB);
            const rate = computeCagr(k.valA, k.valB, yearsSpan);
            const isPersHogar = k.label === 'Pers. / Hogar';
            const badge = isPersHogar
              ? absD === null
                ? 'N/D'
                : `${absD >= 0 ? '+' : ''}${absD.toFixed(2)}`
              : fmtNullableRelPct(rel);
            const positive = (absD ?? 0) >= 0;
            return (
              <div
                key={k.label}
                className={`stat-inline stat-accent ${k.tone}`}
                title={`${effYearA}: ${k.fmt(k.valA)} → ${effYearB}: ${k.fmt(k.valB)} · CAGR ${fmtNullableCagr(rate)}`}
              >
                <span className="stat-inline-lbl">
                  <Icon size={14} strokeWidth={2.3} />
                  <span>{k.label}</span>
                  <span className={`ic-kpi-delta ${absD === null ? '' : positive ? 'pos' : 'neg'}`}>{badge}</span>
                </span>
                <span className="stat-inline-val">{k.fmt(k.valB)}</span>
              </div>
            );
          })}
        </div>
      </header>
      <div className="tricolor-divider" aria-hidden="true" />

      {/* Fila 2: Territorio a la izquierda + Switch de modo al lado de Base → Final */}
      <div className="ic-toolbar">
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

        <div className="ic-period-group">
          {modeToggle}
          <label className="ic-period-lbl">
            <span>Base</span>
            <select
              aria-label="Censo base"
              value={effYearA}
              onChange={(e) => onChangeYears(e.target.value, effYearB)}
            >
              {allYears.map((y) => (
                <option key={y} value={y} disabled={Number(y) >= Number(effYearB)}>
                  Censo {y}
                </option>
              ))}
            </select>
          </label>
          <span className="ic-arrow-sep">→</span>
          <label className="ic-period-lbl">
            <span>Final</span>
            <select
              aria-label="Censo final"
              value={effYearB}
              onChange={(e) => onChangeYears(effYearA, e.target.value)}
            >
              {allYears.map((y) => (
                <option key={y} value={y} disabled={Number(y) <= Number(effYearA)}>
                  Censo {y}
                </option>
              ))}
            </select>
          </label>
          <span className="ic-span-pill">{yearsSpan} años</span>
        </div>
      </div>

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

      {/* Workspace con menú lateral de íconos (tooltip flotante en hover sin desplazar contenido) */}
      <div className="ic-workspace">
        <aside className="ic-rail" role="tablist" aria-label="Vistas intercensales" aria-orientation="vertical">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'flechas'}
            aria-label="Flechas y Variación"
            className={`ic-rail-btn${subTab === 'flechas' ? ' active' : ''}`}
            onClick={() => setSubTab('flechas')}
          >
            <TrendingUp size={17} strokeWidth={2.1} />
            <span className="ic-rail-tip">Flechas y Variación</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'piramide'}
            aria-label="Pirámides Poblacionales"
            className={`ic-rail-btn${subTab === 'piramide' ? ' active' : ''}`}
            onClick={() => setSubTab('piramide')}
          >
            <Scale size={17} strokeWidth={2.1} />
            <span className="ic-rail-tip">Pirámides ({allYears.join('·')})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'serie'}
            aria-label={`Serie ${allYears.join('·')}`}
            className={`ic-rail-btn${subTab === 'serie' ? ' active' : ''}`}
            onClick={() => setSubTab('serie')}
          >
            <Layers size={17} strokeWidth={2.1} />
            <span className="ic-rail-tip">Serie {allYears.join('·')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'tabla'}
            aria-label="Tabla + CAGR"
            className={`ic-rail-btn${subTab === 'tabla' ? ' active' : ''}`}
            onClick={() => setSubTab('tabla')}
          >
            <Table2 size={17} strokeWidth={2.1} />
            <span className="ic-rail-tip">Tabla + CAGR</span>
          </button>
        </aside>

        <div className="ic-workspace-main">
          {subTab === 'flechas' && (
            <FlechasTab geo={geo} territoryName={territoryName} yearA={effYearA} yearB={effYearB} terByYear={qTer.dataByYear} />
          )}
          {subTab === 'piramide' && (
            <PiramideTab geo={geo} territoryName={territoryName} allYears={allYears} yearA={effYearA} yearB={effYearB} />
          )}
          {subTab === 'serie' && (
            <SerieTab geo={geo} allYears={allYears} terByYear={qTer.dataByYear} />
          )}
          {subTab === 'tabla' && (
            <TablaTab
              geo={geo}
              territoryName={territoryName}
              allYears={allYears}
              yearA={effYearA}
              yearB={effYearB}
              terByYear={qTer.dataByYear}
            />
          )}
        </div>
      </div>
    </div>
  );
}
