import { APP_CONFIG } from '../../../config/env';
import type { FichaPdfData } from '../../../pdf/ficha/fichaPdfTypes';
import type { RankingPdfData } from '../../../pdf/ranking/rankingPdfTypes';
import { filterRowsByGeo, num, safeDiv, sumColumns } from '../../../services/data/aggregator';
import type { GeoAdmin1Payload, GeoFilter, GeoGroupedPayload, GeoRowBase } from '../../../services/data/types';
import type { TerritoryProfile } from './buildTerritoryProfile';
import { HOUSING_TYPES, type MetricConfig, type MetricKey } from './metricsConfig';

export interface RankItem {
  id: string;
  name: string;
  sub: string;
  val: number;
  hombres: number;
  mujeres: number;
  noPoly?: boolean;
  onClick: () => void;
  active: boolean;
}

function formatNowEsVe(): string {
  return new Date().toLocaleString('es-VE', {
    day: 'numeric',
    month: 'numeric',
    year: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function slugify(raw: string, fallback: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || fallback
  );
}

function buildBreadcrumb(geo: GeoFilter, meta: { entName: string; munName: string; parName: string }): string {
  if (geo.par) return `Venezuela / ${meta.entName} / ${meta.munName} / ${meta.parName}`;
  if (geo.mun) return `Venezuela / ${meta.entName} / ${meta.munName}`;
  if (geo.ent) return `Venezuela / ${meta.entName}`;
  return 'Venezuela';
}

export function buildFichaPdfPayload(params: {
  geo: GeoFilter;
  meta: { entName: string; munName: string; parName: string };
  profile: TerritoryProfile;
  adm1?: GeoAdmin1Payload;
  adm2?: GeoGroupedPayload;
  adm3?: GeoGroupedPayload;
  eduRows: readonly GeoRowBase[];
  vivRows: readonly GeoRowBase[];
  estRows: readonly GeoRowBase[];
  eqRows: readonly GeoRowBase[];
}): FichaPdfData {
  const { geo, meta, profile, adm1, adm2, adm3, eduRows, vivRows, estRows, eqRows } = params;

  let mapPaths: string[] = [];
  let mapIsMulti = false;
  if (geo.par && adm3?.data[geo.mun]) {
    const f = adm3.data[geo.mun].find((x) => x.cod === geo.par);
    if (f) mapPaths = [f.d];
  } else if (geo.mun && adm2?.data[geo.ent]) {
    const f = adm2.data[geo.ent].find((x) => x.cod === geo.mun);
    if (f) mapPaths = [f.d];
  } else if (geo.ent && adm1) {
    const f = adm1.data.find((x) => x.cod === geo.ent);
    if (f) mapPaths = [f.d];
  } else if (adm1) {
    mapPaths = [...adm1.data.map((x) => x.d), ...(adm1.esequibo ? [adm1.esequibo.d] : [])];
    mapIsMulti = true;
  }

  const level: FichaPdfData['level'] = geo.par ? 'parroquia' : geo.mun ? 'municipio' : geo.ent ? 'entidad' : 'nacional';
  const shortMapName = geo.par ? meta.parName : geo.mun ? meta.munName : geo.ent ? meta.entName : 'Venezuela';
  const displayName = geo.par
    ? `Parroquia ${meta.parName}`
    : geo.mun
      ? `Municipio ${meta.munName}`
      : geo.ent
        ? meta.entName
        : 'Venezuela';

  const curFilter = { ent: geo.ent, mun: geo.mun, par: geo.par };
  const refFilter = geo.par
    ? { ent: geo.ent, mun: geo.mun, par: '' }
    : geo.mun
      ? { ent: geo.ent, mun: '', par: '' }
      : geo.ent
        ? { ent: '', mun: '', par: '' }
        : null;

  const curViv = sumColumns(filterRowsByGeo(vivRows, curFilter));
  const totV = num(curViv, 'total_viviendas') || 1;
  const tiposVivAll = HOUSING_TYPES.map((t) => ({
    label: t.label,
    pct: safeDiv(num(curViv, `viv_fam_ocup_${t.key}`) + num(curViv, `viv_fam_no_ocup_${t.key}`), totV),
  })).sort((a, b) => b.pct - a.pct);

  const curEdu = sumColumns(filterRowsByGeo(eduRows, curFilter));
  const refEdu = refFilter ? sumColumns(filterRowsByGeo(eduRows, refFilter)) : null;
  const educacionAll = [
    {
      label: 'Alfabetismo 10+',
      val: safeDiv(num(curEdu, 'alfa10_si'), num(curEdu, 'alfa10_si') + num(curEdu, 'alfa10_no')),
      ref: refEdu ? safeDiv(num(refEdu, 'alfa10_si'), num(refEdu, 'alfa10_si') + num(refEdu, 'alfa10_no')) : null,
    },
    ...profile.indicators.slice(0, 2),
  ];

  const curEst = sumColumns(filterRowsByGeo(estRows, curFilter));
  const totH = num(curEst, 'total_hogares') || 1;
  const tamanoHogar = [
    { label: '1 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k1'), totH) },
    { label: '2 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k2'), totH) },
    { label: '3 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k3'), totH) },
    { label: '4 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k4'), totH) },
    { label: '5 pers.', pct: safeDiv(num(curEst, 'tamano_clase__k5'), totH) },
    { label: '6+ pers.', pct: safeDiv(num(curEst, 'tamano_clase__k6mas'), totH) },
  ];

  const cuartosRaw = [
    num(curEst, 'cuartos_dormir__0'),
    num(curEst, 'cuartos_dormir__1'),
    num(curEst, 'cuartos_dormir__2'),
    num(curEst, 'cuartos_dormir__3'),
    num(curEst, 'cuartos_dormir__4'),
    num(curEst, 'cuartos_dormir__5mas'),
  ];
  const cuartosTot = cuartosRaw.reduce((a, b) => a + b, 0) || totH;
  const cuartosDormir = ['0 dorm.', '1 dorm.', '2 dorm.', '3 dorm.', '4 dorm.', '5+ dorm.'].map((label, i) => ({
    label,
    pct: safeDiv(cuartosRaw[i], cuartosTot),
  }));

  const curEq = sumColumns(filterRowsByGeo(eqRows, curFilter));
  const refEq = refFilter ? sumColumns(filterRowsByGeo(eqRows, refFilter)) : null;
  const totEq = num(curEq, 'total_hogares') || 1;
  const totEqRef = refEq ? num(refEq, 'total_hogares') || 1 : 1;
  const mapEqList = (pairs: Array<[string, string]>) =>
    pairs.map(([key, label]) => ({
      label,
      val: safeDiv(num(curEq, key), totEq),
      ref: refEq ? safeDiv(num(refEq, key), totEqRef) : null,
    }));

  return {
    bannerUrl: APP_CONFIG.bannerUrl,
    bannerRightUrl: APP_CONFIG.bannerRightUrl,
    watermarkUrl: APP_CONFIG.watermarkUrl,
    generatedAt: formatNowEsVe(),
    fileSlug: slugify(displayName, 'Venezuela'),
    breadcrumb: buildBreadcrumb(geo, meta),
    territoryName: displayName,
    shortMapName,
    badge: profile.badge,
    level,
    refName: profile.refName,
    refShort: profile.refShort,
    hasRef: profile.hasRef,
    pob: profile.pobCur,
    viv: profile.vivCur,
    hog: profile.hogCur,
    persHogar: profile.persHogar,
    stat1Label: profile.stat1Label,
    stat1Val: profile.stat1Val,
    stat1Sub: profile.stat1Sub,
    stat2Label: profile.stat2Label,
    stat2Val: profile.stat2Val,
    mapPaths,
    mapIsMulti,
    hombres: profile.dem.hombres,
    mujeres: profile.dem.mujeres,
    edadMediana: profile.dem.edadMediana,
    refEdadMediana: profile.refEdadMediana,
    indiceMasculinidad: profile.dem.indiceMasculinidad,
    indiceEnvejecimiento: profile.dem.indiceEnvejecimiento,
    razonDependencia: profile.dem.razonDependencia,
    depJuvenil: profile.dem.depJuvenil,
    depVejez: profile.dem.depVejez,
    pctJovenes: profile.dem.pctJovenes,
    pctAdultos: profile.dem.pctAdultos,
    pctMayores: profile.dem.pctMayores,
    pctMujeresFertiles: profile.dem.pctMujeresFertiles,
    modalGroup: profile.modalGroup,
    ageBands: profile.bands,
    educacion: educacionAll,
    occ: profile.occ.map((o) => ({
      label: o.label,
      pct: o.pct,
      color:
        o.label === 'Ocupadas'
          ? '#1B4F8A'
          : o.label === 'Desocup.'
            ? '#B56C18'
            : o.label === 'Construc.'
              ? '#C25943'
              : '#94A3B8',
    })),
    tiposViv: tiposVivAll,
    servicios: profile.servicios,
    srvPromedio: profile.srvPromedio,
    tiposHogar: profile.tiposHogar,
    tamanoHogar,
    cuartosDormir,
    banoExcl: profile.banoExcl,
    cocExcl: profile.cocExcl,
    tic: mapEqList([
      ['tec_televisor__1', 'Televisor'],
      ['tec_movil__1', 'Teléfono móvil'],
      ['tec_tv_suscripcion__1', 'TV suscripción'],
      ['tec_telefono_fijo__1', 'Teléfono fijo'],
      ['tec_internet__1', 'Internet'],
      ['tec_computadora__1', 'Computadora'],
    ]),
    electrodomesticos: mapEqList([
      ['art_nevera__1', 'Nevera'],
      ['art_cocina__1', 'Cocina'],
      ['art_lavadora__1', 'Lavadora'],
      ['art_radio__1', 'Radio'],
      ['art_aire__1', 'Aire acond.'],
      ['art_microondas__1', 'Microondas'],
    ]),
    movilidad: mapEqList([
      ['veh_carro__1', 'Carro'],
      ['veh_bicicleta__1', 'Bicicleta'],
      ['veh_moto__1', 'Moto'],
    ]),
  };
}

