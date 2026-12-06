import { StyleSheet } from '@react-pdf/renderer';

export const pdfFmtInt = (n: number) => Math.round(n || 0).toLocaleString('es-VE');
export const pdfFmtPct = (n: number, dec = 1) => `${((n || 0) * 100).toFixed(dec)}%`;
export const pdfFmtDec = (n: number, dec = 1) => Number(n || 0).toFixed(dec);
export const pdfSafeDiv = (a: number, b: number) => (b > 0 ? a / b : 0);

export const PDF_COLORS = {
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
} as const;

export const PDF_DORM_COLORS = ['#7C8494', '#C25943', '#397DC2', '#1B4F8A', '#0A83B8', '#1E7A4C'] as const;

export const pdfBaseStyles = StyleSheet.create({
  page: {
    paddingTop: 22,
    paddingBottom: 38,
    paddingHorizontal: 32,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: PDF_COLORS.ink,
    backgroundColor: PDF_COLORS.white,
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
    marginBottom: 14,
  },
  metaTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  metaDate: {
    fontSize: 7.5,
    color: PDF_COLORS.inkMut,
    width: 115,
  },
  metaCenter: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.ink,
    textAlign: 'center',
    flex: 1,
  },
  metaSpacer: {
    width: 115,
  },
  bannerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  bannerImg: {
    height: 36,
    objectFit: 'contain',
    objectPosition: 'left',
  },
  bannerRightImg: {
    height: 32,
    objectFit: 'contain',
    objectPosition: 'right',
  },
  tricolorRow: {
    flexDirection: 'row',
    height: 2,
    width: '100%',
    marginTop: 2,
  },
  tricolorY: { flex: 1, backgroundColor: '#F7C600' },
  tricolorB: { flex: 1, backgroundColor: '#003893' },
  tricolorR: { flex: 1, backgroundColor: '#CF142B' },
  terStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 9,
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.hairline,
  },
  terLeft: {
    flex: 1,
    paddingRight: 10,
  },
  breadcrumb: {
    fontSize: 7.5,
    color: PDF_COLORS.accent,
    marginBottom: 2,
  },
  terTitle: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.ink,
  },
  kpiStrip: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  kpiItem: {
    alignItems: 'flex-start',
    paddingLeft: 7,
    borderLeftWidth: 2.5,
    borderLeftColor: PDF_COLORS.accent,
  },
  kpiHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 1.5,
  },
  kpiLbl: {
    fontSize: 6.4,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.inkMut,
    letterSpacing: 0.4,
  },
  kpiVal: {
    fontSize: 11.5,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.ink,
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
    borderTopColor: PDF_COLORS.hairline,
    fontSize: 7.5,
    color: PDF_COLORS.inkMut,
  },
  section: {
    marginBottom: 16,
  },
  secHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.hairline,
  },
  secTitle: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.navy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  secRefLegend: {
    fontSize: 7,
    color: PDF_COLORS.inkMut,
  },
  bold: {
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.ink,
  },
  microNote: {
    fontSize: 6.8,
    color: PDF_COLORS.inkMut,
    marginTop: 4,
  },
});
