export interface GeoRowBase {
  cod_entidad: string;
  entidad: string;
  cod_municipio: string;
  municipio: string;
  cod_parroquia: string;
  parroquia: string;
  [key: string]: string | number;
}

export interface GeoFilter {
  ent: string;
  mun: string;
  par: string;
}

export interface GeoFeatureSvg {
  cod: string;
  name: string;
  d: string;
  cx?: number;
  cy?: number;
}

export interface GeoAdmin1Payload {
  viewBox: string;
  data: GeoFeatureSvg[];
  esequibo?: {
    name: string;
    d: string;
  };
  context?: string[];
  lake?: string;
}

export interface GeoGroupedPayload {
  viewBox: string;
  data: Record<string, GeoFeatureSvg[]>;
}

export const AGE_SLUGS = [
  '0_4', '5_9', '10_14', '15_19', '20_24', '25_29',
  '30_34', '35_39', '40_44', '45_49', '50_54', '55_59',
  '60_64', '65_69', '70_74', '75_79', '80_84', '85_mas',
] as const;

export const AGE_LABELS = [
  '0-4', '5-9', '10-14', '15-19', '20-24', '25-29',
  '30-34', '35-39', '40-44', '45-49', '50-54', '55-59',
  '60-64', '65-69', '70-74', '75-79', '80-84', '85+',
] as const;
