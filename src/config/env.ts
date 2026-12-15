import { parseCensusMode, type CensusMode } from './censusMode';

export type CensusYear = string;
export type { CensusMode };

export interface CensusEdition {
  year: CensusYear;
  shortLabel: string;
  fullLabel: string;
  sourceLabel: string;
  isDefault: boolean;
  tables: Record<CensusTableKey, string>;
}

export const DEFAULT_CENSUS_YEAR: CensusYear = '2024';

const IS_SINGLE_2024_BUILD = import.meta.env.VITE_CENSUS_MODE === 'single-2024';
const CENSUS_MODE: CensusMode = IS_SINGLE_2024_BUILD
  ? 'single-2024'
  : parseCensusMode(import.meta.env.VITE_CENSUS_MODE);

export type CensusTableKey =
  | 'territorio'
  | 'demografia'
  | 'educacion'
  | 'viviendaFisica'
  | 'viviendaServicios'
  | 'hogaresEstructura'
  | 'hogaresEquipamiento';

function normalizeBasePath(raw?: string): string {
  const value = (raw || '/dashboard/').trim();
  const withLead = value.startsWith('/') ? value : `/${value}`;
  return withLead.endsWith('/') ? withLead : `${withLead}/`;
}

function normalizeApiBase(raw?: string): string {
  return (raw || 'http://divulgacion.ine.gob.ve/api/v1').trim().replace(/\/+$/, '');
}

