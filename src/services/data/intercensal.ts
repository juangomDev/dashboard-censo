import type { CensusEdition, CensusYear } from '../../config/env';
import {
  computeDemografia,
  filterRowsByGeo,
  num,
  sumColumns,
  type DemografiaStats,
} from './aggregator';
import type { GeoFilter, GeoRowBase } from './types';

export function sortEditionsChrono(editions: readonly CensusEdition[]): CensusEdition[] {
  return [...editions].sort((a, b) => Number(a.year) - Number(b.year));
}

export function getYearsSpan(yA: CensusYear, yB: CensusYear): number {
  const diff = Number(yB) - Number(yA);
  return Number.isFinite(diff) ? Math.abs(diff) : 0;
}

/**
 * Returns percentage in [0, 100], or null ("N/D") when denominator <= 0.
 */
export function safeRatePct(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(denominator) || denominator <= 0) return null;
  if (!Number.isFinite(numerator) || numerator < 0) return null;
  return (numerator / denominator) * 100;
}

export function computeAbsDelta(base: number | null, target: number | null): number | null {
  if (base === null || target === null) return null;
  return target - base;
}

export function computeRelPct(base: number | null, target: number | null): number | null {
  if (base === null || target === null || base <= 0) return null;
  return ((target - base) / base) * 100;
}

export function computePpDelta(basePct: number | null, targetPct: number | null): number | null {
  if (basePct === null || targetPct === null) return null;
  return targetPct - basePct;
}

export function computeCagr(base: number | null, target: number | null, yearsSpan: number): number | null {
  if (base === null || target === null || base <= 0 || target <= 0 || yearsSpan <= 0) return null;
  return (Math.pow(target / base, 1 / yearsSpan) - 1) * 100;
}

export function fmtNullablePct(v: number | null, dec = 1): string {
  return v === null ? 'N/D' : `${v.toFixed(dec)}%`;
}

export function fmtNullablePp(v: number | null, dec = 1): string {
  if (v === null) return 'N/D';
  return `${v >= 0 ? '+' : ''}${v.toFixed(dec)} pp`;
}

export function fmtNullableRelPct(v: number | null, dec = 1): string {
  if (v === null) return 'N/D';
  return `${v >= 0 ? '+' : ''}${v.toFixed(dec)}%`;
}

export function fmtNullableCagr(v: number | null, dec = 2): string {
  if (v === null) return 'N/D';
  return `${v >= 0 ? '+' : ''}${v.toFixed(dec)}%/año`;
}

export interface YearTablesBundle {
  territorio: readonly GeoRowBase[];
  demografia: readonly GeoRowBase[];
  educacion: readonly GeoRowBase[];
  viviendaFisica: readonly GeoRowBase[];
  viviendaServicios: readonly GeoRowBase[];
  hogaresEstructura: readonly GeoRowBase[];
  hogaresEquipamiento: readonly GeoRowBase[];
}

export interface TerritoryYearSummary {
  year: CensusYear;
  hasData: boolean;
  pob: number | null;
  viv: number | null;
  hog: number | null;
  persHogar: number | null;
  dem: DemografiaStats | null;
  /** Percentages in 0..100, or null when unmeasured (N/D) */
  alfa10: number | null;
  alfa15: number | null;
  univ: number | null;
  vivOcupPct: number | null;
  vivDesocPct: number | null;
  vivConstPct: number | null;
  vivOcasPct: number | null;
  casaPct: number | null;
  aptoPct: number | null;
  ranchoPct: number | null;
  elec: number | null;
  agua: number | null;
  excretas: number | null;
  basura: number | null;
  gas: number | null;
  hogUniPct: number | null;
  hogNucPct: number | null;
  hogExtPct: number | null;
  hogCompPct: number | null;
  banoExclPct: number | null;
  cocExclPct: number | null;
  internet: number | null;
  movil: number | null;
  computadora: number | null;
  nevera: number | null;
  lavadora: number | null;
  aire: number | null;
  microondas: number | null;
  carro: number | null;
  moto: number | null;
}

