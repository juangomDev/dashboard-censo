import { useCallback, useRef } from 'react';
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  APP_CONFIG,
  FALLBACK_CENSUS_EDITIONS,
  type CensusEdition,
  type CensusTableKey,
  type CensusYear,
} from '../config/env';
import { ApiAuthError, fetchCensusCatalog, fetchCensusTable, fetchGeoAsset } from '../services/api/censusApi';
import type { GeoAdmin1Payload, GeoGroupedPayload, GeoRowBase } from '../services/data/types';
import { useCensusYear } from './useGeoParams';

const FALLBACK_EDITIONS_STABLE = FALLBACK_CENSUS_EDITIONS as CensusEdition[];

export function useCensusCatalog(): CensusEdition[] {
  const { data } = useQuery({
    queryKey: ['census-catalog', APP_CONFIG.censusMode, APP_CONFIG.censusCatalogTable],
    queryFn: fetchCensusCatalog,
    placeholderData: () => FALLBACK_EDITIONS_STABLE,
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 30,
    retry: 1,
    enabled: !APP_CONFIG.isSingleCensus2024 && Boolean(APP_CONFIG.censusCatalogTable),
  });
  if (APP_CONFIG.isSingleCensus2024) {
    return FALLBACK_EDITIONS_STABLE;
  }
  return data && data.length > 0 ? data : FALLBACK_EDITIONS_STABLE;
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

const EMPTY_ROWS: GeoRowBase[] = [];

export function useMultiCensusTable(
  key: CensusTableKey,
  years: readonly CensusYear[],
  enabled = true
) {
  const editions = useCensusCatalog();
  const prevCacheRef = useRef<{
    sig: string;
    refs: Array<GeoRowBase[] | undefined>;
    dataByYear: Record<CensusYear, GeoRowBase[]>;
  } | null>(null);

  return useQueries({
    queries: years.map((year) => {
      const edition = editions.find((e) => e.year === year);
      const shortCode = edition?.tables[key] || APP_CONFIG.tablesByYear[year]?.[key] || '';
      return {
        queryKey: ['census-table', year, key, shortCode],
        queryFn: () => fetchCensusTable(key, year, shortCode),
        placeholderData: keepPreviousData,
        staleTime: Infinity,
        gcTime: 1000 * 60 * 60,
        retry: (count: number, err: unknown) => !(err instanceof ApiAuthError) && count < 1,
        enabled: enabled && Boolean(shortCode),
      };
    }),
    combine: (results) => {
      const sig = years.join('|');
      const prev = prevCacheRef.current;
      const sameRefs =
        prev !== null &&
        prev.sig === sig &&
        prev.refs.length === results.length &&
        results.every((r, i) => r.data === prev.refs[i]);

      let dataByYear: Record<CensusYear, GeoRowBase[]>;
      if (sameRefs && prev) {
        dataByYear = prev.dataByYear;
      } else {
        dataByYear = {};
        years.forEach((y, idx) => {
          dataByYear[y] = results[idx]?.data ?? EMPTY_ROWS;
        });
        prevCacheRef.current = {
          sig,
          refs: results.map((r) => r.data),
          dataByYear,
        };
      }

      const loadedYears: CensusYear[] = [];
      const loadingYears: CensusYear[] = [];
      const failedYears: CensusYear[] = [];

      years.forEach((y, idx) => {
        const r = results[idx];
        const rows = dataByYear[y];
        if (rows && rows.length > 0) loadedYears.push(y);
        else if (r?.isLoading) loadingYears.push(y);
        else if (r?.isError) failedYears.push(y);
      });

      const isLoading = results.length > 0 && results.every((r) => r.isLoading);
      const isAnyLoading = results.some((r) => r.isLoading);
      const isFetching = results.some((r) => r.isFetching);
      const error =
        loadedYears.length === 0
          ? ((results.find((r) => r.error)?.error as Error | null) ?? null)
          : null;

      return {
        dataByYear,
        loadedYears,
        loadingYears,
        failedYears,
        isLoading,
        isAnyLoading,
        isFetching,
        error,
      };
    },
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
