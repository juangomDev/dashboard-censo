export interface RankingPdfRow {
  rank: number;
  name: string;
  sub: string;
  valFormatted: string;
  totalPct: number;
  malePct?: number;
  femalePct?: number;
  hasSplit?: boolean;
  noPoly?: boolean;
}

export interface RankingPdfData {
  bannerUrl: string;
  bannerRightUrl?: string;
  watermarkUrl?: string;
  generatedAt: string;
  fileSlug: string;
  breadcrumb: string;
  title: string;
  metricLabel: string;
  metricShort: string;
  totalUnits: number;
  showSexLegend: boolean;
  rows: RankingPdfRow[];
}
