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
  bannerUrl: string;
  bannerRightUrl?: string;
  watermarkUrl?: string;
  generatedAt: string;
  fileSlug: string;
  breadcrumb: string;
  territoryName: string;
  shortMapName: string;
  badge: string;
  level: 'nacional' | 'entidad' | 'municipio' | 'parroquia';
  refName: string;
  refShort: string;
  hasRef: boolean;
  pob: number;
  viv: number;
  hog: number;
  persHogar: number;
  stat1Label: string;
  stat1Val: string;
  stat1Sub: string;
  stat2Label: string;
  stat2Val: string;
  mapPaths: string[];
  mapIsMulti: boolean;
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
  educacion: FichaPdfIndicator[];
  occ: FichaPdfSlice[];
  tiposViv: FichaPdfSlice[];
  servicios: FichaPdfIndicator[];
  srvPromedio: number;
  tiposHogar: FichaPdfSlice[];
  tamanoHogar: FichaPdfSlice[];
  cuartosDormir: FichaPdfSlice[];
  banoExcl: number;
  cocExcl: number;
  tic: FichaPdfIndicator[];
  electrodomesticos: FichaPdfIndicator[];
  movilidad: FichaPdfIndicator[];
}

const SVG_NUM_RE = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

export function computeSvgPathsBBox(paths: string[]): { minX: number; minY: number; width: number; height: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const d of paths) {
    const nums = d.match(SVG_NUM_RE);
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