export function summarizeTerritoryForYear(
  year: CensusYear,
  bundle: YearTablesBundle,
  geo: GeoFilter
): TerritoryYearSummary {
  const sTer = sumColumns(filterRowsByGeo(bundle.territorio, geo));
  const pobRaw = num(sTer, 'total_personas');
  const vivRaw = num(sTer, 'total_viviendas');
  const hogRaw = num(sTer, 'total_hogares');
  const hasData = pobRaw > 0 || vivRaw > 0;

  if (!hasData) {
    return {
      year,
      hasData: false,
      pob: null,
      viv: null,
      hog: null,
      persHogar: null,
      dem: null,
      alfa10: null,
      alfa15: null,
      univ: null,
      vivOcupPct: null,
      vivDesocPct: null,
      vivConstPct: null,
      vivOcasPct: null,
      casaPct: null,
      aptoPct: null,
      ranchoPct: null,
      elec: null,
      agua: null,
      excretas: null,
      basura: null,
      gas: null,
      hogUniPct: null,
      hogNucPct: null,
      hogExtPct: null,
      hogCompPct: null,
      banoExclPct: null,
      cocExclPct: null,
      internet: null,
      movil: null,
      computadora: null,
      nevera: null,
      lavadora: null,
      aire: null,
      microondas: null,
      carro: null,
      moto: null,
    };
  }

  const sDemRaw = sumColumns(filterRowsByGeo(bundle.demografia, geo));
  const sDem = computeDemografia(sDemRaw);
  const sEdu = sumColumns(filterRowsByGeo(bundle.educacion, geo));
  const sViv = sumColumns(filterRowsByGeo(bundle.viviendaFisica, geo));
  const sSrv = sumColumns(filterRowsByGeo(bundle.viviendaServicios, geo));
  const sEst = sumColumns(filterRowsByGeo(bundle.hogaresEstructura, geo));
  const sEq = sumColumns(filterRowsByGeo(bundle.hogaresEquipamiento, geo));

  const totViv = num(sViv, 'total_viviendas');
  const totHog = num(sEst, 'total_hogares');
  const totEq = num(sEq, 'total_hogares');

  const srvBase = num(sSrv, 'viv_servicios_base');
  const gasDen = num(sSrv, 'gas_directo_si') + num(sSrv, 'gas_directo_no');

  const microDen = num(sEq, 'art_microondas__1') + num(sEq, 'art_microondas__2');

  return {
    year,
    hasData: true,
    pob: pobRaw,
    viv: vivRaw,
    hog: hogRaw,
    persHogar: hogRaw > 0 ? pobRaw / hogRaw : null,
    dem: sDem.total > 0 ? sDem : null,
    alfa10: safeRatePct(num(sEdu, 'alfa10_si'), num(sEdu, 'alfa10_si') + num(sEdu, 'alfa10_no')),
    alfa15: safeRatePct(num(sEdu, 'alfa15_si'), num(sEdu, 'alfa15_si') + num(sEdu, 'alfa15_no')),
    univ: safeRatePct(num(sEdu, 'univ_si'), num(sEdu, 'univ_si') + num(sEdu, 'univ_no')),
    vivOcupPct: safeRatePct(num(sViv, 'viv_ocupadas'), totViv),
    vivDesocPct: safeRatePct(num(sViv, 'viv_desocupadas'), totViv),
    vivConstPct: safeRatePct(num(sViv, 'viv_en_construccion'), totViv),
    vivOcasPct: safeRatePct(num(sViv, 'viv_ocasionales'), totViv),
    casaPct: safeRatePct(num(sViv, 'viv_fam_ocup_casa') + num(sViv, 'viv_fam_no_ocup_casa'), totViv),
    aptoPct: safeRatePct(num(sViv, 'viv_fam_ocup_apartamento') + num(sViv, 'viv_fam_no_ocup_apartamento'), totViv),
    ranchoPct: safeRatePct(num(sViv, 'viv_fam_ocup_rancho') + num(sViv, 'viv_fam_no_ocup_rancho'), totViv),
    elec: safeRatePct(num(sSrv, 'servicio_electrico__1') + num(sSrv, 'servicio_electrico__2'), srvBase),
    agua: safeRatePct(num(sSrv, 'agua_abastecimiento__1') + num(sSrv, 'agua_abastecimiento__2'), srvBase),
    excretas: safeRatePct(num(sSrv, 'excretas__1') + num(sSrv, 'excretas__2'), srvBase),
    basura: safeRatePct(num(sSrv, 'basura_eliminacion__1') + num(sSrv, 'basura_eliminacion__2'), srvBase),
    gas: gasDen > 0 ? safeRatePct(num(sSrv, 'gas_directo_si'), srvBase) : null,
    hogUniPct: safeRatePct(num(sEst, 'tipo_hogar__uni'), totHog),
    hogNucPct: safeRatePct(num(sEst, 'tipo_hogar__nuc'), totHog),
    hogExtPct: safeRatePct(num(sEst, 'tipo_hogar__ext'), totHog),
    hogCompPct: safeRatePct(num(sEst, 'tipo_hogar__comp'), totHog),
    banoExclPct: safeRatePct(
      num(sEst, 'bano_ducha_exclusivo__1'),
      num(sEst, 'bano_ducha_exclusivo__1') + num(sEst, 'bano_ducha_exclusivo__2')
    ),
    cocExclPct: safeRatePct(
      num(sEst, 'cocina_exclusiva__1'),
      num(sEst, 'cocina_exclusiva__1') + num(sEst, 'cocina_exclusiva__2')
    ),
    internet: safeRatePct(num(sEq, 'tec_internet__1'), totEq),
    movil: safeRatePct(num(sEq, 'tec_movil__1'), totEq),
    computadora: safeRatePct(num(sEq, 'tec_computadora__1'), totEq),
    nevera: safeRatePct(num(sEq, 'art_nevera__1'), totEq),
    lavadora: safeRatePct(num(sEq, 'art_lavadora__1'), totEq),
    aire: safeRatePct(num(sEq, 'art_aire__1'), totEq),
    microondas: microDen > 0 ? safeRatePct(num(sEq, 'art_microondas__1'), totEq) : null,
    carro: safeRatePct(num(sEq, 'veh_carro__1'), totEq),
    moto: safeRatePct(num(sEq, 'veh_moto__1'), totEq),
  };
}

export function checkTerritorialComparability(
  territorioByYear: Record<CensusYear, readonly GeoRowBase[]>,
  years: readonly CensusYear[],
  geo: GeoFilter
): CensusYear[] {
  const missing: CensusYear[] = [];
  for (const y of years) {
    const rows = territorioByYear[y] || [];
    if (rows.length === 0) continue;
    const sums = sumColumns(filterRowsByGeo(rows, geo));
    if (num(sums, 'total_personas') === 0 && num(sums, 'total_viviendas') === 0) {
      missing.push(y);
    }
  }
  return missing;
}
