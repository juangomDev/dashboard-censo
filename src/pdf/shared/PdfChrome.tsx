import { Circle, Image, Path, Svg, Text, View } from '@react-pdf/renderer';
import { pdfBaseStyles as s, pdfFmtDec, pdfFmtInt } from './pdfTheme';

export function PdfWatermark({ url }: { url?: string }) {
  if (!url) return null;
  return (
    <View style={s.watermarkWrap} fixed>
      <Image src={url} style={s.watermarkImg} />
    </View>
  );
}

export interface PdfTerritoryHeaderInfo {
  breadcrumb: string;
  territoryName: string;
  pob: number;
  viv: number;
  hog: number;
  persHogar: number;
}

function PdfTricolorLine() {
  return (
    <View style={s.tricolorRow}>
      <View style={s.tricolorY} />
      <View style={s.tricolorB} />
      <View style={s.tricolorR} />
    </View>
  );
}

function KpiIcon({ kind, color }: { kind: 'pob' | 'viv' | 'hog' | 'ph'; color: string }) {
  if (kind === 'pob') {
    return (
      <Svg width={8.5} height={8.5} viewBox="0 0 24 24">
        <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke={color} strokeWidth={2.3} fill="none" />
        <Circle cx={9} cy={7} r={4} stroke={color} strokeWidth={2.3} fill="none" />
        <Path d="M22 21v-2a4 4 0 0 0-3-3.87" stroke={color} strokeWidth={2.3} fill="none" />
        <Path d="M16 3.13a4 4 0 0 1 0 7.75" stroke={color} strokeWidth={2.3} fill="none" />
      </Svg>
    );
  }
  if (kind === 'viv') {
    return (
      <Svg width={8.5} height={8.5} viewBox="0 0 24 24">
        <Path d="M3 10.5L12 3l9 7.5" stroke={color} strokeWidth={2.3} fill="none" />
        <Path d="M5 9.5V20h14V9.5" stroke={color} strokeWidth={2.3} fill="none" />
        <Path d="M9.5 20v-6h5v6" stroke={color} strokeWidth={2.3} fill="none" />
      </Svg>
    );
  }
  if (kind === 'hog') {
    return (
      <Svg width={8.5} height={8.5} viewBox="0 0 24 24">
        <Path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" stroke={color} strokeWidth={2.3} fill="none" />
        <Path d="M2 21h20" stroke={color} strokeWidth={2.3} fill="none" />
        <Path d="M10 8h4M10 12h4M10 16h4" stroke={color} strokeWidth={2.2} fill="none" />
      </Svg>
    );
  }
  return (
    <Svg width={8.5} height={8.5} viewBox="0 0 24 24">
      <Path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke={color} strokeWidth={2.3} fill="none" />
      <Circle cx={8.5} cy={7} r={4} stroke={color} strokeWidth={2.3} fill="none" />
      <Path d="M17 11l2 2 4-4" stroke={color} strokeWidth={2.3} fill="none" />
    </Svg>
  );
}

const KPI_TONES = {
  pob: '#1B4F8A',
  viv: '#0A83B8',
  hog: '#1E7A4C',
  ph: '#B56C18',
} as const;

export function PdfHeader({
  generatedAt,
  bannerUrl,
  bannerRightUrl,
  territoryStrip,
}: {
  generatedAt: string;
  bannerUrl: string;
  bannerRightUrl?: string;
  territoryStrip?: PdfTerritoryHeaderInfo;
}) {
  return (
    <View style={s.headerWrap} fixed>
      <View style={s.metaTopRow}>
        <Text style={s.metaDate}>{generatedAt}</Text>
        <Text style={s.metaCenter}>Censo Básico 2024 — INE Venezuela</Text>
        <View style={s.metaSpacer} />
      </View>

      <View style={s.bannerRow}>
        {bannerUrl ? <Image src={bannerUrl} style={s.bannerImg} /> : <View />}
        {bannerRightUrl ? <Image src={bannerRightUrl} style={s.bannerRightImg} /> : null}
      </View>

      {territoryStrip ? (
        <View style={s.terStrip}>
          <View style={s.terLeft}>
            <Text style={s.breadcrumb}>{territoryStrip.breadcrumb}</Text>
            <Text style={s.terTitle}>{territoryStrip.territoryName}</Text>
          </View>
          <View style={s.kpiStrip}>
            <View style={[s.kpiItem, { borderLeftColor: KPI_TONES.pob }]}>
              <View style={s.kpiHeadRow}>
                <KpiIcon kind="pob" color={KPI_TONES.pob} />
                <Text style={s.kpiLbl}>POBLACIÓN</Text>
              </View>
              <Text style={s.kpiVal}>{pdfFmtInt(territoryStrip.pob)}</Text>
            </View>
            <View style={[s.kpiItem, { borderLeftColor: KPI_TONES.viv }]}>
              <View style={s.kpiHeadRow}>
                <KpiIcon kind="viv" color={KPI_TONES.viv} />
                <Text style={s.kpiLbl}>VIVIENDAS</Text>
              </View>
              <Text style={s.kpiVal}>{pdfFmtInt(territoryStrip.viv)}</Text>
            </View>
            <View style={[s.kpiItem, { borderLeftColor: KPI_TONES.hog }]}>
              <View style={s.kpiHeadRow}>
                <KpiIcon kind="hog" color={KPI_TONES.hog} />
                <Text style={s.kpiLbl}>HOGARES</Text>
              </View>
              <Text style={s.kpiVal}>{pdfFmtInt(territoryStrip.hog)}</Text>
            </View>
            <View style={[s.kpiItem, { borderLeftColor: KPI_TONES.ph }]}>
              <View style={s.kpiHeadRow}>
                <KpiIcon kind="ph" color={KPI_TONES.ph} />
                <Text style={s.kpiLbl}>PERS./HOGAR</Text>
              </View>
              <Text style={s.kpiVal}>{pdfFmtDec(territoryStrip.persHogar, 2)}</Text>
            </View>
          </View>
        </View>
      ) : null}

      <PdfTricolorLine />
    </View>
  );
}

export function PdfFooter() {
  return (
    <View style={s.footer} fixed>
      <Text>Fuente: INE · Censo Básico 2024 · divulgacion.ine.gob.ve/dashboard</Text>
      <Text render={({ pageNumber, totalPages }) => `Pág. ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

export function PdfSectionHeading({ title, refLegend }: { title: string; refLegend?: string }) {
  return (
    <View style={s.secHeadRow}>
      <Text style={s.secTitle}>{title}</Text>
      {refLegend ? <Text style={s.secRefLegend}>{refLegend}</Text> : null}
    </View>
  );
}
