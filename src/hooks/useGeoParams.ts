import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { GeoFilter } from '../services/data/types';

export function useGeoParams() {
  const [searchParams, setSearchParams] = useSearchParams();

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
      if (merged.ent) params.set('ent', merged.ent);
      if (merged.mun) params.set('mun', merged.mun);
      if (merged.par) params.set('par', merged.par);
      setSearchParams(params, { replace: true });
    },
    [geo, setSearchParams]
  );

  const resetGeo = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  const queryString = useMemo(() => {
    const s = searchParams.toString();
    return s ? `?${s}` : '';
  }, [searchParams]);

  return { geo, setGeo, resetGeo, queryString };
}
