import type { CensusTableKey } from '../../config/env';
import { usePrefetchCensusYear } from '../../hooks/useCensusQueries';
import { useCensusYear } from '../../hooks/useGeoParams';

interface CensusYearToggleProps {
  prefetchTables?: CensusTableKey[];
  compact?: boolean;
}

export function CensusYearToggle({
  prefetchTables = ['territorio'],
  compact = false,
}: CensusYearToggleProps) {
  const { censusYear, censusMeta, visibleEditions, isHistorical, setCensusYear } = useCensusYear();
  const prefetchYear = usePrefetchCensusYear();

  const handlePrefetchOthers = () => {
    for (const ed of visibleEditions) {
      if (ed.year !== censusYear) {
        prefetchYear(ed.year, prefetchTables);
      }
    }
  };

  return (
    <select
      id="selCenso"
      name="censo"
      aria-label="Edición censal"
      title={`Edición censal: ${censusMeta.fullLabel}`}
      className={`geo-census-select${isHistorical ? ' is-historical' : ''}`}
      value={censusYear}
      onChange={(e) => setCensusYear(e.target.value)}
      onMouseEnter={handlePrefetchOthers}
      onFocus={handlePrefetchOthers}
    >
      {visibleEditions.map((ed) => (
        <option key={ed.year} value={ed.year}>
          {compact ? ed.year : ed.shortLabel}
        </option>
      ))}
    </select>
  );
}
