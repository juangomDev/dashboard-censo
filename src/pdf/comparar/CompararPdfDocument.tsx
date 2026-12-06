import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PdfFooter, PdfHeader, PdfWatermark } from '../shared/PdfChrome';
import { PDF_COLORS, pdfBaseStyles as base } from '../shared/pdfTheme';
import type { CompararPdfData, CompararPdfSection } from './compararPdfTypes';

const s = StyleSheet.create({
  titleStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 6,
    paddingBottom: 8,
    marginBottom: 8,
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.hairline,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.hairline,
  },
  eyebrow: { fontSize: 7.5, color: PDF_COLORS.accent, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  title: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.ink },
  verdictText: { fontSize: 8, color: PDF_COLORS.inkSec, lineHeight: 1.4, marginBottom: 8 },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.hairline,
  },
  kpiItem: { flex: 1, borderLeftWidth: 2.5, paddingLeft: 7 },
  kpiLbl: { fontSize: 6.8, color: PDF_COLORS.inkMut, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  kpiVal: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.ink },
  secHead: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.navy,
    marginTop: 6,
    marginBottom: 4,
    paddingBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.accent,
  },
  tblHeader: {
    flexDirection: 'row',
    backgroundColor: '#F3F6FA',
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderBottomWidth: 0.7,
    borderBottomColor: PDF_COLORS.hairline,
  },
  tblRow: {
    flexDirection: 'row',
    paddingVertical: 3.8,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: '#EEF2F7',
  },
  colLbl: { flex: 2.2, fontSize: 7.8, color: PDF_COLORS.ink },
  colVal: { flex: 1, fontSize: 7.8, textAlign: 'right', color: PDF_COLORS.ink },
  colDiff: { flex: 1, fontSize: 7.8, textAlign: 'right', fontFamily: 'Helvetica-Bold' },
  thTxt: { fontSize: 7, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.inkMut },
  noteBox: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.hairline,
  },
  noteTxt: { fontSize: 7.2, color: PDF_COLORS.inkMut, lineHeight: 1.4 },
});

function renderSection(sec: CompararPdfSection, nameA: string, nameB: string) {
  return (
    <View key={sec.title} wrap={false}>
      <Text style={s.secHead}>{sec.title}</Text>
      <View style={s.tblHeader}>
        <Text style={[s.colLbl, s.thTxt]}>INDICADOR</Text>
        <Text style={[s.colVal, s.thTxt]}>{nameA.toUpperCase()}</Text>
        <Text style={[s.colVal, s.thTxt]}>{nameB.toUpperCase()}</Text>
        <Text style={[s.colDiff, s.thTxt]}>DIF. (A−B)</Text>
      </View>
      {sec.rows.map((r) => (
        <View key={r.label} style={s.tblRow}>
          <Text style={s.colLbl}>{r.label}</Text>
          <Text style={s.colVal}>{r.valA}</Text>
          <Text style={s.colVal}>{r.valB}</Text>
          <Text style={[s.colDiff, { color: r.positive ? '#1E7A4C' : '#C25943' }]}>{r.diffText}</Text>
        </View>
      ))}
    </View>
  );
}

export function CompararPdfDocument({ data }: { data: CompararPdfData }) {
  const page1Sections = data.sections.slice(0, 2);
  const page2Sections = data.sections.slice(2);

  return (
    <Document
      title={`Comparativa ${data.nameA} vs ${data.nameB} — Censo Básico 2024`}
      author="Instituto Nacional de Estadística (INE Venezuela)"
      subject="Boletín Comparativo Territorial Censo Básico 2024"
    >
      <Page size="LETTER" style={base.page}>
        <PdfWatermark url={data.watermarkUrl} />
        <PdfHeader generatedAt={data.generatedAt} bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} />

        <View style={s.titleStrip}>
          <View>
            <Text style={s.eyebrow}>BOLETÍN COMPARATIVO TERRITORIAL · CENSO BÁSICO 2024</Text>
            <Text style={s.title}>{data.nameA} vs {data.nameB}</Text>
          </View>
        </View>

        <Text style={s.verdictText}>{data.verdictSummary}</Text>

        <View style={s.kpiRow}>
          <View style={[s.kpiItem, { borderLeftColor: PDF_COLORS.accent }]}>
            <Text style={s.kpiLbl}>VENTAJAS DE {data.nameA.toUpperCase()}</Text>
            <Text style={s.kpiVal}>{data.winsA} indicadores</Text>
          </View>
          <View style={[s.kpiItem, { borderLeftColor: '#1E7A4C' }]}>
            <Text style={s.kpiLbl}>VENTAJAS DE {data.nameB.toUpperCase()}</Text>
            <Text style={s.kpiVal}>{data.winsB} indicadores</Text>
          </View>
          <View style={[s.kpiItem, { borderLeftColor: '#B56C18' }]}>
            <Text style={s.kpiLbl}>MAYOR DIFERENCIA</Text>
            <Text style={s.kpiVal}>{data.topGapLabel} ({data.topGapText})</Text>
          </View>
        </View>

        {page1Sections.map((sec) => renderSection(sec, data.nameA, data.nameB))}
        <PdfFooter />
      </Page>

      {page2Sections.length > 0 && (
        <Page size="LETTER" style={base.page}>
          <PdfWatermark url={data.watermarkUrl} />
          <PdfHeader generatedAt={data.generatedAt} bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} />
          {page2Sections.map((sec) => renderSection(sec, data.nameA, data.nameB))}
          <View style={s.noteBox}>
            <Text style={s.noteTxt}>
              Nota metodológica: las diferencias en indicadores porcentuales se expresan en puntos porcentuales (pp = % A − % B).
              Las tasas de alfabetismo y educación superior excluyen la categoría NO APLICA. Fuente oficial: Instituto Nacional de Estadística (INE), Censo Básico 2024.
            </Text>
          </View>
          <PdfFooter />
        </Page>
      )}
    </Document>
  );
}
