import type { TerritoryYearSummary } from '../../../services/data/intercensal';

export type IndicatorGroup = 'resumen' | 'servicios' | 'hogares';

export interface IndicatorDef {
  key: keyof TerritoryYearSummary;
  label: string;
  group: IndicatorGroup;
  note?: string;
}

export const PCT_INDICATORS: readonly IndicatorDef[] = [
  { key: 'alfa15', label: 'Alfabetismo 15+', group: 'resumen' },
  {
    key: 'univ',
    label: 'Título Universitario',
    group: 'resumen',
    note: 'En 2011 corresponde a proporción universitaria dentro de Educación Superior (TSU + Univ.).',
  },
  { key: 'vivOcupPct', label: 'Viviendas Ocupadas', group: 'resumen' },
  { key: 'elec', label: 'Electricidad', group: 'servicios' },
  { key: 'agua', label: 'Agua por Tubería', group: 'servicios' },
  { key: 'excretas', label: 'Red de Excretas', group: 'servicios' },
  { key: 'basura', label: 'Aseo / Basura', group: 'servicios' },
  {
    key: 'gas',
    label: 'Gas Directo',
    group: 'servicios',
    note: 'No se midió separado en el Censo 2001 (aparece como N/D en 2001).',
  },
  { key: 'internet', label: 'Internet en el Hogar', group: 'hogares' },
  { key: 'movil', label: 'Teléfono Móvil', group: 'hogares' },
  { key: 'computadora', label: 'Computadora', group: 'hogares' },
  { key: 'nevera', label: 'Nevera', group: 'hogares' },
  { key: 'lavadora', label: 'Lavadora', group: 'hogares' },
  { key: 'aire', label: 'Aire Acondicionado', group: 'hogares' },
  {
    key: 'microondas',
    label: 'Microondas',
    group: 'hogares',
    note: 'No consultado en el Censo 2011 (aparece como N/D en 2011).',
  },
  { key: 'carro', label: 'Carro Particular', group: 'hogares' },
  { key: 'moto', label: 'Moto Particular', group: 'hogares' },
];

export const SUMMARY_KEYS = new Set<keyof TerritoryYearSummary>([
  'alfa15',
  'univ',
  'vivOcupPct',
  'elec',
  'agua',
  'excretas',
  'basura',
  'gas',
  'internet',
  'movil',
]);

export const SMALL_MULTIPLE_KEYS = new Set<keyof TerritoryYearSummary>([
  'alfa15',
  'univ',
  'elec',
  'agua',
  'excretas',
  'basura',
  'gas',
  'internet',
  'movil',
]);

export const COMP_EDAD_LABELS = ['Infancia 0–14', 'Edad activa 15–64', 'Adulto mayor 65+'] as const;
export const COMP_EDAD_COLORS = ['var(--male-color)', 'var(--status-ok)', 'var(--female-color)'] as const;

export const COMP_VIV_LABELS = ['Ocupadas', 'Desocupadas', 'En construcción', 'Ocasionales'] as const;
export const COMP_VIV_COLORS = ['var(--status-ok)', 'var(--status-warn)', 'var(--male-color)', 'var(--ink-tertiary)'] as const;

export const COMP_HOG_LABELS = ['Nuclear', 'Extendido', 'Unipersonal', 'Compuesto'] as const;
export const COMP_HOG_COLORS = ['var(--male-color)', 'var(--status-ok)', 'var(--status-warn)', 'var(--female-color)'] as const;
