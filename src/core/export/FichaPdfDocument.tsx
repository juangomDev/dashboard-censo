import { Document, G, Image, Page, Path, Rect, StyleSheet, Svg, Text, View } from '@react-pdf/renderer';
import { computeSvgPathsBBox, type FichaPdfData, type FichaPdfIndicator, type FichaPdfSlice } from './fichaPdfTypes';

const fmtInt = (n: number) => Math.round(n || 0).toLocaleString('es-VE');
const fmtPct = (n: number, dec = 1) => `${((n || 0) * 100).toFixed(dec)}%`;
const fmtDec = (n: number, dec = 1) => Number(n || 0).toFixed(dec);
const safeDiv = (a: number, b: number) => (b > 0 ? a / b : 0);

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

const DORM_COLORS = ['#7C8494', '#C25943', '#397DC2', '#1B4F8A', '#0A83B8', '#1E7A4C'];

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
  /* Fixed Watermark behind content (every page) */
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

  /* Methodological closing box (Page 4) */
  methodBox: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 0.75,
    borderColor: COLORS.hairline,
    borderRadius: 4,
    backgroundColor: COLORS.well,
  },
  methodTitle: {
    fontSize: 7.8,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.navy,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  methodItem: {
    fontSize: 7.4,
    lineHeight: 1.42,
    color: COLORS.inkSec,
    marginBottom: 4,
  },

  /* Fixed Header (every page) */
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
  terStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 8,
    paddingBottom: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.hairline,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  terLeft: {
    flex: 1,
    paddingRight: 10,
  },
  breadcrumb: {
    fontSize: 7.5,
    color: COLORS.accent,
    marginBottom: 2,
  },
  terTitle: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
  },
  kpiStrip: {
    flexDirection: 'row',
    gap: 14,
  },
  kpiItem: {
    alignItems: 'flex-end',
  },
  kpiLbl: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.inkMut,
    letterSpacing: 0.4,
    marginBottom: 1,
  },
  kpiVal: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
  },

  /* Fixed Editorial Footer (every page) */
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

  /* Sections & Grids */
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
    borderBottomColor: COLORS.hairline,
  },
  secTitle: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.navy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  secRefLegend: {
    fontSize: 7,
    color: COLORS.inkMut,
  },
  row2: {
    flexDirection: 'row',
    gap: 16,
  },
  col60: { width: '60%' },
  col40: { width: '40%' },
  col54: { width: '54%' },
  col46: { width: '46%' },
  col50: { width: '48.5%' },

  /* Narrative / Explanation callout */
  narrativeBox: {
    backgroundColor: COLORS.well,
    borderLeftWidth: 2.5,
    borderLeftColor: COLORS.accent,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 3,
    marginBottom: 9,
  },
  narrativeText: {
    fontSize: 8.4,
    lineHeight: 1.45,
    color: COLORS.inkSec,
  },
  noteText: {
    fontSize: 7.9,
    lineHeight: 1.42,
    color: COLORS.inkSec,
    marginTop: 7,
  },
  microNote: {
    fontSize: 6.8,
    color: COLORS.inkMut,
    marginTop: 4,
  },

  /* Flat stat strip */
  flatRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: 0.75,
    borderTopColor: COLORS.hairline,
    borderBottomWidth: 0.75,
    borderBottomColor: COLORS.hairline,
    marginBottom: 8,
  },
  flatCell: { flex: 1 },
  flatLbl: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.inkMut,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  flatVal: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
  },
  flatSub: {
    fontSize: 7.5,
    fontFamily: 'Helvetica',
    color: COLORS.inkMut,
  },

  /* Silhouette Card */
  mapCard: {
    borderWidth: 0.75,
    borderColor: COLORS.hairline,
    borderRadius: 5,
    backgroundColor: COLORS.well,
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
    color: COLORS.navy,
  },
  mapCaption: {
    fontSize: 6.5,
    color: COLORS.inkMut,
    marginTop: 4,
    textAlign: 'center',
  },

  /* Bars (no awkward line wrapping + protruding reference tick) */
  barItem: {
    marginBottom: 8,
  },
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
    color: COLORS.ink,
    flexShrink: 1,
  },
  barNum: {
    fontSize: 7.8,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
    flexShrink: 0,
    textAlign: 'right',
  },
  barRefTxt: {
    fontSize: 6.9,
    fontFamily: 'Helvetica',
    color: COLORS.inkMut,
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
    backgroundColor: COLORS.accent,
    borderRadius: 3,
  },
  barRefTick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.8,
    backgroundColor: COLORS.ink,
    borderRadius: 1,
  },

  /* Split / Stacked bar */
  splitTrack: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
    marginBottom: 6,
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
  ageSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderTopWidth: 0.75,
    borderTopColor: COLORS.hairline,
    borderBottomWidth: 0.75,
    borderBottomColor: COLORS.hairline,
    marginBottom: 6,
  },
  ageSummaryTxt: {
    fontSize: 7.5,
    color: COLORS.inkSec,
  },
  bold: {
    fontFamily: 'Helvetica-Bold',
    color: COLORS.ink,
  },
  grid2Cols: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  grid2Item: {
    width: '47.5%',
  },
  grid3Cols: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  grid3Item: {
    flex: 1,
  },

  /* Histogram (Tamaño del hogar) */
  histWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 86,
    paddingTop: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 0.75,
    borderBottomColor: COLORS.hairline,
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
    color: COLORS.ink,
    marginBottom: 2,
  },
  histBar: {
    width: 24,
    backgroundColor: '#7DA2CE',
    borderTopLeftRadius: 2.5,
    borderTopRightRadius: 2.5,
  },
  histBarModal: {
    backgroundColor: COLORS.navy,
  },
  histValModal: {
    color: COLORS.navy,
  },
  histLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  histLbl: {
    flex: 1,
    textAlign: 'center',
    fontSize: 7,
    color: COLORS.inkSec,
  },
});

