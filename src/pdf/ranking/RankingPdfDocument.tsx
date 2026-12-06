import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PdfFooter, PdfHeader, PdfWatermark } from '../shared/PdfChrome';
import { PDF_COLORS, pdfBaseStyles as base } from '../shared/pdfTheme';
import type { RankingPdfData } from './rankingPdfTypes';

const s = StyleSheet.create({
  titleStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 6,
    paddingBottom: 8,
    marginBottom: 10,
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.hairline,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.hairline,
  },
  breadcrumb: { fontSize: 7.5, color: PDF_COLORS.accent, marginBottom: 2 },
  title: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.ink },
  metaRight: { alignItems: 'flex-end' },
  metricBadge: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.navy, marginBottom: 2 },
  countSub: { fontSize: 7.2, color: PDF_COLORS.inkMut },
  sexLegendRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginBottom: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 7, height: 7, borderRadius: 1.5 },
  legendTxt: { fontSize: 7.5, color: PDF_COLORS.inkSec },
  rowItem: {
    marginBottom: 7,
    paddingBottom: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: '#EEF2F7',
  },
  rowHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 3,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 5, flexShrink: 1 },
  rankNum: { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.inkMut, width: 20 },
  rowName: { fontSize: 8.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.ink },
  rowSub: { fontSize: 7, color: PDF_COLORS.inkMut },
  rowVal: { fontSize: 8.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.ink, flexShrink: 0 },
  barTrack: {
    height: 6,
    backgroundColor: '#E8EDF5',
    borderRadius: 3,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  barFill: { height: 6, backgroundColor: PDF_COLORS.accent, borderRadius: 3 },
});

export function RankingPdfDocument({ data }: { data: RankingPdfData }) {
  return (
    <Document
      title={`${data.title} — ${data.metricLabel} — Censo Básico 2024`}
      author="Instituto Nacional de Estadística (INE Venezuela)"
      subject="Ranking Territorial Censo Básico 2024"
    >
      <Page size="LETTER" style={base.page}>
        <PdfWatermark url={data.watermarkUrl} />
        <PdfHeader generatedAt={data.generatedAt} bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} />

        <View style={s.titleStrip}>
          <View>
            <Text style={s.breadcrumb}>{data.breadcrumb}</Text>
            <Text style={s.title}>{data.title}</Text>
          </View>
          <View style={s.metaRight}>
            <Text style={s.metricBadge}>Indicador: {data.metricLabel}</Text>
            <Text style={s.countSub}>{data.totalUnits} unidades territoriales (orden descendente)</Text>
          </View>
        </View>

        {data.showSexLegend && (
          <View style={s.sexLegendRow}>
            <View style={s.legendItem}>
              <View style={[s.swatch, { backgroundColor: PDF_COLORS.male }]} />
              <Text style={s.legendTxt}>Hombres</Text>
            </View>
            <View style={s.legendItem}>
              <View style={[s.swatch, { backgroundColor: PDF_COLORS.female }]} />
              <Text style={s.legendTxt}>Mujeres</Text>
            </View>
          </View>
        )}

        {data.rows.map((r) => (
          <View key={`${r.rank}-${r.name}`} style={s.rowItem} wrap={false}>
            <View style={s.rowHead}>
              <View style={s.rowLeft}>
                <Text style={s.rankNum}>#{r.rank}</Text>
                <Text style={s.rowName}>{r.name}</Text>
                <Text style={s.rowSub}>
                  ({r.sub}{r.noPoly ? ' · Sin polígono' : ''})
                </Text>
              </View>
              <Text style={s.rowVal}>{r.valFormatted}</Text>
            </View>
            <View style={s.barTrack}>
              {r.hasSplit ? (
                <>
                  <View style={{ width: `${Math.min(100, r.malePct || 0)}%`, backgroundColor: PDF_COLORS.male, height: 6 }} />
                  <View style={{ width: `${Math.min(100, r.femalePct || 0)}%`, backgroundColor: PDF_COLORS.female, height: 6 }} />
                </>
              ) : (
                <View style={[s.barFill, { width: `${Math.min(100, Math.max(0.5, r.totalPct))}%` }]} />
              )}
            </View>
          </View>
        ))}

        <PdfFooter />
      </Page>
    </Document>
  );
}
