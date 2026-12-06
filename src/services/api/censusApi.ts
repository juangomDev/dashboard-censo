import { APP_CONFIG, type CensusTableKey } from '../../config/env';
import { getAccessToken } from '../auth/sessionStore';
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

export async function fetchCensusTable(key: CensusTableKey): Promise<GeoRowBase[]> {
  const shortCode = APP_CONFIG.tables[key];
  const token = getAccessToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const url = `${APP_CONFIG.apiBaseUrl}/t/${encodeURIComponent(shortCode)}?raw=true`;
  const res = await fetch(url, { headers });

  if (res.status === 401 || res.status === 403) {
    throw new ApiAuthError(res.status, 'Se requiere sesión autorizada para consultar esta tabla del Censo 2024.');
  }
  if (!res.ok) {
    throw new Error(`Error ${res.status} al cargar la tabla "${key}" (${shortCode}).`);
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
