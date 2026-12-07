import { useCallback } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  APP_CONFIG,
  FALLBACK_CENSUS_EDITIONS,
  type CensusEdition,
  type CensusTableKey,
  type CensusYear,
} from '../config/env';
import { ApiAuthError, fetchCensusCatalog, fetchCensusTable, fetchGeoAsset } from '../services/api/censusApi';
import type { GeoAdmin1Payload, GeoGroupedPayload } from '../services/data/types';
import { useCensusYear } from './useGeoParams';

export function useCensusCatalog(): CensusEdition[] {
  const { data } = useQuery({
    queryKey: ['census-catalog', APP_CONFIG.censusCatalogTable],
    queryFn: fetchCensusCatalog,
    placeholderData: () => [...FALLBACK_CENSUS_EDITIONS],
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 30,
    retry: 1,
    enabled: Boolean(APP_CONFIG.censusCatalogTable),
  });
  return data && data.length > 0 ? data : [...FALLBACK_CENSUS_EDITIONS];
}

export function useCensusTable(key: CensusTableKey, enabled = true, yearOverride?: CensusYear) {
  const { censusYear, editions } = useCensusYear();
  const year = yearOverride ?? censusYear;
  const edition = editions.find((e) => e.year === year) ?? editions[0];
  const shortCode = edition?.tables[key] || APP_CONFIG.tablesByYear[year]?.[key] || '';

  return useQuery({
    queryKey: ['census-table', year, key, shortCode],
    queryFn: () => fetchCensusTable(key, year, shortCode),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    retry: (count, err) => !(err instanceof ApiAuthError) && count < 2,
    enabled: enabled && Boolean(shortCode),
  });
}

export function usePrefetchCensusYear() {
  const queryClient = useQueryClient();
  const editions = useCensusCatalog();

  return useCallback(
    (year: CensusYear, keys: CensusTableKey[] = ['territorio']) => {
      const edition = editions.find((e) => e.year === year);
      for (const key of keys) {
        const shortCode = edition?.tables[key] || APP_CONFIG.tablesByYear[year]?.[key];
        if (!shortCode) continue;
        void queryClient.prefetchQuery({
          queryKey: ['census-table', year, key, shortCode],
          queryFn: () => fetchCensusTable(key, year, shortCode),
          staleTime: Infinity,
        });
      }
    },
    [editions, queryClient]
  );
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
