export interface FichaPdfIndicator {
  label: string;
  val: number;
  ref: number | null;
}

export interface FichaPdfSlice {
  label: string;
  pct: number;
  count?: number;
  color?: string;
}

export interface FichaPdfAgeBand {
  label: string;
  h: number;
  m: number;
}

export interface FichaPdfData {
  /** Institutional banner absolute URL (e.g. origin + /dashboard/banner.jpeg) */
  bannerUrl: string;
  /** Optional watermark image URL or PNG data URL */
  watermarkUrl?: string;
  /** Formatted timestamp string */
  generatedAt: string;
  /** Clean filename without extension */
  fileSlug: string;
  /** Breadcrumb shown above territory name */
  breadcrumb: string;
  /** Display territory name (e.g. "Venezuela", "Zulia", "Mun. Libertador", "Parroquia El Paraíso") */
  territoryName: string;
  /** Short name for silhouette center */
  shortMapName: string;
  /** Level code badge */
  badge: string;
  /** Level type */
  level: 'nacional' | 'entidad' | 'municipio' | 'parroquia';
  /** Parent comparison label (e.g. "Venezuela", "Zulia", "Mun. Libertador") */
  refName: string;
  refShort: string;
  hasRef: boolean;

  /** Header 4 KPIs */
  pob: number;
  viv: number;
  hog: number;
  persHogar: number;

  /** Context stats */
  stat1Label: string;
  stat1Val: string;
  stat1Sub: string;
  stat2Label: string;
  stat2Val: string;

  /** Territory silhouette paths (1 path for single unit, or array for national outline) */
  mapPaths: string[];
  mapIsMulti: boolean;

  /** Demography */
  hombres: number;
  mujeres: number;
  edadMediana: number;
  refEdadMediana: number | null;
  indiceMasculinidad: number;
  indiceEnvejecimiento: number;
  razonDependencia: number;
  depJuvenil: number;
  depVejez: number;
  pctJovenes: number;
  pctAdultos: number;
  pctMayores: number;
  pctMujeresFertiles: number;
  modalGroup: string;
  ageBands: FichaPdfAgeBand[];

  /** Education (3 indicators: Alfa 10+, Alfa 15+, Título Univ.) */
  educacion: FichaPdfIndicator[];

  /** Housing */
  occ: FichaPdfSlice[];
  tiposViv: FichaPdfSlice[];

  /** Services (5 basic) */
  servicios: FichaPdfIndicator[];
  srvPromedio: number;

  /** Households structure */
  tiposHogar: FichaPdfSlice[];
  tamanoHogar: FichaPdfSlice[];
  cuartosDormir: FichaPdfSlice[];
  banoExcl: number;
  cocExcl: number;

  /** Equipment & TIC (15 indicators grouped cleanly) */
  tic: FichaPdfIndicator[];
  electrodomesticos: FichaPdfIndicator[];
  movilidad: FichaPdfIndicator[];
}

export function computeSvgPathsBBox(paths: string[]): { minX: number; minY: number; width: number; height: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const numRe = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

  for (const d of paths) {
    const nums = d.match(numRe);
    if (!nums || nums.length < 2) continue;
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const x = Number(nums[i]);
      const y = Number(nums[i + 1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  const w = Math.max(maxX - minX, 1);
  const h = Math.max(maxY - minY, 1);
  const padX = w * 0.08;
  const padY = h * 0.08;
  return {
    minX: minX - padX,
    minY: minY - padY,
    width: w + padX * 2,
    height: h + padY * 2,
  };
}
