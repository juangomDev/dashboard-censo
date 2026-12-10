import { G, Line, Path, Rect, StyleSheet, Svg, Text, View } from '@react-pdf/renderer';
import { pdfFmtInt, pdfFmtPct, pdfSafeDiv } from '../shared/pdfTheme';
import { computeSvgPathsBBox, type FichaPdfAgeBand, type FichaPdfSlice } from './fichaPdfTypes';
import { ED_COLORS, ED_DORM_COLORS } from './fichaEditorialTheme';

const cs = StyleSheet.create({
  inlineBarWrap: {
    height: 9,
    justifyContent: 'center',
    position: 'relative',
  },
  inlineBarTrack: {
    height: 5.5,
    backgroundColor: ED_COLORS.track,
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  inlineBarFill: {
    height: 5.5,
    borderRadius: 2.5,
  },
  inlineRefTick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.6,
    backgroundColor: ED_COLORS.ink,
  },

  /* Gráfico 1: Mapa esquemático + Balance */
  g1Wrap: {
    flexDirection: 'row',
    gap: 12,
    borderWidth: 0.75,
    borderColor: ED_COLORS.border,
    borderRadius: 3,
    padding: 8,
    backgroundColor: ED_COLORS.white,
    alignItems: 'center',
  },
  g1MapCol: {
    width: '44%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ED_COLORS.rowAlt,
    borderRadius: 3,
    padding: 6,
    borderWidth: 0.5,
    borderColor: ED_COLORS.border,
  },
  g1MapTitle: {
    fontSize: 7.4,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.primary,
    marginTop: 3,
    textAlign: 'center',
  },
  g1MapBadge: {
    fontSize: 6.4,
    color: ED_COLORS.inkMut,
    textAlign: 'center',
  },
  g1BarsCol: {
    width: '56%',
    gap: 8,
  },
  g1BlockTitle: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 4,
  },
  g1RowHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  g1Lbl: { fontSize: 7.4, color: ED_COLORS.ink },
  g1Val: { fontSize: 7.4, fontFamily: 'Helvetica-Bold', color: ED_COLORS.ink },
  g1SplitTrack: {
    flexDirection: 'row',
    height: 9,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: ED_COLORS.track,
  },

  /* Gráfico 3: Columnas verticales Tamaño del Hogar */
  histWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 82,
    paddingTop: 14,
    paddingHorizontal: 8,
    borderBottomWidth: 0.75,
    borderBottomColor: ED_COLORS.border,
    backgroundColor: ED_COLORS.rowAlt,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  histCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  histVal: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.inkSec,
    marginBottom: 2,
  },
  histValModal: {
    color: ED_COLORS.primary,
    fontSize: 7.6,
  },
  histBar: {
    width: 28,
    backgroundColor: '#60a5fa',
    borderTopLeftRadius: 2.5,
    borderTopRightRadius: 2.5,
  },
  histBarModal: {
    backgroundColor: ED_COLORS.primary,
  },
  histLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  histLbl: {
    flex: 1,
    textAlign: 'center',
    fontSize: 7.2,
    color: ED_COLORS.inkSec,
  },
  histLblModal: {
    fontFamily: 'Helvetica-Bold',
    color: ED_COLORS.primary,
  },

  /* Gráfico 4: Barra segmentada 100% */
  segTrack: {
    flexDirection: 'row',
    height: 11,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 6,
    borderWidth: 0.5,
    borderColor: ED_COLORS.border,
  },
  swatch: {
    width: 7,
    height: 7,
    borderRadius: 1.5,
    marginRight: 4,
  },
});