function buildNarratives(d: FichaPdfData) {
  const pctH = safeDiv(d.hombres, d.hombres + d.mujeres);
  const pctM = safeDiv(d.mujeres, d.hombres + d.mujeres);
  const sexPhrase =
    pctM > pctH + 0.005
      ? `predominio femenino (${fmtPct(pctM)} mujeres frente a ${fmtPct(pctH)} hombres)`
      : pctH > pctM + 0.005
        ? `predominio masculino (${fmtPct(pctH)} hombres frente a ${fmtPct(pctM)} mujeres)`
        : `equilibrio por sexo (${fmtPct(pctH)} hombres y ${fmtPct(pctM)} mujeres)`;

  const topViv = d.tiposViv[0];
  const occPct = d.occ[0]?.pct || 0;

  let execSummary = '';
  if (d.level === 'nacional') {
    execSummary = `La República Bolivariana de Venezuela registra ${fmtInt(d.pob)} habitantes distribuidos en ${d.stat1Val} entidades federales y ${d.stat2Val} municipios, con ${fmtInt(d.viv)} viviendas y un promedio de ${fmtDec(d.persHogar, 2)} personas por hogar. Presenta una edad mediana de ${fmtDec(d.edadMediana, 1)} años, ${sexPhrase}, ${fmtPct(occPct)} de viviendas ocupadas (predominando ${topViv?.label || 'Casa'} con ${fmtPct(topViv?.pct || 0, 1)}) y una cobertura promedio de servicios básicos de ${fmtPct(d.srvPromedio)}.`;
  } else {
    const ageDiff = d.refEdadMediana !== null ? d.edadMediana - d.refEdadMediana : null;
    const ageComp =
      ageDiff !== null
        ? Math.abs(ageDiff) < 0.4
          ? `similar al promedio de ${d.refName}`
          : ageDiff < 0
            ? `${fmtDec(Math.abs(ageDiff), 1)} años más joven que ${d.refName}`
            : `${fmtDec(ageDiff, 1)} años mayor que ${d.refName}`
        : '';
    execSummary = `${d.territoryName} concentra el ${d.stat2Val} de la población de ${d.refName} (puesto ${d.stat1Val} ${d.stat1Sub}), con ${fmtInt(d.pob)} habitantes y ${fmtDec(d.persHogar, 2)} personas por hogar. Su edad mediana es de ${fmtDec(d.edadMediana, 1)} años${ageComp ? ` (${ageComp})` : ''}, con ${sexPhrase}, ${fmtPct(occPct)} de viviendas ocupadas y una cobertura media de servicios básicos de ${fmtPct(d.srvPromedio)}.`;
  }

  const demStage =
    d.indiceEnvejecimiento >= 60
      ? 'en fase avanzada de envejecimiento'
      : d.indiceEnvejecimiento >= 35
        ? 'en transición demográfica intermedia'
        : 'con una base demográfica predominantemente joven';

  const demNote = `Estructura ${demStage}: por cada 100 menores de 15 años hay ${fmtDec(d.indiceEnvejecimiento, 1)} adultos mayores (65+). La razón de dependencia es de ${fmtDec(d.razonDependencia, 1)}% (${fmtDec(d.depJuvenil, 1)}% juvenil y ${fmtDec(d.depVejez, 1)}% por vejez) y el grupo quinquenal más numeroso es ${d.modalGroup} años.`;

  const sortedSrv = [...d.servicios].sort((a, b) => b.val - a.val);
  const bestSrv = sortedSrv[0];
  const worstSrv = sortedSrv[sortedSrv.length - 1];
  const srvNote = `La cobertura promedio de los 5 servicios básicos alcanza ${fmtPct(d.srvPromedio)}. El servicio con mayor alcance es ${bestSrv.label} (${fmtPct(bestSrv.val)}), mientras que la principal brecha se observa en ${worstSrv.label} (${fmtPct(worstSrv.val)}).`;

  const desoc = d.occ[1]?.pct || 0;
  const vivNote = `El parque habitacional suma ${fmtInt(d.viv)} viviendas, con ${fmtPct(occPct)} ocupadas y ${fmtPct(desoc)} desocupadas. La tipología predominante es ${topViv?.label || 'Casa'} (${fmtPct(topViv?.pct || 0)}).`;

  const alfa10 = d.educacion[0];
  const alfa15 = d.educacion[1];
  const univ = d.educacion[2];
  const eduNote = `El alfabetismo alcanza ${fmtPct(alfa10?.val || 0)} en población de 10+ años y ${fmtPct(alfa15?.val || 0)} en 15+ años (estándar UNESCO), mientras que ${fmtPct(univ?.val || 0)} cuenta con título universitario${d.hasRef && univ?.ref !== null ? ` (referencia ${d.refName}: ${fmtPct(univ.ref)})` : ''}.`;

  const movil = d.tic.find((e) => e.label === 'Teléfono móvil');
  const internet = d.tic.find((e) => e.label === 'Internet');
  const nevera = d.electrodomesticos.find((e) => e.label === 'Nevera');
  const carro = d.movilidad.find((e) => e.label === 'Carro');
  const moto = d.movilidad.find((e) => e.label === 'Moto');
  const eqNote = `En conectividad, ${fmtPct(movil?.val || 0)} de los hogares dispone de telefonía móvil frente a ${fmtPct(internet?.val || 0)} con internet residencial. En equipamiento destaca la nevera (${fmtPct(nevera?.val || 0)}) y en movilidad particular se registra ${fmtPct(carro?.val || 0)} con carro y ${fmtPct(moto?.val || 0)} con moto.`;

  const unip = d.tamanoHogar[0]?.pct || 0;
  const seisMas = d.tamanoHogar[5]?.pct || 0;
  const hogNote = `El tamaño medio es de ${fmtDec(d.persHogar, 2)} personas por hogar: ${fmtPct(unip)} son hogares unipersonales y ${fmtPct(seisMas)} reúnen 6 o más integrantes. El ${fmtPct(d.banoExcl)} dispone de baño exclusivo y el ${fmtPct(d.cocExcl)} de cocina exclusiva.`;

  return { execSummary, demNote, srvNote, vivNote, eduNote, eqNote, hogNote };
}

