import { G, Path, Rect, StyleSheet, Svg, Text, View } from '@react-pdf/renderer';
import {
  computeSvgPathsBBox,
  type FichaPdfAgeBand,
  type FichaPdfIndicator,
  type FichaPdfSlice,
} from '../ficha/fichaPdfTypes';
import { PDF_COLORS, pdfBaseStyles, pdfFmtPct, pdfSafeDiv } from './pdfTheme';

const cs = StyleSheet.create({
  barItem: { marginBottom: 8 },
  barHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 3,
  },
  barLbl: {
    fontSize: 7.8,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.ink,
    flexShrink: 1,
  },
  barNum: {
    fontSize: 7.8,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.ink,
    flexShrink: 0,
    textAlign: 'right',
  },
  barRefTxt: {
    fontSize: 6.9,
    fontFamily: 'Helvetica',
    color: PDF_COLORS.inkMut,
  },
  barTrackWrap: {
    height: 10,
    justifyContent: 'center',
    position: 'relative',
  },
  barTrack: {
    height: 6,
    backgroundColor: '#E8EDF5',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    backgroundColor: PDF_COLORS.accent,
    borderRadius: 3,
  },
  barRefTick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.8,
    backgroundColor: PDF_COLORS.ink,
    borderRadius: 1,
  },
  mapCard: {
    borderWidth: 0.75,
    borderColor: PDF_COLORS.hairline,
    borderRadius: 5,
    backgroundColor: PDF_COLORS.well,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    height: 128,
    position: 'relative',
  },
  mapLabelOverlay: {
    position: 'absolute',
    left: 10,
    right: 10,
    textAlign: 'center',
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.navy,
  },
  mapCaption: {
    fontSize: 6.5,
    color: PDF_COLORS.inkMut,
    marginTop: 4,
    textAlign: 'center',
  },
  histWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 86,
    paddingTop: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 0.75,
    borderBottomColor: PDF_COLORS.hairline,
    marginBottom: 4,
  },
  histCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  histVal: {
    fontSize: 6.8,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.ink,
    marginBottom: 2,
  },
  histValModal: { color: PDF_COLORS.navy },
  histBar: {
    width: 24,
    backgroundColor: '#7DA2CE',
    borderTopLeftRadius: 2.5,
    borderTopRightRadius: 2.5,
  },
  histBarModal: { backgroundColor: PDF_COLORS.navy },
  histLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  histLbl: {
    flex: 1,
    textAlign: 'center',
    fontSize: 7,
    color: PDF_COLORS.inkSec,
  },
});

export function PdfRefBar({ item, refShort }: { item: FichaPdfIndicator; refShort: string }) {
  const pct = Math.min(100, Math.max(0, item.val * 100));
  const refPct = item.ref !== null ? Math.min(100, Math.max(0, item.ref * 100)) : null;
  return (
    <View style={cs.barItem}>
      <View style={cs.barHead}>
        <Text style={cs.barLbl}>{item.label}</Text>
        <Text style={cs.barNum}>
          {pdfFmtPct(item.val)}
          {item.ref !== null ? <Text style={cs.barRefTxt}> ({refShort}: {pdfFmtPct(item.ref)})</Text> : null}
        </Text>
      </View>
      <View style={cs.barTrackWrap}>
        <View style={cs.barTrack}>
          <View style={[cs.barFill, { width: `${pct}%` }]} />
        </View>
        {refPct !== null && <View style={[cs.barRefTick, { left: `${refPct}%` }]} />}
      </View>
    </View>
  );
}

export function PdfTerritorySilhouette({
  mapPaths,
  mapIsMulti,
  shortMapName,
  badge,
}: {
  mapPaths: string[];
  mapIsMulti: boolean;
  shortMapName: string;
  badge: string;
}) {
  const bbox = computeSvgPathsBBox(mapPaths);
  const strokeW = bbox ? Math.max(bbox.width, bbox.height) * 0.008 : 1;

  return (
    <View>
      <View style={cs.mapCard}>
        {bbox && mapPaths.length > 0 ? (
          <Svg width="100%" height="108" viewBox={`${bbox.minX} ${bbox.minY} ${bbox.width} ${bbox.height}`}>
            {mapIsMulti ? (
              <>
                {mapPaths.map((d, idx) => (
                  <Path
                    key={`out-${idx}`}
                    d={d}
                    fill={PDF_COLORS.white}
                    stroke="#94A3B8"
                    strokeWidth={strokeW * 2.2}
                    strokeLinejoin="round"
                  />
                ))}
                {mapPaths.map((d, idx) => (
                  <Path
                    key={`in-${idx}`}
                    d={d}
                    fill={PDF_COLORS.white}
                    stroke={PDF_COLORS.white}
                    strokeWidth={strokeW * 1.1}
                    strokeLinejoin="round"
                  />
                ))}
              </>
            ) : (
              mapPaths.map((d, idx) => (
                <Path
                  key={`s-${idx}`}
                  d={d}
                  fill={PDF_COLORS.white}
                  stroke="#94A3B8"
                  strokeWidth={strokeW * 1.4}
                  strokeLinejoin="round"
                />
              ))
            )}
          </Svg>
        ) : null}
        <Text style={cs.mapLabelOverlay}>{shortMapName}</Text>
      </View>
      <Text style={cs.mapCaption}>Silueta territorial · {badge}</Text>
    </View>
  );
}

