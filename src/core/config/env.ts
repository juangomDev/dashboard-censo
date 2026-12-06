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

export const APP_CONFIG = {
  basePath: normalizeBasePath(import.meta.env.VITE_BASE_PATH),
  routerBasename: normalizeBasePath(import.meta.env.VITE_BASE_PATH).replace(/\/+$/, '') || '/',
  apiBaseUrl: normalizeApiBase(import.meta.env.VITE_API_BASE_URL),
  bannerUrl: (import.meta.env.VITE_BANNER_URL || 'http://divulgacion.ine.gob.ve/api/v1/i/BTLfgJ23Tt').trim(),
  bannerRightUrl: (import.meta.env.VITE_BANNER_RIGHT_URL || 'http://divulgacion.ine.gob.ve/api/v1/i/NTvCaFDEAr').trim(),
  watermarkUrl: (import.meta.env.VITE_WATERMARK_URL || 'http://divulgacion.ine.gob.ve/api/v1/i/CvLpgTgBVE').trim(),
  requireAuth: String(import.meta.env.VITE_REQUIRE_AUTH || 'false').toLowerCase() === 'true',
  tables: {
    territorio: (import.meta.env.VITE_TABLE_TERRITORIO || 'cukF7SKRZ7').trim(),
    demografia: (import.meta.env.VITE_TABLE_DEMOGRAFIA || 'TbeFUVqgiF').trim(),
    educacion: (import.meta.env.VITE_TABLE_EDUCACION || 'XpiLpVfz7d').trim(),
    viviendaFisica: (import.meta.env.VITE_TABLE_VIVIENDA_FISICA || 'StiZ1THqSs').trim(),
    viviendaServicios: (import.meta.env.VITE_TABLE_VIVIENDA_SERVICIOS || 'QZVGtcgPoY').trim(),
    hogaresEstructura: (import.meta.env.VITE_TABLE_HOGARES_ESTRUCTURA || '65CWywpqnE').trim(),
    hogaresEquipamiento: (import.meta.env.VITE_TABLE_HOGARES_EQUIPAMIENTO || 'aDbD8vjeoG').trim(),
  } satisfies Record<CensusTableKey, string>,
} as const;
