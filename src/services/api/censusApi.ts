import {
  APP_CONFIG,
  DEFAULT_CENSUS_YEAR,
  FALLBACK_CENSUS_EDITIONS,
  extractShortCode,
  type CensusEdition,
  type CensusTableKey,
  type CensusYear,
} from '../../config/env';
import { filterEditionsForMode } from '../../config/censusMode';
import { clearSession, getAccessToken, refreshBovedaSession } from '../auth/sessionStore';
import type { GeoRowBase } from '../data/types';

export class ApiAuthError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiAuthError';
  }
}

function normalizeGeoRow(raw: Record<string, unknown>): GeoRowBase {
  const row: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'cod_entidad') row[k] = String(v ?? '').trim().padStart(2, '0');
    else if (k === 'cod_municipio') row[k] = String(v ?? '').trim().padStart(4, '0');
    else if (k === 'cod_parroquia') row[k] = String(v ?? '').trim().padStart(6, '0');
    else if (k === 'entidad' || k === 'municipio' || k === 'parroquia') row[k] = String(v ?? '').trim();
    else {
      const n = Number(v);
      row[k] = Number.isFinite(n) ? n : 0;
    }
  }
  return row as GeoRowBase;
}

function parseBoolFlag(raw: unknown, defaultVal: boolean): boolean {
  if (raw === undefined || raw === null || raw === '') return defaultVal;
  if (typeof raw === 'boolean') return raw;
  const s = String(raw).trim().toLowerCase();
  if (['false', '0', 'no', 'n', 'inactivo'].includes(s)) return false;
  if (['true', '1', 'si', 'sí', 's', 'yes', 'activo'].includes(s)) return true;
  return defaultVal;
}

export async function fetchCensusCatalog(): Promise<CensusEdition[]> {
  if (APP_CONFIG.isSingleCensus2024) return [...FALLBACK_CENSUS_EDITIONS];

  const catalogCode = APP_CONFIG.censusCatalogTable;
  if (!catalogCode) return [...FALLBACK_CENSUS_EDITIONS];

  const token = getAccessToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const url = `${APP_CONFIG.apiBaseUrl}/t/${encodeURIComponent(catalogCode)}?raw=true`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    return [...FALLBACK_CENSUS_EDITIONS];
  }

  const json = (await res.json()) as unknown;
  const arr = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as { data?: unknown[] }).data)
      ? ((json as { data: unknown[] }).data)
      : [];

  const editions: CensusEdition[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const active = parseBoolFlag(r.activo ?? r.active, true);
    if (!active) continue;

    const year = String(r.year ?? r.anio ?? r.censo ?? '').trim();
    if (!year) continue;

    const tables: Record<CensusTableKey, string> = {
      territorio: extractShortCode(r.territorio),
      demografia: extractShortCode(r.demografia),
      educacion: extractShortCode(r.educacion),
      viviendaFisica: extractShortCode(r.vivienda_fisica ?? r.viviendaFisica),
      viviendaServicios: extractShortCode(r.vivienda_servicios ?? r.viviendaServicios),
      hogaresEstructura: extractShortCode(r.hogares_estructura ?? r.hogaresEstructura),
      hogaresEquipamiento: extractShortCode(r.hogares_equipamiento ?? r.hogaresEquipamiento),
    };
    if (!tables.territorio) continue;

    const shortLabel = String(r.label ?? r.short_label ?? `Censo ${year}`).trim() || `Censo ${year}`;
    const fullLabel = String(r.full_label ?? r.fullLabel ?? shortLabel).trim() || shortLabel;
    const sourceLabel =
      String(r.source_label ?? r.sourceLabel ?? `Fuente: INE · ${fullLabel}`).trim() || `Fuente: INE · ${fullLabel}`;

    editions.push({
      year,
      shortLabel,
      fullLabel,
      sourceLabel,
      isDefault: parseBoolFlag(r.is_default ?? r.default, false),
      tables,
    });
  }

  const scoped = filterEditionsForMode(editions, APP_CONFIG.censusMode);
  if (scoped.length === 0) return [...FALLBACK_CENSUS_EDITIONS];
  if (!scoped.some((e) => e.isDefault)) {
    scoped[0] = { ...scoped[0], isDefault: true };
  }
  return scoped;
}

export type AuthProbeResult =
  | { status: 'ready' }
  | { status: 'login' }
  | { status: 'forbidden' }
  | { status: 'error'; message: string };

/**
 * Sonda ligera en vivo contra la tabla `territorio` de la edición por defecto.
 * Permite que encender o apagar `requireAuth` en Bóveda surta efecto al instante sin recompilar.
 */
export async function probeDefaultCensusAuth(shortCodeOverride?: string): Promise<AuthProbeResult> {
  const shortCode = shortCodeOverride || APP_CONFIG.tables.territorio;
  const url = `${APP_CONFIG.apiBaseUrl}/t/${encodeURIComponent(shortCode)}?limit=1`;

  const doProbe = async (token: string | null) => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, { headers });
  };

  try {
    let token = getAccessToken();

    if (APP_CONFIG.requireAuth && !token) {
      token = await refreshBovedaSession();
      if (!token) return { status: 'login' };
    }

    let res = await doProbe(token);

    if (res.status === 401) {
      const refreshed = await refreshBovedaSession();
      if (refreshed) {
        res = await doProbe(refreshed);
      }
    }

    if (res.ok) return { status: 'ready' };
    if (res.status === 401) {
      clearSession();
      return { status: 'login' };
    }
    if (res.status === 403) {
      return { status: 'forbidden' };
    }
    return {
      status: 'error',
      message: `El servidor respondió con error ${res.status} al verificar el acceso al Atlas.`,
    };
  } catch {
    return {
      status: 'error',
      message: 'No se pudo conectar con el servidor de datos. Verifica tu conexión e intenta de nuevo.',
    };
  }
}

export async function fetchCensusTable(
  key: CensusTableKey,
  year: CensusYear = DEFAULT_CENSUS_YEAR,
  shortCodeOverride?: string
): Promise<GeoRowBase[]> {
  const shortCode = shortCodeOverride || APP_CONFIG.tablesByYear[year]?.[key] || APP_CONFIG.tables[key];
  const url = `${APP_CONFIG.apiBaseUrl}/t/${encodeURIComponent(shortCode)}?raw=true`;

  const fetchWithToken = (token: string | null) => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, { headers });
  };

  const initialToken = getAccessToken();
  let res = await fetchWithToken(initialToken);

  if (res.status === 401 && initialToken) {
    const refreshed = await refreshBovedaSession();
    if (refreshed) {
      res = await fetchWithToken(refreshed);
    }
  }

  if (res.status === 401 || res.status === 403) {
    throw new ApiAuthError(res.status, `Se requiere sesión autorizada para consultar esta tabla del Censo ${year}.`);
  }
  if (!res.ok) {
    throw new Error(`Error ${res.status} al cargar la tabla "${key}" del Censo ${year} (${shortCode}).`);
  }

  const json = (await res.json()) as unknown;
  const arr = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as { data?: unknown[] }).data)
      ? ((json as { data: unknown[] }).data)
      : [];

  return arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map(normalizeGeoRow);
}

export async function fetchGeoAsset<T>(relativePath: string): Promise<T> {
  const url = `${APP_CONFIG.basePath}${relativePath.replace(/^\/+/, '')}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo cargar el mapa geográfico (${relativePath}).`);
  return (await res.json()) as T;
}