export function PdfVectorPyramid({
  hombres,
  mujeres,
  ageBands,
}: {
  hombres: number;
  mujeres: number;
  ageBands: FichaPdfAgeBand[];
}) {
  const totPop = hombres + mujeres || 1;
  const maxVal = Math.max(...ageBands.map((b) => Math.max(b.h, b.m)), 1);
  const axisMaxPct = Math.max(2, Math.ceil((maxVal / totPop) * 100));
  const axisMidPct = axisMaxPct / 2;

  const svgW = 264;
  const rowH = 12;
  const barH = 8.2;
  const centerW = 36;
  const halfW = (svgW - centerW) / 2;
  const svgH = ageBands.length * rowH + 4;

  return (
    <View style={{ width: svgW }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, width: svgW }}>
        <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.male }}>
          Hombres ({pdfFmtPct(pdfSafeDiv(hombres, totPop))})
        </Text>
        <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.female }}>
          Mujeres ({pdfFmtPct(pdfSafeDiv(mujeres, totPop))})
        </Text>
      </View>

      <View style={{ position: 'relative', width: svgW, height: svgH }}>
        <Svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
          {ageBands.map((b, i) => {
            const y = i * rowH + 2;
            const wH = Math.min(1, ((b.h / totPop) * 100) / axisMaxPct) * (halfW - 3);
            const wM = Math.min(1, ((b.m / totPop) * 100) / axisMaxPct) * (halfW - 3);
            const xCenterLeft = halfW;
            const xCenterRight = halfW + centerW;
            return (
              <G key={b.label}>
                <Rect x={1} y={y} width={halfW - 3} height={barH} fill="#EEF2F8" rx={1.5} />
                <Rect x={xCenterLeft - 2 - wH} y={y} width={Math.max(wH, 0.5)} height={barH} fill={PDF_COLORS.male} rx={1.5} />
                <Rect x={xCenterRight + 2} y={y} width={halfW - 3} height={barH} fill="#EEF2F8" rx={1.5} />
                <Rect x={xCenterRight + 2} y={y} width={Math.max(wM, 0.5)} height={barH} fill={PDF_COLORS.female} rx={1.5} />
              </G>
            );
          })}
        </Svg>
        <View style={{ position: 'absolute', top: 2, left: halfW, width: centerW }}>
          {ageBands.map((b) => (
            <Text
              key={b.label}
              style={{
                height: rowH,
                fontSize: 6.7,
                fontFamily: 'Helvetica-Bold',
                color: PDF_COLORS.inkSec,
                textAlign: 'center',
                paddingTop: 1.2,
              }}
            >
              {b.label}
            </Text>
          ))}
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          borderTopWidth: 0.75,
          borderTopColor: PDF_COLORS.hairline,
          paddingTop: 3,
          marginTop: 2,
          width: svgW,
        }}
      >
        <Text style={{ fontSize: 6.5, color: PDF_COLORS.inkMut }}>{axisMaxPct}%</Text>
        <Text style={{ fontSize: 6.5, color: PDF_COLORS.inkMut }}>{axisMidPct.toFixed(0)}%</Text>
        <Text style={{ fontSize: 6.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.inkSec }}>0%</Text>
        <Text style={{ fontSize: 6.5, color: PDF_COLORS.inkMut }}>{axisMidPct.toFixed(0)}%</Text>
        <Text style={{ fontSize: 6.5, color: PDF_COLORS.inkMut }}>{axisMaxPct}%</Text>
      </View>
      <Text style={pdfBaseStyles.microNote}>Escala en % de la población total por grupo quinquenal y sexo.</Text>
    </View>
  );
}

export function PdfHouseholdHistogram({ slices }: { slices: FichaPdfSlice[] }) {
  const maxPct = Math.max(...slices.map((x) => x.pct), 0.01);
  const modalSlice = slices.reduce((best, cur) => (cur.pct > best.pct ? cur : best), slices[0]);
  return (
    <View>
      <View style={cs.histWrap}>
        {slices.map((sl) => {
          const isModal = sl.label === modalSlice?.label;
          return (
            <View key={sl.label} style={cs.histCol}>
              <Text style={isModal ? [cs.histVal, cs.histValModal] : cs.histVal}>{pdfFmtPct(sl.pct, 1)}</Text>
              <View
                style={[
                  cs.histBar,
                  isModal ? cs.histBarModal : {},
                  { height: Math.max(4, (sl.pct / maxPct) * 58) },
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={cs.histLabelsRow}>
        {slices.map((sl) => {
          const isModal = sl.label === modalSlice?.label;
          return (
            <Text key={sl.label} style={isModal ? [cs.histLbl, pdfBaseStyles.bold] : cs.histLbl}>
              {sl.label}
            </Text>
          );
        })}
      </View>
      {modalSlice ? (
        <Text style={pdfBaseStyles.microNote}>
          Tamaño modal resaltado: <Text style={pdfBaseStyles.bold}>{modalSlice.label}</Text> ({pdfFmtPct(modalSlice.pct, 1)} de los hogares).
        </Text>
      ) : null}
    </View>
  );
}