export function EditorialBar({
  pct,
  refPct = null,
  color = ED_COLORS.primary,
}: {
  pct: number;
  refPct?: number | null;
  color?: string;
}) {
  const clamped = Math.min(100, Math.max(0, pct * 100));
  const clampedRef = refPct !== null ? Math.min(100, Math.max(0, refPct * 100)) : null;
  return (
    <View style={cs.inlineBarWrap}>
      <View style={cs.inlineBarTrack}>
        <View style={[cs.inlineBarFill, { width: `${clamped}%`, backgroundColor: color }]} />
      </View>
      {clampedRef !== null ? <View style={[cs.inlineRefTick, { left: `${clampedRef}%` }]} /> : null}
    </View>
  );
}

/* Gráfico 1: Mapa esquemático + Balance por sexo y viviendas ocupadas */
export function EditorialMapBalance({
  mapPaths,
  mapIsMulti,
  shortMapName,
  badge,
  hombres,
  mujeres,
  occPct,
}: {
  mapPaths: string[];
  mapIsMulti: boolean;
  shortMapName: string;
  badge: string;
  hombres: number;
  mujeres: number;
  occPct: number;
}) {
  const bbox = computeSvgPathsBBox(mapPaths);
  const strokeW = bbox ? Math.max(bbox.width, bbox.height) * 0.008 : 1;
  const tot = hombres + mujeres || 1;
  const pctH = pdfSafeDiv(hombres, tot);
  const pctM = pdfSafeDiv(mujeres, tot);

  return (
    <View style={cs.g1Wrap} wrap={false}>
      <View style={cs.g1MapCol}>
        {bbox && mapPaths.length > 0 ? (
          <Svg width="100%" height="92" viewBox={`${bbox.minX} ${bbox.minY} ${bbox.width} ${bbox.height}`}>
            {mapPaths.map((d, idx) => (
              <Path
                key={`m-${idx}`}
                d={d}
                fill={ED_COLORS.modalBg}
                stroke={ED_COLORS.primary}
                strokeWidth={mapIsMulti ? strokeW * 1.4 : strokeW * 1.6}
                strokeLinejoin="round"
              />
            ))}
          </Svg>
        ) : null}
        <Text style={cs.g1MapTitle}>{shortMapName}</Text>
        <Text style={cs.g1MapBadge}>{badge}</Text>
      </View>

      <View style={cs.g1BarsCol}>
        <View>
          <Text style={cs.g1BlockTitle}>Distribución por Sexo</Text>
          <View style={cs.g1RowHead}>
            <Text style={[cs.g1Lbl, { color: ED_COLORS.primary, fontFamily: 'Helvetica-Bold' }]}>
              Hombres: {pdfFmtPct(pctH)} ({pdfFmtInt(hombres)})
            </Text>
            <Text style={[cs.g1Lbl, { color: ED_COLORS.female, fontFamily: 'Helvetica-Bold' }]}>
              Mujeres: {pdfFmtPct(pctM)} ({pdfFmtInt(mujeres)})
            </Text>
          </View>
          <View style={cs.g1SplitTrack}>
            <View style={{ width: `${pctH * 100}%`, backgroundColor: ED_COLORS.primary }} />
            <View style={{ width: `${pctM * 100}%`, backgroundColor: ED_COLORS.female }} />
          </View>
        </View>

        <View>
          <Text style={cs.g1BlockTitle}>Ocupación Habitacional</Text>
          <View style={cs.g1RowHead}>
            <Text style={cs.g1Lbl}>Viviendas ocupadas</Text>
            <Text style={[cs.g1Val, { color: ED_COLORS.accent }]}>{pdfFmtPct(occPct)}</Text>
          </View>
          <View style={cs.g1SplitTrack}>
            <View style={{ width: `${Math.min(100, occPct * 100)}%`, backgroundColor: ED_COLORS.accent }} />
          </View>
          <View style={[cs.g1RowHead, { marginTop: 2 }]}>
            <Text style={{ fontSize: 6.6, color: ED_COLORS.inkMut }}>
              Resto (desocupadas, construcción, ocasional): {pdfFmtPct(Math.max(0, 1 - occPct))}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

/* Gráfico 2: Pirámide Poblacional Bilateral (18 grupos, guías 1%/3%/5%, etiquetas % y destaque modal) */
export function EditorialVectorPyramid({
  hombres,
  mujeres,
  ageBands,
  modalGroup,
}: {
  hombres: number;
  mujeres: number;
  ageBands: FichaPdfAgeBand[];
  modalGroup: string;
}) {
  const totPop = hombres + mujeres || 1;
  const maxPctRaw = Math.max(
    ...ageBands.map((b) => Math.max((b.h / totPop) * 100, (b.m / totPop) * 100)),
    1
  );
  const axisMaxPct = Math.max(6, Math.ceil(maxPctRaw + 0.8));

  const svgW = 530;
  const rowH = 12.2;
  const barH = 8.4;
  const centerW = 42;
  const labelGutter = 28;
  const halfPlotW = (svgW - centerW) / 2 - labelGutter;
  const xCenterLeft = svgW / 2 - centerW / 2;
  const xCenterRight = svgW / 2 + centerW / 2;
  const svgH = ageBands.length * rowH + 6;
  const guideTicks = [1, 3, 5].filter((t) => t < axisMaxPct);

  return (
    <View wrap={false} style={{ borderWidth: 0.75, borderColor: ED_COLORS.border, borderRadius: 3, padding: 8, backgroundColor: ED_COLORS.white }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ fontSize: 7.8, fontFamily: 'Helvetica-Bold', color: ED_COLORS.primary }}>
          ← HOMBRES ({pdfFmtPct(pdfSafeDiv(hombres, totPop))})
        </Text>
        <Text style={{ fontSize: 7.2, fontFamily: 'Helvetica-Bold', color: ED_COLORS.accent }}>
          Grupo modal: {modalGroup} años
        </Text>
        <Text style={{ fontSize: 7.8, fontFamily: 'Helvetica-Bold', color: ED_COLORS.female }}>
          MUJERES ({pdfFmtPct(pdfSafeDiv(mujeres, totPop))}) →
        </Text>
      </View>

      <View style={{ position: 'relative', width: svgW, height: svgH }}>
        <Svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
          {/* Guías verticales en 1%, 3%, 5% */}
          {guideTicks.map((t) => {
            const dx = (t / axisMaxPct) * halfPlotW;
            return (
              <G key={`g-${t}`}>
                <Line x1={xCenterLeft - dx} y1={0} x2={xCenterLeft - dx} y2={svgH} stroke={ED_COLORS.border} strokeWidth={0.6} strokeDasharray="2 2" />
                <Line x1={xCenterRight + dx} y1={0} x2={xCenterRight + dx} y2={svgH} stroke={ED_COLORS.border} strokeWidth={0.6} strokeDasharray="2 2" />
              </G>
            );
          })}

          {ageBands.map((b, i) => {
            const y = i * rowH + 2;
            const pH = (b.h / totPop) * 100;
            const pM = (b.m / totPop) * 100;
            const wH = Math.min(1, pH / axisMaxPct) * halfPlotW;
            const wM = Math.min(1, pM / axisMaxPct) * halfPlotW;
            const isModal = b.label === modalGroup;

            return (
              <G key={b.label}>
                {isModal ? (
                  <Rect x={0} y={y - 1.5} width={svgW} height={rowH - 0.5} fill={ED_COLORS.modalBg} rx={2} />
                ) : null}
                <Rect
                  x={xCenterLeft - Math.max(wH, 0.8)}
                  y={y}
                  width={Math.max(wH, 0.8)}
                  height={barH}
                  fill={isModal ? ED_COLORS.accent : ED_COLORS.primary}
                  rx={1.5}
                />
                <Rect
                  x={xCenterRight}
                  y={y}
                  width={Math.max(wM, 0.8)}
                  height={barH}
                  fill={isModal ? ED_COLORS.alert : ED_COLORS.female}
                  rx={1.5}
                />
              </G>
            );
          })}
        </Svg>

        {/* Etiquetas centrales de edad + etiquetas % en cada barra */}
        {ageBands.map((b, i) => {
          const y = i * rowH + 2.5;
          const pH = (b.h / totPop) * 100;
          const pM = (b.m / totPop) * 100;
          const wH = Math.min(1, pH / axisMaxPct) * halfPlotW;
          const wM = Math.min(1, pM / axisMaxPct) * halfPlotW;
          const isModal = b.label === modalGroup;

          return (
            <View key={`lbl-${b.label}`} style={{ position: 'absolute', top: y, left: 0, width: svgW, height: rowH }}>
              <Text
                style={{
                  position: 'absolute',
                  left: Math.max(0, xCenterLeft - wH - 26),
                  width: 24,
                  textAlign: 'right',
                  fontSize: 6.1,
                  fontFamily: isModal ? 'Helvetica-Bold' : 'Helvetica',
                  color: isModal ? ED_COLORS.accent : ED_COLORS.inkSec,
                }}
              >
                {pH.toFixed(1)}%
              </Text>
              <Text
                style={{
                  position: 'absolute',
                  left: xCenterLeft,
                  width: centerW,
                  textAlign: 'center',
                  fontSize: 6.6,
                  fontFamily: 'Helvetica-Bold',
                  color: isModal ? ED_COLORS.accent : ED_COLORS.ink,
                }}
              >
                {b.label}
              </Text>
              <Text
                style={{
                  position: 'absolute',
                  left: xCenterRight + wM + 3,
                  width: 24,
                  textAlign: 'left',
                  fontSize: 6.1,
                  fontFamily: isModal ? 'Helvetica-Bold' : 'Helvetica',
                  color: isModal ? ED_COLORS.alert : ED_COLORS.inkSec,
                }}
              >
                {pM.toFixed(1)}%
              </Text>
            </View>
          );
        })}
      </View>

      {/* Escala inferior con marcas 5% 3% 1% 0% 1% 3% 5% */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          borderTopWidth: 0.75,
          borderTopColor: ED_COLORS.border,
          paddingTop: 3,
          marginTop: 2,
          paddingHorizontal: labelGutter,
        }}
      >
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>{axisMaxPct}%</Text>
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>5%</Text>
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>3%</Text>
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>1%</Text>
        <Text style={{ fontSize: 6.6, fontFamily: 'Helvetica-Bold', color: ED_COLORS.primary }}>0%</Text>
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>1%</Text>
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>3%</Text>
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>5%</Text>
        <Text style={{ fontSize: 6.4, color: ED_COLORS.inkMut }}>{axisMaxPct}%</Text>
      </View>
    </View>
  );
}

/* Gráfico 3: Tamaño del Hogar (6 columnas verticales) */
export function EditorialHouseholdHistogram({ slices }: { slices: FichaPdfSlice[] }) {
  const maxPct = Math.max(...slices.map((x) => x.pct), 0.01);
  const modalSlice = slices.reduce((best, cur) => (cur.pct > best.pct ? cur : best), slices[0]);

  return (
    <View wrap={false}>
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
                  { height: Math.max(4, (sl.pct / maxPct) * 54) },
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
            <Text key={sl.label} style={isModal ? [cs.histLbl, cs.histLblModal] : cs.histLbl}>
              {sl.label}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

/* Gráfico 4: Barra segmentada 100% de Cuartos para Dormir */
export function EditorialDormSegmentedBar({ slices }: { slices: FichaPdfSlice[] }) {
  return (
    <View style={cs.segTrack}>
      {slices.map((c, idx) => (
        <View
          key={c.label}
          style={{
            width: `${Math.max(0, c.pct * 100)}%`,
            backgroundColor: ED_DORM_COLORS[idx % ED_DORM_COLORS.length],
          }}
        />
      ))}
    </View>
  );
}
