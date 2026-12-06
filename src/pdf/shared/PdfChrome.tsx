import { Image, Text, View } from '@react-pdf/renderer';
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

export function PdfHeader({
  generatedAt,
  bannerUrl,
  territoryStrip,
}: {
  generatedAt: string;
  bannerUrl: string;
  territoryStrip?: PdfTerritoryHeaderInfo;
}) {
  return (
    <View style={s.headerWrap} fixed>
      <View style={s.metaTopRow}>
        <Text style={s.metaDate}>{generatedAt}</Text>
        <Text style={s.metaCenter}>Censo Básico 2024 — INE Venezuela</Text>
        <View style={s.metaSpacer} />
      </View>
      {bannerUrl ? <Image src={bannerUrl} style={s.bannerImg} /> : null}
      {territoryStrip ? (
        <View style={s.terStrip}>
          <View style={s.terLeft}>
            <Text style={s.breadcrumb}>{territoryStrip.breadcrumb}</Text>
            <Text style={s.terTitle}>{territoryStrip.territoryName}</Text>
          </View>
          <View style={s.kpiStrip}>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>POBLACIÓN</Text>
              <Text style={s.kpiVal}>{pdfFmtInt(territoryStrip.pob)}</Text>
            </View>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>VIVIENDAS</Text>
              <Text style={s.kpiVal}>{pdfFmtInt(territoryStrip.viv)}</Text>
            </View>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>HOGARES</Text>
              <Text style={s.kpiVal}>{pdfFmtInt(territoryStrip.hog)}</Text>
            </View>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>PERS./HOGAR</Text>
              <Text style={s.kpiVal}>{pdfFmtDec(territoryStrip.persHogar, 2)}</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={s.bannerDivider} />
      )}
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