function FixedWatermark({ url }: { url?: string }) {
  if (!url) return null;
  return (
    <View style={s.watermarkWrap} fixed>
      <Image src={url} style={s.watermarkImg} />
    </View>
  );
}

function FixedHeader({ data, showTerritoryStrip = false }: { data: FichaPdfData; showTerritoryStrip?: boolean }) {
  return (
    <View style={s.headerWrap} fixed>
      <View style={s.metaTopRow}>
        <Text style={s.metaDate}>{data.generatedAt}</Text>
        <Text style={s.metaCenter}>Censo Básico 2024 — INE Venezuela</Text>
        <View style={s.metaSpacer} />
      </View>
      {data.bannerUrl ? <Image src={data.bannerUrl} style={s.bannerImg} /> : null}
      {showTerritoryStrip ? (
        <View style={s.terStrip}>
          <View style={s.terLeft}>
            <Text style={s.breadcrumb}>{data.breadcrumb}</Text>
            <Text style={s.terTitle}>{data.territoryName}</Text>
          </View>
          <View style={s.kpiStrip}>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>POBLACIÓN</Text>
              <Text style={s.kpiVal}>{fmtInt(data.pob)}</Text>
            </View>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>VIVIENDAS</Text>
              <Text style={s.kpiVal}>{fmtInt(data.viv)}</Text>
            </View>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>HOGARES</Text>
              <Text style={s.kpiVal}>{fmtInt(data.hog)}</Text>
            </View>
            <View style={s.kpiItem}>
              <Text style={s.kpiLbl}>PERS./HOGAR</Text>
              <Text style={s.kpiVal}>{fmtDec(data.persHogar, 2)}</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={s.bannerDivider} />
      )}
    </View>
  );
}

