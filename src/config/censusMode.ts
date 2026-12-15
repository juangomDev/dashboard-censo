export type CensusMode = 'single-2024' | 'multi';

export const SINGLE_CENSUS_YEAR = '2024';

export interface MinimalCensusEdition {
  year: string;
  isDefault: boolean;
}

export function parseCensusMode(raw?: string): CensusMode {
  return String(raw ?? '').trim().toLowerCase() === 'single-2024' ? 'single-2024' : 'multi';
}

export function filterEditionsForMode<T extends MinimalCensusEdition>(
  editions: readonly T[],
  mode: CensusMode
): T[] {
  if (mode !== 'single-2024') {
    return [...editions];
  }
  const only2024 = editions.find((e) => e.year === SINGLE_CENSUS_YEAR) ?? editions[0];
  return only2024 ? [{ ...only2024, isDefault: true }] : [];
}

export function resolveActiveEdition<T extends MinimalCensusEdition>(
  editions: readonly T[],
  rawYearParam: string | null | undefined,
  mode: CensusMode
): T {
  const scoped = filterEditionsForMode(editions, mode);
  const defaultEd = scoped.find((e) => e.isDefault) ?? scoped[0];
  if (mode === 'single-2024') {
    return defaultEd;
  }
  const trimmed = rawYearParam?.trim() || '';
  return (trimmed ? scoped.find((e) => e.year === trimmed) : undefined) ?? defaultEd;
}

export function canCompareCensusesForMode(mode: CensusMode, editionsCount: number): boolean {
  return mode === 'multi' && editionsCount >= 2;
}

export function resolveCompareMode(
  mode: CensusMode,
  editionsCount: number,
  rawCmpMode: string | null | undefined
): 'territorios' | 'censos' {
  return canCompareCensusesForMode(mode, editionsCount) && rawCmpMode === 'censos'
    ? 'censos'
    : 'territorios';
}

export function shouldShowCensusSelector(mode: CensusMode, editionsCount: number): boolean {
  return mode === 'multi' && editionsCount > 1;
}
