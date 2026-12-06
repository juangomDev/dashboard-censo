import {
  computeDemografia,
  computeServiciosRates,
  fmtDec,
  fmtInt,
  fmtPct,
  num,
  safeDiv,
  sumColumns,
} from '../../../services/data/aggregator';
import type { GeoRowBase } from '../../../services/data/types';

export type MetricKey =
  | 'pob'
  | 'sexo'
  | 'alfa15'
  | 'internet'
  | 'agua'
  | 'viv_ocup'
  | 'viv_desoc'
  | 'viv_apto'
  | 'viv_casa'
  | 'viv_rancho'
  | 'edad_med'
  | 'envejec'
  | 'srv_prom'
  | 'elec'
  | 'gas'
  | 'univ';

export type FichaTab = 'resumen' | 'demografia' | 'vivienda' | 'hogares';

export interface MetricConfig {
  label: string;
  short: string;
  fmt: (v: number) => string;
  calc: (rows: GeoRowBase[]) => number;
}

export const FICHA_CTA: Record<FichaTab, { label: string; to: string }> = {
  resumen: { label: 'Explorar Análisis y Brechas', to: '/analisis' },
  demografia: { label: 'Explorar Demografía y Pirámide', to: '/demografia' },
  vivienda: { label: 'Explorar Vivienda Física', to: '/vivienda' },
  hogares: { label: 'Explorar Hogares y TIC', to: '/hogares' },
};

export const HOUSING_TYPES = [
  { key: 'casa', label: 'Casa' },
  { key: 'apartamento', label: 'Apto.' },
  { key: 'quinta', label: 'Quinta' },
  { key: 'apto_quinta', label: 'Apto. Qta.' },
  { key: 'rancho', label: 'Rancho' },
  { key: 'indigena', label: 'Indígena' },
] as const;

export const PRIMARY_METRICS: ReadonlyArray<{ key: MetricKey; label: string }> = [
  { key: 'pob', label: 'Población' },
  { key: 'sexo', label: 'Sexo' },
  { key: 'alfa15', label: 'Alfabetismo' },
  { key: 'internet', label: 'Internet' },
  { key: 'agua', label: 'Agua' },
];

export const EXTRA_METRIC_GROUPS: ReadonlyArray<{
  group: string;
  items: ReadonlyArray<{ key: MetricKey; label: string }>;
}> = [
  {
    group: 'Vivienda',
    items: [
      { key: 'viv_ocup', label: 'Viviendas Ocupadas' },
      { key: 'viv_desoc', label: 'Viviendas Desocupadas' },
      { key: 'viv_casa', label: 'Casas (%)' },
      { key: 'viv_apto', label: 'Apartamentos (%)' },
      { key: 'viv_rancho', label: 'Ranchos (%)' },
    ],
  },
  {
    group: 'Demografía',
    items: [
      { key: 'edad_med', label: 'Edad Mediana' },
      { key: 'envejec', label: 'Envejecimiento' },
    ],
  },
  {
    group: 'Servicios y Educación',
    items: [
      { key: 'srv_prom', label: 'Cobertura Servicios' },
      { key: 'elec', label: 'Electricidad' },
      { key: 'gas', label: 'Gas Directo' },
      { key: 'univ', label: 'Título Universitario' },
    ],
  },
];

export const EXTRA_METRIC_SET = new Set<MetricKey>(
  EXTRA_METRIC_GROUPS.flatMap((g) => g.items.map((i) => i.key))
);

export const METRICS_MAP: Record<MetricKey, MetricConfig> = {
  pob: {
    label: 'Población Total',
    short: 'Población',
    fmt: fmtInt,
    calc: (rows) => num(sumColumns(rows), 'total_personas'),
  },
  sexo: {
    label: 'Predominio por Sexo',
    short: 'Sexo',
    fmt: (v) => `${v.toFixed(1)} H/100M`,
    calc: (rows) => {
      const s = sumColumns(rows);
      return safeDiv(num(s, 'hombres'), num(s, 'mujeres')) * 100;
    },
  },
  alfa15: {
    label: 'Alfabetismo (15+)',
    short: 'Alfabetismo',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      const si = num(s, 'alfa15_si');
      const no = num(s, 'alfa15_no');
      return safeDiv(si, si + no);
    },
  },
  internet: {
    label: 'Hogares con Internet',
    short: 'Internet',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      return safeDiv(num(s, 'tec_internet__1'), num(s, 'total_hogares'));
    },
  },
  agua: {
    label: 'Cobertura de Agua',
    short: 'Agua',
    fmt: (v) => fmtPct(v),
    calc: (rows) => computeServiciosRates(sumColumns(rows)).pctAgua,
  },
  viv_ocup: {
    label: 'Viviendas Ocupadas',
    short: 'Viv. Ocupadas',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      return safeDiv(num(s, 'viv_ocupadas'), num(s, 'total_viviendas'));
    },
  },
  viv_desoc: {
    label: 'Viviendas Desocupadas',
    short: 'Viv. Desocupadas',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      return safeDiv(num(s, 'viv_desocupadas'), num(s, 'total_viviendas'));
    },
  },
  viv_casa: {
    label: 'Viviendas Tipo Casa',
    short: 'Casas',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      return safeDiv(num(s, 'viv_fam_ocup_casa') + num(s, 'viv_fam_no_ocup_casa'), num(s, 'total_viviendas'));
    },
  },
  viv_apto: {
    label: 'Viviendas Tipo Apartamento',
    short: 'Apartamentos',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      return safeDiv(num(s, 'viv_fam_ocup_apartamento') + num(s, 'viv_fam_no_ocup_apartamento'), num(s, 'total_viviendas'));
    },
  },
  viv_rancho: {
    label: 'Viviendas Tipo Rancho',
    short: 'Ranchos',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      return safeDiv(num(s, 'viv_fam_ocup_rancho') + num(s, 'viv_fam_no_ocup_rancho'), num(s, 'total_viviendas'));
    },
  },
  edad_med: {
    label: 'Edad Mediana',
    short: 'Edad Mediana',
    fmt: (v) => `${fmtDec(v, 1)} años`,
    calc: (rows) => computeDemografia(sumColumns(rows)).edadMediana,
  },
  envejec: {
    label: 'Índice de Envejecimiento',
    short: 'Envejecimiento',
    fmt: (v) => `${fmtDec(v, 1)} /100`,
    calc: (rows) => computeDemografia(sumColumns(rows)).indiceEnvejecimiento,
  },
  srv_prom: {
    label: 'Cobertura Promedio de Servicios',
    short: 'Servicios',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const r = computeServiciosRates(sumColumns(rows));
      return (r.pctElec + r.pctAgua + r.pctGas + r.pctBasura + r.pctExcretas) / 5;
    },
  },
  elec: {
    label: 'Servicio Eléctrico',
    short: 'Electricidad',
    fmt: (v) => fmtPct(v),
    calc: (rows) => computeServiciosRates(sumColumns(rows)).pctElec,
  },
  gas: {
    label: 'Gas Directo',
    short: 'Gas Directo',
    fmt: (v) => fmtPct(v),
    calc: (rows) => computeServiciosRates(sumColumns(rows)).pctGas,
  },
  univ: {
    label: 'Título Universitario',
    short: 'Universitarios',
    fmt: (v) => fmtPct(v),
    calc: (rows) => {
      const s = sumColumns(rows);
      const si = num(s, 'univ_si');
      const no = num(s, 'univ_no');
      return safeDiv(si, si + no);
    },
  },
};
