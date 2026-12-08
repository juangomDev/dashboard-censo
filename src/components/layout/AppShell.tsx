import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  Database,
  Droplets,
  GitCompare,
  GraduationCap,
  Home,
  Map as MapIcon,
  Settings,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import { APP_CONFIG, type CensusTableKey } from '../../config/env';
import { getAuthUser, logoutFromDashboard } from '../../services/auth/sessionStore';
import { useCensusTable } from '../../hooks/useCensusQueries';
import {
  filterRowsByGeo,
  fmtDec,
  fmtInt,
  getTerritoryMeta,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { useGeoParams, useShowHistoricalCensuses } from '../../hooks/useGeoParams';
import { exportRowsToCsv, exportRowsToExcel, type ExportColumn } from '../../services/export/exporters';
import { CensusYearToggle } from './CensusYearToggle';

const NAV_ITEMS = [
  { to: '/', label: 'Panorama', icon: MapIcon, end: true },
  { to: '/demografia', label: 'Demografía', icon: Users },
  { to: '/educacion', label: 'Educación', icon: GraduationCap },
  { to: '/vivienda', label: 'Vivienda', icon: Home },
  { to: '/servicios', label: 'Servicios', icon: Droplets },
  { to: '/hogares', label: 'Hogares y TIC', icon: Wifi },
  { to: '/analisis', label: 'Análisis', icon: BarChart3 },
  { to: '/comparar', label: 'Comparar', icon: GitCompare },
  { to: '/datos', label: 'Datos', icon: Database },
];

const TERRITORIO_EXPORT_COLS: ExportColumn[] = [
  { key: 'cod_entidad', label: 'Código Entidad', type: 'string' },
  { key: 'entidad', label: 'Entidad Federal', type: 'string' },
  { key: 'cod_municipio', label: 'Código Municipio', type: 'string' },
  { key: 'municipio', label: 'Municipio', type: 'string' },
  { key: 'cod_parroquia', label: 'Código Parroquia', type: 'string' },
  { key: 'parroquia', label: 'Parroquia', type: 'string' },
  { key: 'total_personas', label: 'Población', type: 'number' },
  { key: 'total_viviendas', label: 'Viviendas', type: 'number' },
  { key: 'total_hogares', label: 'Hogares', type: 'number' },
];

export function AppShell({ onLogout }: { onLogout?: () => void }) {
  const { geo, setGeo, resetGeo, queryString, censusYear, censusMeta, defaultYear, isHistorical, setCensusYear } = useGeoParams();
  const [showHistorical, setShowHistorical] = useShowHistoricalCensuses();
  const location = useLocation();
  const isComparar = location.pathname.endsWith('/comparar');
  const { data: territorioRows = [] } = useCensusTable('territorio');

  const [moreOpen, setMoreOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const moreRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const entidades = useMemo(() => {
    return [...new Map(territorioRows.map((r) => [r.cod_entidad, r.entidad])).entries()].sort((a, b) =>
      a[1].localeCompare(b[1])
    );
  }, [territorioRows]);

  const municipios = useMemo(() => {
    if (!geo.ent) return [];
    return [
      ...new Map(
        territorioRows
          .filter((r) => r.cod_entidad === geo.ent)
          .map((r) => [r.cod_municipio, r.municipio])
      ).entries(),
    ].sort((a, b) => a[1].localeCompare(b[1]));
  }, [territorioRows, geo.ent]);

  const parroquias = useMemo(() => {
    if (!geo.mun) return [];
    return territorioRows
      .filter((r) => r.cod_municipio === geo.mun)
      .sort((a, b) => a.parroquia.localeCompare(b.parroquia));
  }, [territorioRows, geo.mun]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const out: Array<{ label: string; meta: string; ent: string; mun: string; par: string }> = [];
    const seen = new Set<string>();
    for (const r of territorioRows) {
      if (r.entidad.toLowerCase().includes(q) && !seen.has('e' + r.cod_entidad)) {
        seen.add('e' + r.cod_entidad);
        out.push({ label: r.entidad, meta: 'Entidad Federal', ent: r.cod_entidad, mun: '', par: '' });
      }
      if (r.municipio.toLowerCase().includes(q) && !seen.has('m' + r.cod_municipio)) {
        seen.add('m' + r.cod_municipio);
        out.push({
          label: r.municipio,
          meta: `Municipio · ${r.entidad}`,
          ent: r.cod_entidad,
          mun: r.cod_municipio,
          par: '',
        });
      }
      if (r.parroquia.toLowerCase().includes(q)) {
        out.push({
          label: r.parroquia,
          meta: `Parroquia · ${r.municipio}, ${r.entidad}`,
          ent: r.cod_entidad,
          mun: r.cod_municipio,
          par: r.cod_parroquia,
        });
      }
      if (out.length >= 10) break;
    }
    return out;
  }, [territorioRows, searchQuery]);

  const filteredTerritorio = useMemo(
    () => filterRowsByGeo(territorioRows, geo),
    [territorioRows, geo]
  );
  const sums = useMemo(() => sumColumns(filteredTerritorio), [filteredTerritorio]);
  const meta = useMemo(() => getTerritoryMeta(territorioRows, geo), [territorioRows, geo]);

  const totPob = num(sums, 'total_personas');
  const totViv = num(sums, 'total_viviendas');
  const totHog = num(sums, 'total_hogares');
  const persHogar = safeDiv(totPob, totHog);
  const exportSlug = geo.par || geo.mun || geo.ent || 'venezuela';
  const authUser = getAuthUser();
  const isMissingHistoricalParroquia =
    isHistorical && Boolean(geo.par) && territorioRows.length > 0 && totPob === 0 && totViv === 0;

  const routePrefetchTables: CensusTableKey[] = useMemo(() => {
    const p = location.pathname;
    if (p.endsWith('/demografia')) return ['territorio', 'demografia'];
    if (p.endsWith('/educacion')) return ['territorio', 'educacion'];
    if (p.endsWith('/vivienda')) return ['territorio', 'viviendaFisica'];
    if (p.endsWith('/servicios')) return ['territorio', 'viviendaServicios'];
    if (p.endsWith('/hogares')) return ['territorio', 'hogaresEstructura', 'hogaresEquipamiento'];
    if (p.endsWith('/analisis') || p.endsWith('/datos')) {
      return ['territorio', 'demografia', 'educacion', 'viviendaFisica', 'viviendaServicios', 'hogaresEstructura', 'hogaresEquipamiento'];
    }
    return ['territorio', 'demografia', 'educacion', 'viviendaServicios'];
  }, [location.pathname]);

  function handleToggleTheme() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    setMoreOpen(false);
  }

  function handleToggleHistorical() {
    const next = !showHistorical;
    setShowHistorical(next);
    if (!next && isHistorical) {
      setCensusYear(defaultYear);
    }
    setMoreOpen(false);
  }

  function handleCopyLink() {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <header className="inst-banner">
        <div className="banner-inner">
          <Link to="/" className="banner-logo-link" onClick={resetGeo} title="Volver al nivel nacional">
            <img
              src={APP_CONFIG.bannerUrl}
              alt="Ministerio del Poder Popular de Planificación"
              className="banner-img"
            />
          </Link>
          <img src={APP_CONFIG.bannerCenter} alt="Instituto Nacional de Estadística" className="banner-center"/>
          <img src={APP_CONFIG.bannerRightUrl} alt="INE" className="banner-right-img" />
        </div>
      </header>

      <nav className="theme-nav" aria-label={`Dimensiones del ${censusMeta.shortLabel}`}>
        <div className="theme-nav-inner">
          <div className="tabs-track">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={`${item.to}${queryString}`}
                  end={item.end}
                  className={({ isActive }) => `tab-btn${isActive ? ' active' : ''}`}
                >
                  <Icon size={14} strokeWidth={2.1} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="nav-actions">
            <div className="more-menu-wrap" ref={moreRef}>
              <button
                type="button"
                className="btn-nav-gear"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                aria-label="Configuración y opciones"
                title="Configuración (Enlace, PDF, CSV, Excel, Tema)"
                onClick={(e) => {
                  e.stopPropagation();
                  setMoreOpen((v) => !v);
                }}
              >
                <Settings size={18} strokeWidth={2.1} />
              </button>

              {moreOpen && (
                <div className="more-dropdown" role="menu">
                  <button type="button" className="more-item" role="menuitem" onClick={handleCopyLink}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                    <span>{copied ? '✓ Enlace copiado' : 'Copiar enlace'}</span>
                  </button>
                  <button
                    type="button"
                    className="more-item"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      window.print();
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="6 9 6 2 18 2 18 9" />
                      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                      <rect x="6" y="14" width="12" height="8" />
                    </svg>
                    <span>Imprimir / Ficha PDF</span>
                  </button>
                  <button
                    type="button"
                    className="more-item"
                    role="menuitem"
                    onClick={() => {
                      exportRowsToCsv(filteredTerritorio, TERRITORIO_EXPORT_COLS, `censo_${censusYear}_${exportSlug}.csv`);
                      setMoreOpen(false);
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>Descargar CSV</span>
                  </button>
                  <button
                    type="button"
                    className="more-item"
                    role="menuitem"
                    onClick={() => {
                      void exportRowsToExcel(filteredTerritorio, TERRITORIO_EXPORT_COLS, `censo_${censusYear}_${exportSlug}.xlsx`);
                      setMoreOpen(false);
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="8" y1="13" x2="16" y2="13" />
                      <line x1="8" y1="17" x2="16" y2="17" />
                    </svg>
                    <span>Descargar Excel (.xlsx)</span>
                  </button>
                  <div className="more-sep" />
                  <button
                    type="button"
                    className="more-item more-item-toggle"
                    role="menuitemcheckbox"
                    aria-checked={showHistorical}
                    onClick={handleToggleHistorical}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span>Censos históricos</span>
                    <span className={`more-switch${showHistorical ? ' on' : ''}`} aria-hidden="true">
                      {showHistorical ? 'Sí' : 'No'}
                    </span>
                  </button>
                  <button type="button" className="more-item" role="menuitem" onClick={handleToggleTheme}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                    <span>{isDark ? 'Modo claro' : 'Modo oscuro'}</span>
                  </button>
                  {authUser && onLogout && (
                    <button
                      type="button"
                      className="more-item"
                      role="menuitem"
                      onClick={() => {
                        logoutFromDashboard();
                        setMoreOpen(false);
                        onLogout();
                      }}
                    >
                      <span>Cerrar sesión ({authUser.username})</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
      {isComparar && <div className="tricolor-divider" aria-hidden="true" />}

      <div className="app-shell">
        <main className="main-canvas">
          {!isComparar && (
            <>
              <header className="context-strip">
                <div className="context-left">
                  <nav className="breadcrumbs" aria-label="Ruta territorial">
                    <button type="button" onClick={resetGeo}>
                      Venezuela
                    </button>
                    {geo.ent && (
                      <>
                        <span>/</span>
                        <button type="button" onClick={() => setGeo({ ent: geo.ent, mun: '', par: '' })}>
                          {meta.entName}
                        </button>
                      </>
                    )}
                    {geo.mun && (
                      <>
                        <span>/</span>
                        <button type="button" onClick={() => setGeo({ ent: geo.ent, mun: geo.mun, par: '' })}>
                          {meta.munName}
                        </button>
                      </>
                    )}
                    {geo.par && (
                      <>
                        <span>/</span>
                        <span>{meta.parName}</span>
                      </>
                    )}
                  </nav>
                  <div className="territory-title-row">
                    <h1 className="territory-title">{meta.name}</h1>
                    {isMissingHistoricalParroquia && (
                      <span className="census-historical-note">
                        Sin registro en {censusYear} (parroquia creada posteriormente)
                      </span>
                    )}
                  </div>
                </div>

                <div className="inline-stats" aria-label="Resumen de cifras del territorio">
                  <div className="stat-inline stat-accent tone-blue">
                    <span className="stat-inline-lbl">
                      <Users size={15} strokeWidth={2.3} />
                      <span>Población</span>
                    </span>
                    <span className="stat-inline-val">{fmtInt(totPob)}</span>
                  </div>
                  <div className="stat-inline stat-accent tone-teal">
                    <span className="stat-inline-lbl">
                      <Home size={15} strokeWidth={2.3} />
                      <span>Viviendas</span>
                    </span>
                    <span className="stat-inline-val">{fmtInt(totViv)}</span>
                  </div>
                  <div className="stat-inline stat-accent tone-emerald">
                    <span className="stat-inline-lbl">
                      <Building2 size={15} strokeWidth={2.3} />
                      <span>Hogares</span>
                    </span>
                    <span className="stat-inline-val">{fmtInt(totHog)}</span>
                  </div>
                  <div className="stat-inline stat-accent tone-amber">
                    <span className="stat-inline-lbl">
                      <UserCheck size={15} strokeWidth={2.3} />
                      <span>Pers./Hogar</span>
                    </span>
                    <span className="stat-inline-val">{fmtDec(persHogar)}</span>
                  </div>
                </div>
              </header>
              <div className="tricolor-divider" aria-hidden="true" />

              <div className="geo-filter-bar" role="region" aria-label="Filtros territoriales">
                <div className="geo-filter-selects">
                  <CensusYearToggle prefetchTables={routePrefetchTables} />
                  <select
                    id="selEstado"
                    name="entidad"
                    aria-label="Entidad Federal"
                    value={geo.ent}
                    onChange={(e) => setGeo({ ent: e.target.value, mun: '', par: '' })}
                  >
                    <option value="">Toda Venezuela</option>
                    {entidades.map(([cod, name]) => (
                      <option key={cod} value={cod}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <select
                    id="selMunicipio"
                    name="municipio"
                    aria-label="Municipio"
                    value={geo.mun}
                    disabled={!geo.ent}
                    onChange={(e) => setGeo({ mun: e.target.value, par: '' })}
                  >
                    <option value="">
                      {geo.ent ? `Todos municipios (${municipios.length})` : 'Todos municipios'}
                    </option>
                    {municipios.map(([cod, name]) => (
                      <option key={cod} value={cod}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <select
                    id="selParroquia"
                    name="parroquia"
                    aria-label="Parroquia"
                    value={geo.par}
                    disabled={!geo.mun}
                    onChange={(e) => setGeo({ par: e.target.value })}
                  >
                    <option value="">
                      {geo.mun ? `Todas parroquias (${parroquias.length})` : 'Todas parroquias'}
                    </option>
                    {parroquias.map((p) => (
                      <option key={p.cod_parroquia} value={p.cod_parroquia}>
                        {p.parroquia}
                      </option>
                    ))}
                  </select>

                  {geo.ent && (
                    <button
                      type="button"
                      className="geo-filter-reset"
                      title="Volver a Toda Venezuela"
                      aria-label="Volver a Toda Venezuela"
                      onClick={resetGeo}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="1 4 1 10 7 10" />
                        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                      </svg>
                    </button>
                  )}
                </div>

                <div className="geo-filter-search" ref={searchRef}>
                  <label htmlFor="geoSearch" className="sr-only">
                    Buscar estado, municipio o parroquia
                  </label>
                  <svg className="geo-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    id="geoSearch"
                    name="geoSearch"
                    type="search"
                    placeholder="Buscar estado, municipio o parroquia..."
                    autoComplete="off"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    onFocus={() => setSearchOpen(true)}
                  />
                  {searchOpen && searchQuery.trim() && (
                    <div className="search-dropdown">
                      {searchMatches.length === 0 ? (
                        <div className="search-item">
                          <span className="search-item-meta">Sin coincidencias</span>
                        </div>
                      ) : (
                        searchMatches.map((m, idx) => (
                          <button
                            key={`${m.ent}-${m.mun}-${m.par}-${idx}`}
                            type="button"
                            className="search-item"
                            onClick={() => {
                              setGeo({ ent: m.ent, mun: m.mun, par: m.par });
                              setSearchQuery('');
                              setSearchOpen(false);
                            }}
                          >
                            <span>{m.label}</span>
                            <span className="search-item-meta">{m.meta}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          <section className="view-container">
            <Outlet />
          </section>
        </main>
      </div>
    </>
  );
}
