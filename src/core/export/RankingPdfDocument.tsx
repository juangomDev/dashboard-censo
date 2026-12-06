import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';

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

const COLORS = {
  navy: '#162A52',
  accent: '#1B4F8A',
  male: '#1B4F8A',
  female: '#C25943',
  ink: '#141821',
  inkSec: '#4B5563',
  inkMut: '#6B7280',
  hairline: '#E2E8F0',
  well: '#F4F6FA',
  white: '#FFFFFF',
};

const s = StyleSheet.create({
  page: {
    paddingTop: 22,
    paddingBottom: 38,
    paddingHorizontal: 32,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: COLORS.ink,
    backgroundColor: COLORS.white,
  },
  watermarkWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watermarkImg: {
    width: 440,
    opacity: 0.20,
    transform: 'rotate(-35deg)',
  },
  headerWrap: {
    marginBottom: 12,
  },
  metaTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  metaDate: {
    fontSize: 7.5,
    color: COLORS.inkMut,
    width: 115,
  },
  metaCenter: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
    textAlign: 'center',
    flex: 1,
  },
  metaSpacer: {
    width: 115,
  },
  bannerImg: {
    height: 34,
    objectFit: 'contain',
    objectPosition: 'left',
    marginBottom: 8,
  },
  bannerDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
    marginBottom: 4,
  },
  titleStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 6,
    paddingBottom: 8,
    marginBottom: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.hairline,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  breadcrumb: {
    fontSize: 7.5,
    color: COLORS.accent,
    marginBottom: 2,
  },
  title: {
    fontSize: 15,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
  },
  metaRight: {
    alignItems: 'flex-end',
  },
  metricBadge: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.navy,
    marginBottom: 2,
  },
  countSub: {
    fontSize: 7.2,
    color: COLORS.inkMut,
  },
  sexLegendRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  swatch: {
    width: 7,
    height: 7,
    borderRadius: 1.5,
  },
  legendTxt: {
    fontSize: 7.5,
    color: COLORS.inkSec,
  },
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
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    flexShrink: 1,
  },
  rankNum: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.inkMut,
    width: 20,
  },
  rowName: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
  },
  rowSub: {
    fontSize: 7,
    color: COLORS.inkMut,
  },
  rowVal: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
    flexShrink: 0,
  },
  barTrack: {
    height: 6,
    backgroundColor: '#E8EDF5',
    borderRadius: 3,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  barFill: {
    height: 6,
    backgroundColor: COLORS.accent,
    borderRadius: 3,
  },
  footer: {
    position: 'absolute',
    left: 32,
    right: 32,
    bottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 0.75,
    borderTopColor: COLORS.hairline,
    fontSize: 7.5,
    color: COLORS.inkMut,
  },
});

export function RankingPdfDocument({ data }: { data: RankingPdfData }) {
  return (
    <Document
      title={`${data.title} — ${data.metricLabel} — Censo Básico 2024`}
      author="Instituto Nacional de Estadística (INE Venezuela)"
      subject="Ranking Territorial Censo Básico 2024"
    >
      <Page size="LETTER" style={s.page}>
        {data.watermarkUrl ? (
          <View style={s.watermarkWrap} fixed>
            <Image src={data.watermarkUrl} style={s.watermarkImg} />
          </View>
        ) : null}

        <View style={s.headerWrap} fixed>
          <View style={s.metaTopRow}>
            <Text style={s.metaDate}>{data.generatedAt}</Text>
            <Text style={s.metaCenter}>Censo Básico 2024 — INE Venezuela</Text>
            <View style={s.metaSpacer} />
          </View>
          {data.bannerUrl ? <Image src={data.bannerUrl} style={s.bannerImg} /> : null}
          <View style={s.bannerDivider} />
        </View>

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
              <View style={[s.swatch, { backgroundColor: COLORS.male }]} />
              <Text style={s.legendTxt}>Hombres</Text>
            </View>
            <View style={s.legendItem}>
              <View style={[s.swatch, { backgroundColor: COLORS.female }]} />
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
                  <View style={{ width: `${Math.min(100, r.malePct || 0)}%`, backgroundColor: COLORS.male, height: 6 }} />
                  <View style={{ width: `${Math.min(100, r.femalePct || 0)}%`, backgroundColor: COLORS.female, height: 6 }} />
                </>
              ) : (
                <View style={[s.barFill, { width: `${Math.min(100, Math.max(0.5, r.totalPct))}%` }]} />
              )}
            </View>
          </View>
        ))}

        <View style={s.footer} fixed>
          <Text>Fuente: INE · Censo Básico 2024 · divulgacion.ine.gob.ve/dashboard</Text>
          <Text render={({ pageNumber, totalPages }) => `Pág. ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
