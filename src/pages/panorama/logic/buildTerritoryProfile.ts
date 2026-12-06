import {
  computeDemografia,
  computeServiciosRates,
  filterRowsByGeo,
  fmtInt,
  fmtPct,
  groupRowsByKey,
  num,
  safeDiv,
  sumColumns,
  type DemografiaStats,
} from '../../../services/data/aggregator';
import { AGE_LABELS, type GeoFilter, type GeoRowBase } from '../../../services/data/types';
import { HOUSING_TYPES } from './metricsConfig';

export interface ProfileIndicator {
  label: string;
  val: number;
  ref: number | null;
}

export interface TerritoryProfile {
  title: string;
  infoTitle: string;
  badge: string;
  pobCur: number;
  vivCur: number;
  hogCur: number;
  persHogar: number;
  refEdadMediana: number | null;
  stat1Label: string;
  stat1Val: string;
  stat1Sub: string;
  stat2Label: string;
  stat2Val: string;
  refShort: string;
  refName: string;
  hasRef: boolean;
  summary: string;
  dem: DemografiaStats;
  modalGroup: string;
  occ: Array<{ label: string; pct: number; color: string }>;
  tiposViv: Array<{ label: string; pct: number }>;
  servicios: ProfileIndicator[];
  srvPromedio: number;
  tiposHogar: Array<{ label: string; pct: number }>;
  banoExcl: number;
  cocExcl: number;
  equip: ProfileIndicator[];
  bands: Array<{ label: string; h: number; m: number }>;
  bandMax: number;
  indicators: ProfileIndicator[];
}