function FixedFooter() {
  return (
    <View style={s.footer} fixed>
      <Text>Fuente: INE · Censo Básico 2024 · divulgacion.ine.gob.ve/dashboard</Text>
      <Text render={({ pageNumber, totalPages }) => `Pág. ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

function SectionHeading({ title, refLegend }: { title: string; refLegend?: string }) {
  return (
    <View style={s.secHeadRow}>
      <Text style={s.secTitle}>{title}</Text>
      {refLegend ? <Text style={s.secRefLegend}>{refLegend}</Text> : null}
    </View>
  );
}

function RefBar({ item, refShort }: { item: FichaPdfIndicator; refShort: string }) {
  const pct = Math.min(100, Math.max(0, item.val * 100));
  const refPct = item.ref !== null ? Math.min(100, Math.max(0, item.ref * 100)) : null;
  return (
    <View style={s.barItem}>
      <View style={s.barHead}>
        <Text style={s.barLbl}>{item.label}</Text>
        <Text style={s.barNum}>
          {fmtPct(item.val)}
          {item.ref !== null ? <Text style={s.barRefTxt}> ({refShort}: {fmtPct(item.ref)})</Text> : null}
        </Text>
      </View>
      <View style={s.barTrackWrap}>
        <View style={s.barTrack}>
          <View style={[s.barFill, { width: `${pct}%` }]} />
        </View>
        {refPct !== null && <View style={[s.barRefTick, { left: `${refPct}%` }]} />}
      </View>
    </View>
  );
}

function TerritorySilhouette({ data }: { data: FichaPdfData }) {
  const bbox = computeSvgPathsBBox(data.mapPaths);
  const strokeW = bbox ? Math.max(bbox.width, bbox.height) * 0.008 : 1;

  return (
    <View>
      <View style={s.mapCard}>
        {bbox && data.mapPaths.length > 0 ? (
          <Svg
            width="100%"
            height="108"
            viewBox={`${bbox.minX} ${bbox.minY} ${bbox.width} ${bbox.height}`}
          >
            {data.mapIsMulti ? (
              <>
                {data.mapPaths.map((d, idx) => (
                  <Path
                    key={`out-${idx}`}
                    d={d}
                    fill={COLORS.white}
                    stroke="#94A3B8"
                    strokeWidth={strokeW * 2.2}
                    strokeLinejoin="round"
                  />
                ))}
                {data.mapPaths.map((d, idx) => (
                  <Path
                    key={`in-${idx}`}
                    d={d}
                    fill={COLORS.white}
                    stroke={COLORS.white}
                    strokeWidth={strokeW * 1.1}
                    strokeLinejoin="round"
                  />
                ))}
              </>
            ) : (
              data.mapPaths.map((d, idx) => (
                <Path
                  key={`s-${idx}`}
                  d={d}
                  fill={COLORS.white}
                  stroke="#94A3B8"
                  strokeWidth={strokeW * 1.4}
                  strokeLinejoin="round"
                />
              ))
            )}
          </Svg>
        ) : null}
        <Text style={s.mapLabelOverlay}>{data.shortMapName}</Text>
      </View>
      <Text style={s.mapCaption}>Silueta territorial · {data.badge}</Text>
    </View>
  );
}

function VectorPyramid({ data }: { data: FichaPdfData }) {
  const totPop = data.hombres + data.mujeres || 1;
  const maxVal = Math.max(...data.ageBands.map((b) => Math.max(b.h, b.m)), 1);
  const maxPctRaw = (maxVal / totPop) * 100;
  const axisMaxPct = Math.max(2, Math.ceil(maxPctRaw));
  const axisMidPct = axisMaxPct / 2;

  const svgW = 264;
  const rowH = 12;
  const barH = 8.2;
  const centerW = 36;
  const halfW = (svgW - centerW) / 2;
  const svgH = data.ageBands.length * rowH + 4;

  return (
    <View style={{ width: svgW }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, width: svgW }}>
        <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.male }}>
          Hombres ({fmtPct(safeDiv(data.hombres, totPop))})
        </Text>
        <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.female }}>
          Mujeres ({fmtPct(safeDiv(data.mujeres, totPop))})
        </Text>
      </View>

      <View style={{ position: 'relative', width: svgW, height: svgH }}>
        <Svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
          {data.ageBands.map((b, i) => {
            const y = i * rowH + 2;
            const pctH = (b.h / totPop) * 100;
            const pctM = (b.m / totPop) * 100;
            const wH = Math.min(1, pctH / axisMaxPct) * (halfW - 3);
            const wM = Math.min(1, pctM / axisMaxPct) * (halfW - 3);
            const xCenterLeft = halfW;
            const xCenterRight = halfW + centerW;
            return (
              <G key={b.label}>
                <Rect x={1} y={y} width={halfW - 3} height={barH} fill="#EEF2F8" rx={1.5} />
                <Rect x={xCenterLeft - 2 - wH} y={y} width={Math.max(wH, 0.5)} height={barH} fill={COLORS.male} rx={1.5} />
                <Rect x={xCenterRight + 2} y={y} width={halfW - 3} height={barH} fill="#EEF2F8" rx={1.5} />
                <Rect x={xCenterRight + 2} y={y} width={Math.max(wM, 0.5)} height={barH} fill={COLORS.female} rx={1.5} />
              </G>
            );
          })}
        </Svg>
        <View style={{ position: 'absolute', top: 2, left: halfW, width: centerW }}>
          {data.ageBands.map((b) => (
            <Text
              key={b.label}
              style={{
                height: rowH,
                fontSize: 6.7,
                fontFamily: 'Helvetica-Bold',
                color: COLORS.inkSec,
                textAlign: 'center',
                paddingTop: 1.2,
              }}
            >
              {b.label}
            </Text>
          ))}
        </View>
      </View>

      {/* Percentage scale axis */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          borderTopWidth: 0.75,
          borderTopColor: COLORS.hairline,
          paddingTop: 3,
          marginTop: 2,
          width: svgW,
        }}
      >
        <Text style={{ fontSize: 6.5, color: COLORS.inkMut }}>{axisMaxPct}%</Text>
        <Text style={{ fontSize: 6.5, color: COLORS.inkMut }}>{axisMidPct.toFixed(0)}%</Text>
        <Text style={{ fontSize: 6.5, fontFamily: 'Helvetica-Bold', color: COLORS.inkSec }}>0%</Text>
        <Text style={{ fontSize: 6.5, color: COLORS.inkMut }}>{axisMidPct.toFixed(0)}%</Text>
        <Text style={{ fontSize: 6.5, color: COLORS.inkMut }}>{axisMaxPct}%</Text>
      </View>
      <Text style={s.microNote}>Escala en % de la población total por grupo quinquenal y sexo.</Text>
    </View>
  );
}

function HouseholdHistogram({ slices }: { slices: FichaPdfSlice[] }) {
  const maxPct = Math.max(...slices.map((x) => x.pct), 0.01);
  const modalSlice = slices.reduce((best, cur) => (cur.pct > best.pct ? cur : best), slices[0]);
  return (
    <View>
      <View style={s.histWrap}>
        {slices.map((sl) => {
          const isModal = sl.label === modalSlice?.label;
          return (
            <View key={sl.label} style={s.histCol}>
              <Text style={isModal ? [s.histVal, s.histValModal] : s.histVal}>{fmtPct(sl.pct, 1)}</Text>
              <View
                style={[
                  s.histBar,
                  isModal ? s.histBarModal : {},
                  { height: Math.max(4, (sl.pct / maxPct) * 58) },
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={s.histLabelsRow}>
        {slices.map((sl) => {
          const isModal = sl.label === modalSlice?.label;
          return (
            <Text key={sl.label} style={isModal ? [s.histLbl, s.bold] : s.histLbl}>
              {sl.label}
            </Text>
          );
        })}
      </View>
      {modalSlice ? (
        <Text style={s.microNote}>
          Tamaño modal resaltado: <Text style={s.bold}>{modalSlice.label}</Text> ({fmtPct(modalSlice.pct, 1)} de los hogares).
        </Text>
      ) : null}
    </View>
  );
}

export function FichaPdfDocument({ data }: { data: FichaPdfData }) {
  const notes = buildNarratives(data);
  const pctH = safeDiv(data.hombres, data.hombres + data.mujeres);
  const pctM = safeDiv(data.mujeres, data.hombres + data.mujeres);
  const refLegend = data.hasRef ? `Línea vertical (|) = Promedio ${data.refName}` : undefined;

  return (
    <Document
      title={`Ficha Territorial ${data.territoryName} — Censo Básico 2024`}
      author="Instituto Nacional de Estadística (INE Venezuela)"
      subject="Boletín Territorial Censo Básico 2024"
    >
      {/* ==================== PÁGINA 1: PERFIL Y DEMOGRAFÍA ==================== */}
      <Page size="LETTER" style={s.page}>
        <FixedWatermark url={data.watermarkUrl} />
        <FixedHeader data={data} showTerritoryStrip />

        <View style={s.section}>
          <SectionHeading title="Síntesis Territorial" />
          <View style={s.row2}>
            <View style={s.col60}>
              <View style={s.narrativeBox}>
                <Text style={s.narrativeText}>{notes.execSummary}</Text>
              </View>
              <View style={s.flatRow}>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>{data.stat1Label}</Text>
                  <Text style={s.flatVal}>
                    {data.stat1Val} {data.stat1Sub ? <Text style={s.flatSub}>{data.stat1Sub}</Text> : null}
                  </Text>
                </View>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>{data.stat2Label}</Text>
                  <Text style={s.flatVal}>{data.stat2Val}</Text>
                </View>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Edad Mediana</Text>
                  <Text style={s.flatVal}>{fmtDec(data.edadMediana, 1)} años</Text>
                </View>
              </View>
            </View>
            <View style={s.col40}>
              <TerritorySilhouette data={data} />
            </View>
          </View>
        </View>

        <View style={s.section}>
          <SectionHeading title="Estructura Demográfica y Pirámide Poblacional" />
          <View style={s.row2}>
            <View style={s.col54}>
              <VectorPyramid data={data} />
            </View>
            <View style={s.col46}>
              <View style={s.barHead}>
                <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.male }}>
                  Hombres: {fmtInt(data.hombres)}
                </Text>
                <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.female }}>
                  Mujeres: {fmtInt(data.mujeres)}
                </Text>
              </View>
              <View style={s.splitTrack}>
                <View style={{ width: `${pctH * 100}%`, backgroundColor: COLORS.male }} />
                <View style={{ width: `${pctM * 100}%`, backgroundColor: COLORS.female }} />
              </View>

              <View style={s.flatRow}>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Masculinidad</Text>
                  <Text style={s.flatVal}>{fmtDec(data.indiceMasculinidad, 1)} <Text style={s.flatSub}>H/100M</Text></Text>
                </View>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Envejecimiento</Text>
                  <Text style={s.flatVal}>{fmtDec(data.indiceEnvejecimiento, 1)}</Text>
                </View>
              </View>

              <View style={s.flatRow}>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Dependencia</Text>
                  <Text style={s.flatVal}>{fmtDec(data.razonDependencia, 1)}%</Text>
                </View>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Mujeres 15–49</Text>
                  <Text style={s.flatVal}>{fmtPct(data.pctMujeresFertiles)}</Text>
                </View>
              </View>

              <View style={s.ageSummaryRow}>
                <Text style={s.ageSummaryTxt}>
                  {'0–14: '}
                  <Text style={s.bold}>{fmtPct(data.pctJovenes)}</Text>
                </Text>
                <Text style={s.ageSummaryTxt}>
                  {'15–64: '}
                  <Text style={s.bold}>{fmtPct(data.pctAdultos)}</Text>
                </Text>
                <Text style={s.ageSummaryTxt}>
                  {'65+: '}
                  <Text style={s.bold}>{fmtPct(data.pctMayores)}</Text>
                </Text>
              </View>

              <Text style={s.noteText}>{notes.demNote}</Text>
            </View>
          </View>
        </View>

        <FixedFooter />
      </Page>

      {/* ==================== PÁGINA 2: EDUCACIÓN, VIVIENDA Y SERVICIOS ==================== */}
      <Page size="LETTER" style={s.page}>
        <FixedWatermark url={data.watermarkUrl} />
        <FixedHeader data={data} />

        <View style={s.section}>
          <SectionHeading title="Educación y Alfabetismo" refLegend={refLegend} />
          <View style={s.grid3Cols}>
            {data.educacion.map((ed) => (
              <View key={ed.label} style={s.grid3Item}>
                <RefBar item={ed} refShort={data.refShort} />
              </View>
            ))}
          </View>
          <Text style={s.noteText}>{notes.eduNote}</Text>
        </View>

        <View style={s.section}>
          <SectionHeading title="Vivienda Física y Condición de Ocupación" />
          <View style={s.row2}>
            <View style={s.col50}>
              <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.inkSec, marginBottom: 5 }}>
                Condición de ocupación ({fmtInt(data.viv)} viviendas)
              </Text>
              <View style={s.splitTrack}>
                {data.occ.map((seg) => (
                  <View key={seg.label} style={{ width: `${seg.pct * 100}%`, backgroundColor: seg.color || COLORS.accent }} />
                ))}
              </View>
              <View style={s.legendRow}>
                {data.occ.map((seg) => (
                  <View key={seg.label} style={s.legendItem}>
                    <View style={[s.swatch, { backgroundColor: seg.color || COLORS.accent }]} />
                    <Text style={s.legendTxt}>
                      {seg.label}: <Text style={s.bold}>{fmtPct(seg.pct, 1)}</Text>
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={s.noteText}>{notes.vivNote}</Text>
            </View>
            <View style={s.col50}>
              <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.inkSec, marginBottom: 5 }}>
                Tipología de vivienda (% del total)
              </Text>
              {data.tiposViv.map((t) => (
                <RefBar key={t.label} item={{ label: t.label, val: t.pct, ref: null }} refShort="" />
              ))}
              <Text style={s.microNote}>Base: viviendas familiares registradas (puede diferir de 100% por redondeo o categorías residuales).</Text>
            </View>
          </View>
        </View>

        <View style={s.section}>
          <SectionHeading
            title={data.hasRef ? `Servicios Básicos vs ${data.refName}` : 'Cobertura de Servicios Básicos'}
            refLegend={refLegend}
          />
          {data.servicios.map((srv) => (
            <RefBar key={srv.label} item={srv} refShort={data.refShort} />
          ))}
          <Text style={s.noteText}>{notes.srvNote}</Text>
        </View>

        <FixedFooter />
      </Page>

      {/* ==================== PÁGINA 3: ESTRUCTURA, TAMAÑO Y DORMITORIOS DEL HOGAR ==================== */}
      <Page size="LETTER" style={s.page}>
        <FixedWatermark url={data.watermarkUrl} />
        <FixedHeader data={data} />

        <View style={s.section}>
          <SectionHeading title="Composición y Privacidad del Hogar" />
          <View style={s.row2}>
            <View style={s.col50}>
              <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.inkSec, marginBottom: 5 }}>
                Tipo de hogar ({fmtInt(data.hog)} hogares)
              </Text>
              {data.tiposHogar.map((th) => (
                <RefBar key={th.label} item={{ label: th.label, val: th.pct, ref: null }} refShort="" />
              ))}
            </View>
            <View style={s.col50}>
              <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: COLORS.inkSec, marginBottom: 5 }}>
                Condiciones de privacidad
              </Text>
              <RefBar item={{ label: 'Baño / Ducha exclusivo', val: data.banoExcl, ref: null }} refShort="" />
              <RefBar item={{ label: 'Cocina exclusiva', val: data.cocExcl, ref: null }} refShort="" />
              <View style={s.flatRow}>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Tamaño promedio</Text>
                  <Text style={s.flatVal}>{fmtDec(data.persHogar, 2)} <Text style={s.flatSub}>pers./hogar</Text></Text>
                </View>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Hogar predominante</Text>
                  <Text style={s.flatVal}>
                    {[...data.tiposHogar].sort((a, b) => b.pct - a.pct)[0]?.label || 'Nuclear'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          <Text style={s.noteText}>{notes.hogNote}</Text>
        </View>

        <View style={s.section}>
          <SectionHeading title="Tamaño del Hogar (Integrantes)" />
          <HouseholdHistogram slices={data.tamanoHogar} />
          <Text style={s.microNote}>Distribución porcentual de hogares según número de personas residentes.</Text>
        </View>

        <View style={s.section}>
          <SectionHeading title="Cuartos para Dormir (% de Hogares)" />
          <View style={s.splitTrack}>
            {data.cuartosDormir.map((c, idx) => (
              <View key={c.label} style={{ width: `${c.pct * 100}%`, backgroundColor: DORM_COLORS[idx % DORM_COLORS.length] }} />
            ))}
          </View>
          <View style={s.flatRow}>
            {data.cuartosDormir.map((c, idx) => (
              <View key={c.label} style={s.flatCell}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 2 }}>
                  <View style={[s.swatch, { backgroundColor: DORM_COLORS[idx % DORM_COLORS.length] }]} />
                  <Text style={s.flatLbl}>{c.label}</Text>
                </View>
                <Text style={s.flatVal}>{fmtPct(c.pct, 1)}</Text>
              </View>
            ))}
          </View>
        </View>

        <FixedFooter />
      </Page>

      {/* ==================== PÁGINA 4: CONECTIVIDAD (TIC), ELECTRODOMÉSTICOS Y MOVILIDAD ==================== */}
      <Page size="LETTER" style={s.page}>
        <FixedWatermark url={data.watermarkUrl} />
        <FixedHeader data={data} />

        <View style={s.section}>
          <SectionHeading
            title={data.hasRef ? `Conectividad y TIC vs ${data.refName}` : 'Conectividad y TIC (% de Hogares)'}
            refLegend={refLegend}
          />
          <View style={s.grid2Cols}>
            {data.tic.map((item) => (
              <View key={item.label} style={s.grid2Item}>
                <RefBar item={item} refShort={data.refShort} />
              </View>
            ))}
          </View>
        </View>

        <View style={s.section}>
          <SectionHeading
            title={data.hasRef ? `Electrodomésticos del Hogar vs ${data.refName}` : 'Electrodomésticos del Hogar (%)'}
            refLegend={refLegend}
          />
          <View style={s.grid2Cols}>
            {data.electrodomesticos.map((item) => (
              <View key={item.label} style={s.grid2Item}>
                <RefBar item={item} refShort={data.refShort} />
              </View>
            ))}
          </View>
        </View>

        <View style={s.section}>
          <SectionHeading
            title={data.hasRef ? `Movilidad Particular vs ${data.refName}` : 'Movilidad Particular (% de Hogares)'}
            refLegend={refLegend}
          />
          <View style={s.grid3Cols}>
            {data.movilidad.map((item) => (
              <View key={item.label} style={s.grid3Item}>
                <RefBar item={item} refShort={data.refShort} />
              </View>
            ))}
          </View>
          <View style={[s.narrativeBox, { marginTop: 10 }]}>
            <Text style={s.narrativeText}>{notes.eqNote}</Text>
          </View>
        </View>

        <View style={s.methodBox}>
          <Text style={s.methodTitle}>Nota Metodológica y Alcance · Censo Básico 2024</Text>
          <Text style={s.methodItem}>
            <Text style={s.bold}>Definiciones operativas: </Text>
            La vivienda corresponde a la estructura física independiente destinada a alojamiento; el hogar agrupa a la persona o conjunto de personas (con o sin vínculo familiar) que residen habitualmente en la vivienda y comparten gastos de alimentación.
          </Text>
          <Text style={s.methodItem}>
            <Text style={s.bold}>Cálculo de indicadores: </Text>
            Las tasas de alfabetismo (10+ años y estándar UNESCO 15+) y de título universitario excluyen la categoría No Aplica. Los servicios básicos se calculan sobre la base de viviendas con información válida declarada, y los indicadores de TIC, equipamiento y movilidad sobre el total de hogares censados.
          </Text>
          <Text style={[s.methodItem, { marginBottom: 0 }]}>
            <Text style={s.bold}>Referencias comparativas: </Text>
            En los niveles estatal, municipal y parroquial, la marca vertical (|) sobre cada barra y el porcentaje entre paréntesis indican el promedio del nivel territorial inmediato superior (Nacional, Estatal o Municipal).
          </Text>
        </View>

        <FixedFooter />
      </Page>
    </Document>
  );
}
