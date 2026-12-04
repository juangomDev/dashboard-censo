import { useQuery } from '@tanstack/react-query';
import { APP_CONFIG, type CensusTableKey } from '../config/env';
import { getAccessToken } from '../auth/sessionStore';
import type { GeoAdmin1Payload, GeoGroupedPayload, GeoRowBase } from './types';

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

  const url = `${APP_CONFIG.apiBaseUrl}/t/${encodeURIComponent(shortCode)}?format=rows&limit=5000`;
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

export function useCensusTable(key: CensusTableKey, enabled = true) {
  return useQuery({
    queryKey: ['census-table', key, APP_CONFIG.tables[key]],
    queryFn: () => fetchCensusTable(key),
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    retry: (count, err) => !(err instanceof ApiAuthError) && count < 2,
    enabled,
  });
}

async function fetchJsonAsset<T>(relativePath: string): Promise<T> {
  const url = `${APP_CONFIG.basePath}${relativePath.replace(/^\/+/, '')}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo cargar el mapa geográfico (${relativePath}).`);
  return (await res.json()) as T;
}

export function useGeoAdmin1() {
  return useQuery({
    queryKey: ['geo-map', 'admin1'],
    queryFn: () => fetchJsonAsset<GeoAdmin1Payload>('geo/ven_admin1.json'),
    staleTime: Infinity,
  });
}

export function useGeoAdmin2(enabled = true) {
  return useQuery({
    queryKey: ['geo-map', 'admin2'],
    queryFn: () => fetchJsonAsset<GeoGroupedPayload>('geo/ven_admin2.json'),
    staleTime: Infinity,
    enabled,
  });
}

export function useGeoAdmin3(enabled = true) {
  return useQuery({
    queryKey: ['geo-map', 'admin3'],
    queryFn: () => fetchJsonAsset<GeoGroupedPayload>('geo/ven_admin3.json'),
    staleTime: Infinity,
    enabled,
  });
}
