import { useQuery } from '@tanstack/react-query';
import { APP_CONFIG, type CensusTableKey } from '../config/env';
import { ApiAuthError, fetchCensusTable, fetchGeoAsset } from '../services/api/censusApi';
import type { GeoAdmin1Payload, GeoGroupedPayload } from '../services/data/types';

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

export function useGeoAdmin1() {
  return useQuery({
    queryKey: ['geo-map', 'admin1', 'v4'],
    queryFn: () => fetchGeoAsset<GeoAdmin1Payload>('geo/ven_admin1.json?v=4'),
    staleTime: Infinity,
  });
}

export function useGeoAdmin2(enabled = true) {
  return useQuery({
    queryKey: ['geo-map', 'admin2'],
    queryFn: () => fetchGeoAsset<GeoGroupedPayload>('geo/ven_admin2.json'),
    staleTime: Infinity,
    enabled,
  });
}

export function useGeoAdmin3(enabled = true) {
  return useQuery({
    queryKey: ['geo-map', 'admin3'],
    queryFn: () => fetchGeoAsset<GeoGroupedPayload>('geo/ven_admin3.json'),
    staleTime: Infinity,
    enabled,
  });
}