export function buildRankingPdfPayload(params: {
  geo: GeoFilter;
  meta: { entName: string; munName: string; parName: string };
  rankTitle: string;
  metric: MetricKey;
  metricCfg: MetricConfig;
  showSexBars: boolean;
  rankItems: readonly RankItem[];
  maxRank: number;
}): RankingPdfData {
  const { geo, meta, rankTitle, metric, metricCfg, showSexBars, rankItems, maxRank } = params;
  const rows = rankItems.map((it, idx) => {
    const hasSplit = showSexBars && it.hombres + it.mujeres > 0;
    const sexTot = it.hombres + it.mujeres || 1;
    const totalPct = metric === 'sexo' ? 100 : (it.val / maxRank) * 100;
    return {
      rank: idx + 1,
      name: it.name,
      sub: it.sub,
      valFormatted: metricCfg.fmt(it.val),
      totalPct,
      malePct: totalPct * (it.hombres / sexTot),
      femalePct: totalPct * (it.mujeres / sexTot),
      hasSplit,
      noPoly: it.noPoly,
    };
  });

  return {
    bannerUrl: APP_CONFIG.bannerUrl,
    bannerRightUrl: APP_CONFIG.bannerRightUrl,
    watermarkUrl: APP_CONFIG.watermarkUrl,
    generatedAt: formatNowEsVe(),
    fileSlug: slugify(`${rankTitle}_${metricCfg.short}`, 'Ranking'),
    breadcrumb: buildBreadcrumb(geo, meta),
    title: rankTitle,
    metricLabel: metricCfg.label,
    metricShort: metricCfg.short,
    totalUnits: rows.length,
    showSexLegend: showSexBars,
    rows,
  };
}
