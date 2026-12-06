export interface CompararPdfRow {
  label: string;
  valA: string;
  valB: string;
  diffText: string;
  positive: boolean;
}

export interface CompararPdfSection {
  title: string;
  rows: CompararPdfRow[];
}

export interface CompararPdfData {
  nameA: string;
  nameB: string;
  generatedAt: string;
  bannerUrl: string;
  bannerRightUrl?: string;
  watermarkUrl?: string;
  winsA: number;
  winsB: number;
  topGapLabel: string;
  topGapText: string;
  verdictSummary: string;
  sections: CompararPdfSection[];
}