export function extractShortCode(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const match = s.match(/\/t\/([^/?#\s]+)/i) || s.match(/^t\/([^/?#\s]+)/i);
  return (match ? match[1] : s).trim();
}

const TABLES_2024: Record<CensusTableKey, string> = {
  territorio: extractShortCode(import.meta.env.VITE_TABLE_TERRITORIO || 'cukF7SKRZ7'),
  demografia: extractShortCode(import.meta.env.VITE_TABLE_DEMOGRAFIA || 'TbeFUVqgiF'),
  educacion: extractShortCode(import.meta.env.VITE_TABLE_EDUCACION || 'XpiLpVfz7d'),
  viviendaFisica: extractShortCode(import.meta.env.VITE_TABLE_VIVIENDA_FISICA || 'StiZ1THqSs'),
  viviendaServicios: extractShortCode(import.meta.env.VITE_TABLE_VIVIENDA_SERVICIOS || 'QZVGtcgPoY'),
  hogaresEstructura: extractShortCode(import.meta.env.VITE_TABLE_HOGARES_ESTRUCTURA || '65CWywpqnE'),
  hogaresEquipamiento: extractShortCode(import.meta.env.VITE_TABLE_HOGARES_EQUIPAMIENTO || 'aDbD8vjeoG'),
};

const EDITION_2024: CensusEdition = {
  year: '2024',
  shortLabel: 'Censo 2024',
  fullLabel: 'Censo Básico 2024',
  sourceLabel: 'Fuente: INE · Censo Básico 2024',
  isDefault: true,
  tables: TABLES_2024,
};

const TABLES_BY_YEAR: Record<CensusYear, Record<CensusTableKey, string>> = IS_SINGLE_2024_BUILD
  ? { '2024': TABLES_2024 }
  : {
      '2024': TABLES_2024,
      '2011': {
        territorio: extractShortCode(import.meta.env.VITE_TABLE_2011_TERRITORIO || 'WN5iDGMEzz'),
        demografia: extractShortCode(import.meta.env.VITE_TABLE_2011_DEMOGRAFIA || 'HuAaY4F2Uo'),
        educacion: extractShortCode(import.meta.env.VITE_TABLE_2011_EDUCACION || 'VuSvWfxY4w'),
        viviendaFisica: extractShortCode(import.meta.env.VITE_TABLE_2011_VIVIENDA_FISICA || '1TsEFfo43W'),
        viviendaServicios: extractShortCode(import.meta.env.VITE_TABLE_2011_VIVIENDA_SERVICIOS || 'UYb1tEmmBs'),
        hogaresEstructura: extractShortCode(import.meta.env.VITE_TABLE_2011_HOGARES_ESTRUCTURA || 'wf5RvQHksV'),
        hogaresEquipamiento: extractShortCode(import.meta.env.VITE_TABLE_2011_HOGARES_EQUIPAMIENTO || 'jama6DYNNG'),
      },
      '2001': {
        territorio: extractShortCode(import.meta.env.VITE_TABLE_2001_TERRITORIO || 'pgoydmdweY'),
        demografia: extractShortCode(import.meta.env.VITE_TABLE_2001_DEMOGRAFIA || 'RfqNRjg98o'),
        educacion: extractShortCode(import.meta.env.VITE_TABLE_2001_EDUCACION || 'yCp1b3bDnh'),
        viviendaFisica: extractShortCode(import.meta.env.VITE_TABLE_2001_VIVIENDA_FISICA || 'o19yyC1qMJ'),
        viviendaServicios: extractShortCode(import.meta.env.VITE_TABLE_2001_VIVIENDA_SERVICIOS || 'hhWTbYJg8U'),
        hogaresEstructura: extractShortCode(import.meta.env.VITE_TABLE_2001_HOGARES_ESTRUCTURA || 'uHCqweWBUJ'),
        hogaresEquipamiento: extractShortCode(import.meta.env.VITE_TABLE_2001_HOGARES_EQUIPAMIENTO || '3oBTG99QrM'),
      },
    };

export const FALLBACK_CENSUS_EDITIONS: readonly CensusEdition[] = IS_SINGLE_2024_BUILD
  ? [EDITION_2024]
  : [
      EDITION_2024,
      {
        year: '2011',
        shortLabel: 'Censo 2011',
        fullLabel: 'XIV Censo Nacional 2011',
        sourceLabel: 'Fuente: INE · XIV Censo Nacional 2011',
        isDefault: false,
        tables: TABLES_BY_YEAR['2011'],
      },
      {
        year: '2001',
        shortLabel: 'Censo 2001',
        fullLabel: 'XIII Censo Nacional 2001',
        sourceLabel: 'Fuente: INE · XIII Censo Nacional 2001',
        isDefault: false,
        tables: TABLES_BY_YEAR['2001'],
      },
    ];

export const APP_CONFIG = {
  basePath: normalizeBasePath(import.meta.env.VITE_BASE_PATH),
  routerBasename: normalizeBasePath(import.meta.env.VITE_BASE_PATH).replace(/\/+$/, '') || '/',
  apiBaseUrl: normalizeApiBase(import.meta.env.VITE_API_BASE_URL),
  bannerUrl: (import.meta.env.VITE_BANNER_URL || 'http://divulgacion.ine.gob.ve/api/v1/i/BTLfgJ23Tt').trim(),
  bannerCenter: (import.meta.env.VITE_BANNER_CENTER_URL || 'http://divulgacion.ine.gob.ve/api/v1/i/zz9iRj6vaV').trim(),
  bannerRightUrl: (import.meta.env.VITE_BANNER_RIGHT_URL || 'http://divulgacion.ine.gob.ve/api/v1/i/NTvCaFDEAr').trim(),
  watermarkUrl: (import.meta.env.VITE_WATERMARK_URL || 'http://divulgacion.ine.gob.ve/api/v1/i/CvLpgTgBVE').trim(),
  requireAuth: String(import.meta.env.VITE_REQUIRE_AUTH || 'false').toLowerCase() === 'true',
  censusMode: CENSUS_MODE,
  isSingleCensus2024: IS_SINGLE_2024_BUILD,
  censusCatalogTable: IS_SINGLE_2024_BUILD
    ? ''
    : extractShortCode(import.meta.env.VITE_TABLE_CENSUS_CATALOG || 'cnZSYQjE6H'),
  tables: TABLES_2024,
  tablesByYear: TABLES_BY_YEAR,
} as const;
