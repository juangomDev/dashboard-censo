import { StyleSheet } from '@react-pdf/renderer';

export const ED_COLORS = {
  primary: '#0f294a',
  accent: '#1d4ed8',
  female: '#c2410c',
  alert: '#ea580c',
  ok: '#15803d',
  ink: '#1e293b',
  inkSec: '#475569',
  inkMut: '#64748b',
  border: '#cbd5e1',
  rowAlt: '#f8fafc',
  track: '#e2e8f0',
  modalBg: '#eff6ff',
  alertBg: '#fff7ed',
  okBg: '#f0fdf4',
  white: '#ffffff',
  tricolorY: '#facc15',
  tricolorB: '#1d4ed8',
  tricolorR: '#dc2626',
} as const;

export const ED_DORM_COLORS = ['#64748b', '#c2410c', '#2563eb', '#0f294a', '#0284c7', '#15803d'] as const;

export const edStyles = StyleSheet.create({
  page: {
    paddingTop: 18,
    paddingBottom: 38,
    paddingHorizontal: 32,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: ED_COLORS.ink,
    backgroundColor: ED_COLORS.white,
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
    width: 420,
    opacity: 0.12,
    transform: 'rotate(-35deg)',
  },

  /* Encabezado institucional fijo */
  headerWrap: {
    marginBottom: 10,
  },
  ribbonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 4,
    borderBottomWidth: 0.6,
    borderBottomColor: ED_COLORS.border,
    marginBottom: 5,
  },
  ribbonLeft: {
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.primary,
    letterSpacing: 0.5,
  },
  ribbonRight: {
    fontSize: 6.5,
    fontFamily: 'Helvetica',
    color: ED_COLORS.inkSec,
    letterSpacing: 0.2,
  },
  bannerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  bannerImg: {
    height: 30,
    objectFit: 'contain',
    objectPosition: 'left',
  },
  bannerRightImg: {
    height: 28,
    objectFit: 'contain',
    objectPosition: 'right',
  },
  tricolorRow: {
    flexDirection: 'row',
    height: 2.5,
    width: '100%',
  },
  tricolorY: { flex: 1, backgroundColor: ED_COLORS.tricolorY },
  tricolorB: { flex: 1, backgroundColor: ED_COLORS.tricolorB },
  tricolorR: { flex: 1, backgroundColor: ED_COLORS.tricolorR },

  /* Bloque de título de portada (solo pág. 1) */
  titleBlock: {
    marginTop: 6,
    marginBottom: 10,
  },
  kickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  kicker: {
    fontSize: 7.4,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.accent,
    letterSpacing: 0.8,
  },
  genDate: {
    fontSize: 7.2,
    color: ED_COLORS.inkMut,
  },
  mainTitle: {
    fontSize: 21,
    fontFamily: 'Times-Bold',
    color: ED_COLORS.primary,
    lineHeight: 1.15,
    marginBottom: 2,
  },
  subTitle: {
    fontSize: 8.8,
    color: ED_COLORS.inkSec,
  },

  /* Bloque Ejecutivo Superior (4 KPIs) */
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: ED_COLORS.border,
    borderTopWidth: 2.5,
    borderTopColor: ED_COLORS.primary,
    borderRadius: 3,
    backgroundColor: ED_COLORS.rowAlt,
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  kpiLabel: {
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.inkSec,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  kpiValue: {
    fontSize: 16,
    fontFamily: 'Times-Bold',
    color: ED_COLORS.primary,
    marginBottom: 2,
  },
  kpiSub: {
    fontSize: 7.1,
    color: ED_COLORS.inkSec,
  },

  /* Secciones */
  section: {
    marginBottom: 11,
  },
  secHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    borderBottomWidth: 1.5,
    borderBottomColor: ED_COLORS.primary,
    paddingBottom: 3,
    marginBottom: 7,
  },
  secTitle: {
    fontSize: 12.8,
    fontFamily: 'Times-Bold',
    color: ED_COLORS.primary,
  },
  secNum: {
    color: ED_COLORS.accent,
  },
  secLegend: {
    fontSize: 6.8,
    color: ED_COLORS.inkMut,
  },

  /* Narrativa */
  narrativeBox: {
    backgroundColor: ED_COLORS.rowAlt,
    borderLeftWidth: 4,
    borderLeftColor: ED_COLORS.primary,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  narrativeText: {
    fontSize: 8.5,
    lineHeight: 1.48,
    color: ED_COLORS.ink,
  },
  bodyText: {
    fontSize: 8.3,
    lineHeight: 1.45,
    color: ED_COLORS.inkSec,
    marginBottom: 6,
  },
  microNote: {
    fontSize: 6.9,
    color: ED_COLORS.inkMut,
    marginTop: 4,
    lineHeight: 1.35,
  },

  /* Tablas institucionales */
  table: {
    width: '100%',
    borderWidth: 0.6,
    borderColor: ED_COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 6,
  },
  tHead: {
    flexDirection: 'row',
    backgroundColor: ED_COLORS.primary,
    paddingVertical: 4.5,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  tHeadTxt: {
    fontSize: 7.2,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.white,
    letterSpacing: 0.2,
  },
  tRow: {
    flexDirection: 'row',
    paddingVertical: 4.2,
    paddingHorizontal: 6,
    borderTopWidth: 0.5,
    borderTopColor: ED_COLORS.border,
    alignItems: 'center',
    backgroundColor: ED_COLORS.white,
  },
  tRowAlt: {
    backgroundColor: ED_COLORS.rowAlt,
  },
  tRowHighlight: {
    backgroundColor: ED_COLORS.modalBg,
  },
  tCell: {
    fontSize: 7.9,
    color: ED_COLORS.ink,
  },
  tCellBold: {
    fontSize: 7.9,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.ink,
  },
  tCellNum: {
    fontSize: 7.9,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.ink,
    textAlign: 'right',
  },
  tCellMut: {
    fontSize: 7.3,
    color: ED_COLORS.inkSec,
    textAlign: 'right',
  },

  /* Layout helpers */
  row2: { flexDirection: 'row', gap: 12 },
  col50: { flex: 1 },
  col58: { width: '58%' },
  col42: { width: '42%' },
  col55: { width: '55%' },
  col45: { width: '45%' },
  subHead: {
    fontSize: 8.2,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.primary,
    marginBottom: 4,
  },

  /* Badges de estado */
  badgeOk: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.ok,
    backgroundColor: ED_COLORS.okBg,
    paddingVertical: 1.5,
    paddingHorizontal: 5,
    borderRadius: 2,
    textAlign: 'center',
  },
  badgeAlert: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.alert,
    backgroundColor: ED_COLORS.alertBg,
    paddingVertical: 1.5,
    paddingHorizontal: 5,
    borderRadius: 2,
    textAlign: 'center',
  },
  badgeAccent: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.accent,
    backgroundColor: ED_COLORS.modalBg,
    paddingVertical: 1.5,
    paddingHorizontal: 5,
    borderRadius: 2,
    textAlign: 'center',
  },

  /* Nota metodológica */
  methodBox: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 0.75,
    borderColor: ED_COLORS.border,
    borderLeftWidth: 3,
    borderLeftColor: ED_COLORS.primary,
    borderRadius: 2,
    backgroundColor: ED_COLORS.rowAlt,
  },
  methodItem: {
    fontSize: 7.6,
    lineHeight: 1.45,
    color: ED_COLORS.inkSec,
    marginBottom: 4,
  },
  bold: {
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.ink,
  },

  /* Pie de página fijo */
  footer: {
    position: 'absolute',
    left: 32,
    right: 32,
    bottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 5,
    borderTopWidth: 0.75,
    borderTopColor: ED_COLORS.border,
    fontSize: 7.2,
    color: ED_COLORS.inkMut,
  },
});
