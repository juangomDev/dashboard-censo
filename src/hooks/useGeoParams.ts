import { startTransition, useCallback, useMemo, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DEFAULT_CENSUS_YEAR, type CensusEdition, type CensusYear } from '../config/env';
import type { GeoFilter } from '../services/data/types';
import { useCensusCatalog } from './useCensusQueries';

const HISTORICAL_PREF_KEY = 'censo_show_historical_v1';
const historicalListeners = new Set<() => void>();

function readShowHistorical(): boolean {
  try {
    return window.localStorage.getItem(HISTORICAL_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

let showHistoricalCache: boolean = typeof window !== 'undefined' ? readShowHistorical() : false;

function subscribeShowHistorical(listener: () => void) {
  historicalListeners.add(listener);
  return () => {
    historicalListeners.delete(listener);
  };
}

function getShowHistoricalSnapshot(): boolean {
  return showHistoricalCache;
}

export function setShowHistoricalCensuses(next: boolean): void {
  if (showHistoricalCache === next) return;
  showHistoricalCache = next;
  try {
    window.localStorage.setItem(HISTORICAL_PREF_KEY, next ? 'true' : 'false');
  } catch {
    // Ignore storage quota / private mode errors
  }
  for (const l of historicalListeners) l();
}

export function useShowHistoricalCensuses(): [boolean, (next: boolean) => void] {
  const enabled = useSyncExternalStore(subscribeShowHistorical, getShowHistoricalSnapshot, () => false);
  return [enabled, setShowHistoricalCensuses];
}

export function useCensusYear() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showHistorical] = useShowHistoricalCensuses();
  const editions = useCensusCatalog();

  const defaultEdition: CensusEdition = useMemo(
    () => editions.find((e) => e.isDefault) ?? editions[0],
    [editions]
  );
  const defaultYear: CensusYear = defaultEdition?.year || DEFAULT_CENSUS_YEAR;

  const visibleEditions: CensusEdition[] = useMemo(
    () => (showHistorical ? editions : [defaultEdition]),
    [defaultEdition, editions, showHistorical]
  );

  const rawParam = searchParams.get('censo')?.trim() || '';
  const activeEdition: CensusEdition = useMemo(
    () => (showHistorical && rawParam ? editions.find((e) => e.year === rawParam) : undefined) ?? defaultEdition,
    [defaultEdition, editions, rawParam, showHistorical]
  );

  const censusYear: CensusYear = activeEdition.year;
  const isHistorical = !activeEdition.isDefault;

  const setCensusYear = useCallback(
    (nextYear: CensusYear) => {
      startTransition(() => {
        const params = new URLSearchParams(searchParams);
        if (nextYear === defaultYear) {
          params.delete('censo');
        } else {
          params.set('censo', nextYear);
        }
        setSearchParams(params, { replace: true });
      });
    },
    [defaultYear, searchParams, setSearchParams]
  );

  return {
    censusYear,
    censusMeta: activeEdition,
    editions,
    visibleEditions,
    defaultYear,
    isHistorical,
    showHistorical,
    setCensusYear,
  };
}

export function useGeoParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { censusYear, censusMeta, editions, defaultYear, isHistorical, setCensusYear } = useCensusYear();

  const geo: GeoFilter = useMemo(
    () => ({
      ent: searchParams.get('ent') || '',
      mun: searchParams.get('mun') || '',
      par: searchParams.get('par') || '',
    }),
    [searchParams]
  );

  const setGeo = useCallback(
    (next: Partial<GeoFilter>) => {
      const merged: GeoFilter = {
        ent: next.ent !== undefined ? next.ent : geo.ent,
        mun: next.mun !== undefined ? next.mun : geo.mun,
        par: next.par !== undefined ? next.par : geo.par,
      };
      const params = new URLSearchParams();
      if (censusYear !== defaultYear) params.set('censo', censusYear);
      if (merged.ent) params.set('ent', merged.ent);
      if (merged.mun) params.set('mun', merged.mun);
      if (merged.par) params.set('par', merged.par);
      setSearchParams(params, { replace: true });
    },
    [censusYear, defaultYear, geo, setSearchParams]
  );

  const resetGeo = useCallback(() => {
    const params = new URLSearchParams();
    if (censusYear !== defaultYear) params.set('censo', censusYear);
    setSearchParams(params, { replace: true });
  }, [censusYear, defaultYear, setSearchParams]);

  const queryString = useMemo(() => {
    const s = searchParams.toString();
    return s ? `?${s}` : '';
  }, [searchParams]);

  return { geo, setGeo, resetGeo, queryString, censusYear, censusMeta, editions, defaultYear, isHistorical, setCensusYear };
}