export function buildTerritoryProfile(params: {
  geo: GeoFilter;
  meta: { entName: string; munName: string; parName: string };
  terRows: readonly GeoRowBase[];
  demRows: readonly GeoRowBase[];
  eduRows: readonly GeoRowBase[];
  vivRows: readonly GeoRowBase[];
  srvRows: readonly GeoRowBase[];
  estRows: readonly GeoRowBase[];
  eqRows: readonly GeoRowBase[];
}): TerritoryProfile {
  const { geo, meta, terRows, demRows, eduRows, vivRows, srvRows, estRows, eqRows } = params;
  const curFilter = { ent: geo.ent, mun: geo.mun, par: geo.par };
  const refFilter = geo.par
    ? { ent: geo.ent, mun: geo.mun, par: '' }
    : geo.mun
      ? { ent: geo.ent, mun: '', par: '' }
      : geo.ent
        ? { ent: '', mun: '', par: '' }
        : null;

  const curTer = sumColumns(filterRowsByGeo(terRows, curFilter));
  const curDem = computeDemografia(sumColumns(filterRowsByGeo(demRows, curFilter)));
  const curEdu = sumColumns(filterRowsByGeo(eduRows, curFilter));
  const curViv = sumColumns(filterRowsByGeo(vivRows, curFilter));
  const curSrv = computeServiciosRates(sumColumns(filterRowsByGeo(srvRows, curFilter)));
  const curEst = sumColumns(filterRowsByGeo(estRows, curFilter));
  const curEq = sumColumns(filterRowsByGeo(eqRows, curFilter));

  const refTer = refFilter ? sumColumns(filterRowsByGeo(terRows, refFilter)) : null;
  const refDem = refFilter ? computeDemografia(sumColumns(filterRowsByGeo(demRows, refFilter))) : null;
  const refEdu = refFilter ? sumColumns(filterRowsByGeo(eduRows, refFilter)) : null;
  const refSrv = refFilter ? computeServiciosRates(sumColumns(filterRowsByGeo(srvRows, refFilter))) : null;
  const refEq = refFilter ? sumColumns(filterRowsByGeo(eqRows, refFilter)) : null;

  const pobCur = num(curTer, 'total_personas');
  const vivCur = num(curTer, 'total_viviendas');
  const hogCur = num(curTer, 'total_hogares');
  const pobRef = refTer ? num(refTer, 'total_personas') : 0;

  let title = 'Ficha Nacional';
  let infoTitle = 'Ficha Nacional';
  let badge = 'República Bolivariana';
  let stat1Label = 'Entidades';
  let stat1Val = '25';
  let stat1Sub = '';
  let stat2Label = 'Municipios';
  let stat2Val = '336';
  let refShort = '';
  let refName = '';
  let summary = 'Resumen demográfico, educativo y de servicios básicos de toda Venezuela en el Censo Básico 2024.';

  if (geo.par) {
    const munPars = filterRowsByGeo(terRows, { ent: geo.ent, mun: geo.mun, par: '' }).sort(
      (a, b) => Number(b.total_personas || 0) - Number(a.total_personas || 0)
    );
    const rankPos = Math.max(1, munPars.findIndex((p) => p.cod_parroquia === geo.par) + 1);
    title = `Parroquia ${meta.parName}`;
    infoTitle = 'Ficha Parroquial';
    badge = `Cód. ${geo.par}`;
    stat1Label = 'Puesto Mun.';
    stat1Val = `#${rankPos}`;
    stat1Sub = `de ${munPars.length}`;
    stat2Label = 'Peso en Mun.';
    stat2Val = fmtPct(safeDiv(pobCur, pobRef));
    refShort = 'Mun';
    refName = `Mun. ${meta.munName}`;
    summary = `Resumen demográfico, educativo y de servicios de ${meta.parName} frente al promedio de Mun. ${meta.munName}.`;
  } else if (geo.mun) {
    const entMunsMap = groupRowsByKey(filterRowsByGeo(terRows, { ent: geo.ent, mun: '', par: '' }), 'cod_municipio');
    const entMuns = Array.from(entMunsMap.entries())
      .map(([cod, rows]) => ({ cod, pob: num(sumColumns(rows), 'total_personas') }))
      .sort((a, b) => b.pob - a.pob);
    const rankPos = Math.max(1, entMuns.findIndex((m) => m.cod === geo.mun) + 1);
    title = `Mun. ${meta.munName}`;
    infoTitle = 'Ficha Municipal';
    badge = `Cód. ${geo.mun}`;
    stat1Label = 'Puesto Est.';
    stat1Val = `#${rankPos}`;
    stat1Sub = `de ${entMuns.length}`;
    stat2Label = 'Peso en Est.';
    stat2Val = fmtPct(safeDiv(pobCur, pobRef));
    refShort = 'Est';
    refName = meta.entName;
    summary = `Resumen demográfico, educativo y de servicios de Mun. ${meta.munName} frente al promedio de ${meta.entName}.`;
  } else if (geo.ent) {
    const allEntsMap = groupRowsByKey(terRows, 'cod_entidad');
    const allEnts = Array.from(allEntsMap.entries())
      .map(([cod, rows]) => ({ cod, pob: num(sumColumns(rows), 'total_personas') }))
      .sort((a, b) => b.pob - a.pob);
    const rankPos = Math.max(1, allEnts.findIndex((e) => e.cod === geo.ent) + 1);
    title = meta.entName;
    infoTitle = 'Ficha Estatal';
    badge = `Cód. ${geo.ent}`;
    stat1Label = 'Puesto Nac.';
    stat1Val = `#${rankPos}`;
    stat1Sub = `de ${allEnts.length}`;
    stat2Label = 'Peso Nac.';
    stat2Val = fmtPct(safeDiv(pobCur, pobRef));
    refShort = 'Nac';
    refName = 'Venezuela';
    summary = `Resumen demográfico, educativo y de servicios de ${meta.entName} frente al promedio nacional.`;
  } else {
    const entCount = new Set(terRows.map((r) => r.cod_entidad).filter(Boolean)).size;
    const munCount = new Set(terRows.map((r) => r.cod_municipio).filter(Boolean)).size;
    stat1Val = fmtInt(entCount);
    stat2Val = fmtInt(munCount);
  }

  const totViv = num(curViv, 'total_viviendas') || 1;
  const totHog = num(curEst, 'total_hogares') || 1;
  const totEq = num(curEq, 'total_hogares') || 1;
  const totEqRef = refEq ? num(refEq, 'total_hogares') || 1 : 1;

  const occ = [
    { label: 'Ocupadas', pct: safeDiv(num(curViv, 'viv_ocupadas'), totViv), color: 'var(--accent-ink)' },
    { label: 'Desocup.', pct: safeDiv(num(curViv, 'viv_desocupadas'), totViv), color: '#B56C18' },
    { label: 'Construc.', pct: safeDiv(num(curViv, 'viv_en_construccion'), totViv), color: 'var(--female-color)' },
    { label: 'Ocasional', pct: safeDiv(num(curViv, 'viv_ocasionales'), totViv), color: 'var(--ink-tertiary)' },
  ];

  const tiposViv = HOUSING_TYPES.map((t) => ({
    label: t.label,
    pct: safeDiv(num(curViv, `viv_fam_ocup_${t.key}`) + num(curViv, `viv_fam_no_ocup_${t.key}`), totViv),
  }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 4);

  const servicios: ProfileIndicator[] = [
    { label: 'Electricidad', val: curSrv.pctElec, ref: refSrv ? refSrv.pctElec : null },
    { label: 'Agua', val: curSrv.pctAgua, ref: refSrv ? refSrv.pctAgua : null },
    { label: 'Gas Directo', val: curSrv.pctGas, ref: refSrv ? refSrv.pctGas : null },
    { label: 'Basura', val: curSrv.pctBasura, ref: refSrv ? refSrv.pctBasura : null },
    { label: 'Excretas', val: curSrv.pctExcretas, ref: refSrv ? refSrv.pctExcretas : null },
  ];
  const srvPromedio = servicios.reduce((acc, s) => acc + s.val, 0) / servicios.length;

  const tiposHogar = [
    { label: 'Nuclear', pct: safeDiv(num(curEst, 'tipo_hogar__nuc'), totHog) },
    { label: 'Extendido', pct: safeDiv(num(curEst, 'tipo_hogar__ext'), totHog) },
    { label: 'Unipersonal', pct: safeDiv(num(curEst, 'tipo_hogar__uni'), totHog) },
    { label: 'Compuesto', pct: safeDiv(num(curEst, 'tipo_hogar__comp'), totHog) },
  ];

  const banoExcl = safeDiv(
    num(curEst, 'bano_ducha_exclusivo__1'),
    num(curEst, 'bano_ducha_exclusivo__1') + num(curEst, 'bano_ducha_exclusivo__2')
  );
  const cocExcl = safeDiv(
    num(curEst, 'cocina_exclusiva__1'),
    num(curEst, 'cocina_exclusiva__1') + num(curEst, 'cocina_exclusiva__2')
  );

  const equip: ProfileIndicator[] = [
    { label: 'Móvil', key: 'tec_movil__1' },
    { label: 'Internet', key: 'tec_internet__1' },
    { label: 'Computadora', key: 'tec_computadora__1' },
    { label: 'Nevera', key: 'art_nevera__1' },
    { label: 'Lavadora', key: 'art_lavadora__1' },
    { label: 'Aire Acond.', key: 'art_aire__1' },
    { label: 'Carro', key: 'veh_carro__1' },
    { label: 'Moto', key: 'veh_moto__1' },
  ].map((item) => ({
    label: item.label,
    val: safeDiv(num(curEq, item.key), totEq),
    ref: refEq ? safeDiv(num(refEq, item.key), totEqRef) : null,
  }));

  const bands = AGE_LABELS.map((label, idx) => ({
    label,
    h: curDem.edadH[idx] || 0,
    m: curDem.edadM[idx] || 0,
  })).reverse();
  const bandMax = Math.max(...bands.map((b) => Math.max(b.h, b.m)), 1);

  return {
    title,
    infoTitle,
    badge,
    pobCur,
    vivCur,
    hogCur,
    persHogar: safeDiv(pobCur, hogCur),
    refEdadMediana: refDem ? refDem.edadMediana : null,
    stat1Label,
    stat1Val,
    stat1Sub,
    stat2Label,
    stat2Val,
    refShort,
    refName,
    hasRef: Boolean(refFilter),
    summary,
    dem: curDem,
    modalGroup: AGE_LABELS[curDem.modalIdx] || '—',
    occ,
    tiposViv,
    servicios,
    srvPromedio,
    tiposHogar,
    banoExcl,
    cocExcl,
    equip,
    bands,
    bandMax,
    indicators: [
      {
        label: 'Alfabetismo 15+',
        val: safeDiv(num(curEdu, 'alfa15_si'), num(curEdu, 'alfa15_si') + num(curEdu, 'alfa15_no')),
        ref: refEdu ? safeDiv(num(refEdu, 'alfa15_si'), num(refEdu, 'alfa15_si') + num(refEdu, 'alfa15_no')) : null,
      },
      {
        label: 'Título Univ.',
        val: safeDiv(num(curEdu, 'univ_si'), num(curEdu, 'univ_si') + num(curEdu, 'univ_no')),
        ref: refEdu ? safeDiv(num(refEdu, 'univ_si'), num(refEdu, 'univ_si') + num(refEdu, 'univ_no')) : null,
      },
      { label: 'Electricidad', val: curSrv.pctElec, ref: refSrv ? refSrv.pctElec : null },
      { label: 'Agua', val: curSrv.pctAgua, ref: refSrv ? refSrv.pctAgua : null },
      { label: 'Gas Directo', val: curSrv.pctGas, ref: refSrv ? refSrv.pctGas : null },
      {
        label: 'Internet',
        val: safeDiv(num(curEq, 'tec_internet__1'), totEq),
        ref: refEq ? safeDiv(num(refEq, 'tec_internet__1'), totEqRef) : null,
      },
    ],
  };
}
