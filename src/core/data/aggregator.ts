import catalogoRaw from './catalogo.json';
import { AGE_SLUGS, type GeoFilter, type GeoRowBase } from './types';

const CATALOGO_GROUPS = catalogoRaw.groups as Record<string, Record<string, string>>;

export const fmtInt = (n: number): string => Math.round(n || 0).toLocaleString('es-VE');
export const fmtPct = (n: number, dec = 1): string => `${((n || 0) * 100).toFixed(dec)}%`;
export const fmtDec = (n: number, dec = 2): string => Number(n || 0).toFixed(dec);
export const fmtCompact = (v: number): string => {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}k`;
  return fmtInt(v);
};

export function getCatalogLabel(group: string, key: string, fallback?: string): string {
  return CATALOGO_GROUPS[group]?.[key] ?? fallback ?? key;
}

export function filterRowsByGeo<T extends GeoRowBase>(rows: readonly T[], geo: GeoFilter): T[] {
  if (!geo.ent && !geo.mun && !geo.par) return rows as T[];
  return rows.filter((r) => {
    if (geo.ent && r.cod_entidad !== geo.ent) return false;
    if (geo.mun && r.cod_municipio !== geo.mun) return false;
    if (geo.par && r.cod_parroquia !== geo.par) return false;
    return true;
  });
}

export function groupRowsByKey<T extends GeoRowBase>(
  rows: readonly T[],
  key: 'cod_entidad' | 'cod_municipio' | 'cod_parroquia'
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = r[key];
    const bucket = map.get(k);
    if (bucket) bucket.push(r);
    else map.set(k, [r]);
  }
  return map;
}

export function sumColumns(rows: readonly GeoRowBase[]): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const r of rows) {
    for (const [k, v] of Object.entries(r)) {
      if (typeof v === 'number') {
        sums[k] = (sums[k] || 0) + v;
      }
    }
  }
  return sums;
}

export function num(sums: Record<string, number>, key: string): number {
  return sums[key] || 0;
}

export function safeDiv(numerator: number, denominator: number): number {
  return denominator > 0 ? numerator / denominator : 0;
}

export function getTerritoryMeta(rows: readonly GeoRowBase[], geo: GeoFilter): {
  name: string;
  level: '' | 'ENTIDAD FEDERAL' | 'MUNICIPIO' | 'PARROQUIA';
  entName: string;
  munName: string;
  parName: string;
} {
  if (!geo.ent) {
    return { name: 'Venezuela', level: '', entName: '', munName: '', parName: '' };
  }
  const sample = filterRowsByGeo(rows, geo)[0];
  const entName = sample?.entidad ?? geo.ent;
  const munName = sample?.municipio ?? geo.mun;
  const parName = sample?.parroquia ?? geo.par;
  if (geo.par) return { name: `Parroquia ${parName}`, level: 'PARROQUIA', entName, munName, parName };
  if (geo.mun) return { name: `Municipio ${munName}`, level: 'MUNICIPIO', entName, munName, parName: '' };
  return { name: entName, level: 'ENTIDAD FEDERAL', entName, munName: '', parName: '' };
}

export interface DemografiaStats {
  total: number;
  hombres: number;
  mujeres: number;
  edadH: number[];
  edadM: number[];
  indiceMasculinidad: number;
  imJovenes: number;
  imAdultos: number;
  imMayores: number;
  indiceEnvejecimiento: number;
  razonDependencia: number;
  depJuvenil: number;
  depVejez: number;
  pctJovenes: number;
  pctAdultos: number;
  pctMayores: number;
  mujeresFertiles: number;
  pctMujeresFertiles: number;
  edadMediana: number;
  modalIdx: number;
}

export function computeDemografia(sums: Record<string, number>): DemografiaStats {
  const edadH = AGE_SLUGS.map((s) => num(sums, `edad_h_${s}`));
  const edadM = AGE_SLUGS.map((s) => num(sums, `edad_m_${s}`));
  const hombres = num(sums, 'hombres') || edadH.reduce((a, b) => a + b, 0);
  const mujeres = num(sums, 'mujeres') || edadM.reduce((a, b) => a + b, 0);
  const total = num(sums, 'total_personas') || hombres + mujeres;

  const jovH = edadH.slice(0, 3).reduce((a, b) => a + b, 0);
  const jovM = edadM.slice(0, 3).reduce((a, b) => a + b, 0);
  const jov = jovH + jovM;
  const aduH = edadH.slice(3, 13).reduce((a, b) => a + b, 0);
  const aduM = edadM.slice(3, 13).reduce((a, b) => a + b, 0);
  const adu = aduH + aduM;
  const mayH = edadH.slice(13).reduce((a, b) => a + b, 0);
  const mayM = edadM.slice(13).reduce((a, b) => a + b, 0);
  const may = mayH + mayM;
  const mujeresFertiles = edadM.slice(3, 10).reduce((a, b) => a + b, 0);

  const half = total / 2;
  let cum = 0;
  let edadMediana = 30;
  let modalIdx = 0;
  let modalVal = -1;
  for (let i = 0; i < 18; i++) {
    const g = edadH[i] + edadM[i];
    if (g > modalVal) {
      modalVal = g;
      modalIdx = i;
    }
    if (cum < half && cum + g >= half) {
      edadMediana = i * 5 + (g > 0 ? ((half - cum) / g) * 5 : 0);
    }
    cum += g;
  }

  return {
    total,
    hombres,
    mujeres,
    edadH,
    edadM,
    indiceMasculinidad: safeDiv(hombres, mujeres) * 100,
    imJovenes: safeDiv(jovH, jovM) * 100,
    imAdultos: safeDiv(aduH, aduM) * 100,
    imMayores: safeDiv(mayH, mayM) * 100,
    indiceEnvejecimiento: safeDiv(may, jov) * 100,
    razonDependencia: safeDiv(jov + may, adu) * 100,
    depJuvenil: safeDiv(jov, adu) * 100,
    depVejez: safeDiv(may, adu) * 100,
    pctJovenes: safeDiv(jov, total),
    pctAdultos: safeDiv(adu, total),
    pctMayores: safeDiv(may, total),
    mujeresFertiles,
    pctMujeresFertiles: safeDiv(mujeresFertiles, mujeres),
    edadMediana,
    modalIdx,
  };
}

export function computeServiciosRates(sums: Record<string, number>) {
  const base = num(sums, 'viv_servicios_base');
  const aguaSi = num(sums, 'agua_abastecimiento__1') + num(sums, 'agua_abastecimiento__2');
  const elecSi = num(sums, 'servicio_electrico__1') + num(sums, 'servicio_electrico__2');
  const gasSi = num(sums, 'gas_directo_si');
  const basuraSi = num(sums, 'basura_eliminacion__1') + num(sums, 'basura_eliminacion__2');
  const excretasSi = num(sums, 'excretas__1') + num(sums, 'excretas__2');
  return {
    base,
    aguaSi,
    elecSi,
    gasSi,
    basuraSi,
    excretasSi,
    pctAgua: safeDiv(aguaSi, base),
    pctElec: safeDiv(elecSi, base),
    pctGas: safeDiv(gasSi, base),
    pctBasura: safeDiv(basuraSi, base),
    pctExcretas: safeDiv(excretasSi, base),
  };
}
