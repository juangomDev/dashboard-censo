import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PdfHouseholdHistogram, PdfRefBar, PdfTerritorySilhouette, PdfVectorPyramid } from '../shared/PdfCharts';
import { PdfFooter, PdfHeader, PdfSectionHeading, PdfWatermark } from '../shared/PdfChrome';
import {
  PDF_COLORS,
  PDF_DORM_COLORS,
  pdfBaseStyles as base,
  pdfFmtDec,
  pdfFmtInt,
  pdfFmtPct,
  pdfSafeDiv,
} from '../shared/pdfTheme';
import type { FichaPdfData } from './fichaPdfTypes';

const s = StyleSheet.create({
  row2: { flexDirection: 'row', gap: 16 },
  col60: { width: '60%' },
  col40: { width: '40%' },
  col54: { width: '54%' },
  col46: { width: '46%' },
  col50: { width: '48.5%' },
  narrativeBox: {
    backgroundColor: PDF_COLORS.well,
    borderLeftWidth: 2.5,
    borderLeftColor: PDF_COLORS.accent,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 3,
    marginBottom: 9,
  },
  narrativeText: { fontSize: 8.4, lineHeight: 1.45, color: PDF_COLORS.inkSec },
  noteText: { fontSize: 7.9, lineHeight: 1.42, color: PDF_COLORS.inkSec, marginTop: 7 },
  flatRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: 0.75,
    borderTopColor: PDF_COLORS.hairline,
    borderBottomWidth: 0.75,
    borderBottomColor: PDF_COLORS.hairline,
    marginBottom: 8,
  },
  flatCell: { flex: 1 },
  flatLbl: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.inkMut,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  flatVal: { fontSize: 10.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.ink },
  flatSub: { fontSize: 7.5, fontFamily: 'Helvetica', color: PDF_COLORS.inkMut },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 3 },
  splitTrack: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4, marginBottom: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 7, height: 7, borderRadius: 1.5 },
  legendTxt: { fontSize: 7.5, color: PDF_COLORS.inkSec },
  ageSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderTopWidth: 0.75,
    borderTopColor: PDF_COLORS.hairline,
    borderBottomWidth: 0.75,
    borderBottomColor: PDF_COLORS.hairline,
    marginBottom: 6,
  },
  ageSummaryTxt: { fontSize: 7.5, color: PDF_COLORS.inkSec },
  grid2Cols: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  grid2Item: { width: '47.5%' },
  grid3Cols: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  grid3Item: { flex: 1 },
  subHead: { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.inkSec, marginBottom: 5 },
  methodBox: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 0.75,
    borderColor: PDF_COLORS.hairline,
    borderRadius: 4,
    backgroundColor: PDF_COLORS.well,
  },
  methodTitle: {
    fontSize: 7.8,
    fontFamily: 'Helvetica-Bold',
    color: PDF_COLORS.navy,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  methodItem: { fontSize: 7.4, lineHeight: 1.42, color: PDF_COLORS.inkSec, marginBottom: 4 },
});

function buildNarratives(d: FichaPdfData) {
  const pctH = pdfSafeDiv(d.hombres, d.hombres + d.mujeres);
  const pctM = pdfSafeDiv(d.mujeres, d.hombres + d.mujeres);
  const sexPhrase =
    pctM > pctH + 0.005
      ? `predominio femenino (${pdfFmtPct(pctM)} mujeres frente a ${pdfFmtPct(pctH)} hombres)`
      : pctH > pctM + 0.005
        ? `predominio masculino (${pdfFmtPct(pctH)} hombres frente a ${pdfFmtPct(pctM)} mujeres)`
        : `equilibrio por sexo (${pdfFmtPct(pctH)} hombres y ${pdfFmtPct(pctM)} mujeres)`;

  const topViv = d.tiposViv[0];
  const occPct = d.occ[0]?.pct || 0;

  let execSummary = '';
  if (d.level === 'nacional') {
    execSummary = `La República Bolivariana de Venezuela registra ${pdfFmtInt(d.pob)} habitantes distribuidos en ${d.stat1Val} entidades federales y ${d.stat2Val} municipios, con ${pdfFmtInt(d.viv)} viviendas y un promedio de ${pdfFmtDec(d.persHogar, 2)} personas por hogar. Presenta una edad mediana de ${pdfFmtDec(d.edadMediana, 1)} años, ${sexPhrase}, ${pdfFmtPct(occPct)} de viviendas ocupadas (predominando ${topViv?.label || 'Casa'} con ${pdfFmtPct(topViv?.pct || 0, 1)}) y una cobertura promedio de servicios básicos de ${pdfFmtPct(d.srvPromedio)}.`;
  } else {
    const ageDiff = d.refEdadMediana !== null ? d.edadMediana - d.refEdadMediana : null;
    const ageComp =
      ageDiff !== null
        ? Math.abs(ageDiff) < 0.4
          ? `similar al promedio de ${d.refName}`
          : ageDiff < 0
            ? `${pdfFmtDec(Math.abs(ageDiff), 1)} años más joven que ${d.refName}`
            : `${pdfFmtDec(ageDiff, 1)} años mayor que ${d.refName}`
        : '';
    execSummary = `${d.territoryName} concentra el ${d.stat2Val} de la población de ${d.refName} (puesto ${d.stat1Val} ${d.stat1Sub}), con ${pdfFmtInt(d.pob)} habitantes y ${pdfFmtDec(d.persHogar, 2)} personas por hogar. Su edad mediana es de ${pdfFmtDec(d.edadMediana, 1)} años${ageComp ? ` (${ageComp})` : ''}, con ${sexPhrase}, ${pdfFmtPct(occPct)} de viviendas ocupadas y una cobertura media de servicios básicos de ${pdfFmtPct(d.srvPromedio)}.`;
  }

  const demStage =
    d.indiceEnvejecimiento >= 60
      ? 'en fase avanzada de envejecimiento'
      : d.indiceEnvejecimiento >= 35
        ? 'en transición demográfica intermedia'
        : 'con una base demográfica predominantemente joven';

  const demNote = `Estructura ${demStage}: por cada 100 menores de 15 años hay ${pdfFmtDec(d.indiceEnvejecimiento, 1)} adultos mayores (65+). La razón de dependencia es de ${pdfFmtDec(d.razonDependencia, 1)}% (${pdfFmtDec(d.depJuvenil, 1)}% juvenil y ${pdfFmtDec(d.depVejez, 1)}% por vejez) y el grupo quinquenal más numeroso es ${d.modalGroup} años.`;

  const sortedSrv = [...d.servicios].sort((a, b) => b.val - a.val);
  const bestSrv = sortedSrv[0];
  const worstSrv = sortedSrv[sortedSrv.length - 1];
  const srvNote = `La cobertura promedio de los 5 servicios básicos alcanza ${pdfFmtPct(d.srvPromedio)}. El servicio con mayor alcance es ${bestSrv.label} (${pdfFmtPct(bestSrv.val)}), mientras que la principal brecha se observa en ${worstSrv.label} (${pdfFmtPct(worstSrv.val)}).`;

  const desoc = d.occ[1]?.pct || 0;
  const vivNote = `El parque habitacional suma ${pdfFmtInt(d.viv)} viviendas, con ${pdfFmtPct(occPct)} ocupadas y ${pdfFmtPct(desoc)} desocupadas. La tipología predominante es ${topViv?.label || 'Casa'} (${pdfFmtPct(topViv?.pct || 0)}).`;

  const [alfa10, alfa15, univ] = d.educacion;
  const eduNote = `El alfabetismo alcanza ${pdfFmtPct(alfa10?.val || 0)} en población de 10+ años y ${pdfFmtPct(alfa15?.val || 0)} en 15+ años (estándar UNESCO), mientras que ${pdfFmtPct(univ?.val || 0)} cuenta con título universitario${d.hasRef && univ?.ref !== null ? ` (referencia ${d.refName}: ${pdfFmtPct(univ.ref)})` : ''}.`;

  const movil = d.tic.find((e) => e.label === 'Teléfono móvil');
  const internet = d.tic.find((e) => e.label === 'Internet');
  const nevera = d.electrodomesticos.find((e) => e.label === 'Nevera');
  const carro = d.movilidad.find((e) => e.label === 'Carro');
  const moto = d.movilidad.find((e) => e.label === 'Moto');
  const eqNote = `En conectividad, ${pdfFmtPct(movil?.val || 0)} de los hogares dispone de telefonía móvil frente a ${pdfFmtPct(internet?.val || 0)} con internet residencial. En equipamiento destaca la nevera (${pdfFmtPct(nevera?.val || 0)}) y en movilidad particular se registra ${pdfFmtPct(carro?.val || 0)} con carro y ${pdfFmtPct(moto?.val || 0)} con moto.`;

  const unip = d.tamanoHogar[0]?.pct || 0;
  const seisMas = d.tamanoHogar[5]?.pct || 0;
  const hogNote = `El tamaño medio es de ${pdfFmtDec(d.persHogar, 2)} personas por hogar: ${pdfFmtPct(unip)} son hogares unipersonales y ${pdfFmtPct(seisMas)} reúnen 6 o más integrantes. El ${pdfFmtPct(d.banoExcl)} dispone de baño exclusivo y el ${pdfFmtPct(d.cocExcl)} de cocina exclusiva.`;

  return { execSummary, demNote, srvNote, vivNote, eduNote, eqNote, hogNote };
}

export function FichaPdfDocument({ data }: { data: FichaPdfData }) {
  const notes = buildNarratives(data);
  const pctH = pdfSafeDiv(data.hombres, data.hombres + data.mujeres);
  const pctM = pdfSafeDiv(data.mujeres, data.hombres + data.mujeres);
  const refLegend = data.hasRef ? `Línea vertical (|) = Promedio ${data.refName}` : undefined;
  const headerStrip = {
    breadcrumb: data.breadcrumb,
    territoryName: data.territoryName,
    pob: data.pob,
    viv: data.viv,
    hog: data.hog,
    persHogar: data.persHogar,
  };

  return (
    <Document
      title={`Ficha Territorial ${data.territoryName} — Censo Básico 2024`}
      author="Instituto Nacional de Estadística (INE Venezuela)"
      subject="Boletín Territorial Censo Básico 2024"
    >
      {/* PÁGINA 1: PERFIL Y DEMOGRAFÍA */}
      <Page size="LETTER" style={base.page}>
        <PdfWatermark url={data.watermarkUrl} />
        <PdfHeader generatedAt={data.generatedAt} bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} territoryStrip={headerStrip} />

        <View style={base.section}>
          <PdfSectionHeading title="Síntesis Territorial" />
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
                  <Text style={s.flatVal}>{pdfFmtDec(data.edadMediana, 1)} años</Text>
                </View>
              </View>
            </View>
            <View style={s.col40}>
              <PdfTerritorySilhouette
                mapPaths={data.mapPaths}
                mapIsMulti={data.mapIsMulti}
                shortMapName={data.shortMapName}
                badge={data.badge}
              />
            </View>
          </View>
        </View>

        <View style={base.section}>
          <PdfSectionHeading title="Estructura Demográfica y Pirámide Poblacional" />
          <View style={s.row2}>
            <View style={s.col54}>
              <PdfVectorPyramid hombres={data.hombres} mujeres={data.mujeres} ageBands={data.ageBands} />
            </View>
            <View style={s.col46}>
              <View style={s.barHead}>
                <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.male }}>
                  Hombres: {pdfFmtInt(data.hombres)}
                </Text>
                <Text style={{ fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: PDF_COLORS.female }}>
                  Mujeres: {pdfFmtInt(data.mujeres)}
                </Text>
              </View>
              <View style={s.splitTrack}>
                <View style={{ width: `${pctH * 100}%`, backgroundColor: PDF_COLORS.male }} />
                <View style={{ width: `${pctM * 100}%`, backgroundColor: PDF_COLORS.female }} />
              </View>

              <View style={s.flatRow}>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Masculinidad</Text>
                  <Text style={s.flatVal}>{pdfFmtDec(data.indiceMasculinidad, 1)} <Text style={s.flatSub}>H/100M</Text></Text>
                </View>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Envejecimiento</Text>
                  <Text style={s.flatVal}>{pdfFmtDec(data.indiceEnvejecimiento, 1)}</Text>
                </View>
              </View>

              <View style={s.flatRow}>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Dependencia</Text>
                  <Text style={s.flatVal}>{pdfFmtDec(data.razonDependencia, 1)}%</Text>
                </View>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Mujeres 15–49</Text>
                  <Text style={s.flatVal}>{pdfFmtPct(data.pctMujeresFertiles)}</Text>
                </View>
              </View>

              <View style={s.ageSummaryRow}>
                <Text style={s.ageSummaryTxt}>{'0–14: '}<Text style={base.bold}>{pdfFmtPct(data.pctJovenes)}</Text></Text>
                <Text style={s.ageSummaryTxt}>{'15–64: '}<Text style={base.bold}>{pdfFmtPct(data.pctAdultos)}</Text></Text>
                <Text style={s.ageSummaryTxt}>{'65+: '}<Text style={base.bold}>{pdfFmtPct(data.pctMayores)}</Text></Text>
              </View>

              <Text style={s.noteText}>{notes.demNote}</Text>
            </View>
          </View>
        </View>

        <PdfFooter />
      </Page>

      {/* PÁGINA 2: EDUCACIÓN, VIVIENDA Y SERVICIOS */}
      <Page size="LETTER" style={base.page}>
        <PdfWatermark url={data.watermarkUrl} />
        <PdfHeader generatedAt={data.generatedAt} bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} />

        <View style={base.section}>
          <PdfSectionHeading title="Educación y Alfabetismo" refLegend={refLegend} />
          <View style={s.grid3Cols}>
            {data.educacion.map((ed) => (
              <View key={ed.label} style={s.grid3Item}>
                <PdfRefBar item={ed} refShort={data.refShort} />
              </View>
            ))}
          </View>
          <Text style={s.noteText}>{notes.eduNote}</Text>
        </View>

        <View style={base.section}>
          <PdfSectionHeading title="Vivienda Física y Condición de Ocupación" />
          <View style={s.row2}>
            <View style={s.col50}>
              <Text style={s.subHead}>Condición de ocupación ({pdfFmtInt(data.viv)} viviendas)</Text>
              <View style={s.splitTrack}>
                {data.occ.map((seg) => (
                  <View key={seg.label} style={{ width: `${seg.pct * 100}%`, backgroundColor: seg.color || PDF_COLORS.accent }} />
                ))}
              </View>
              <View style={s.legendRow}>
                {data.occ.map((seg) => (
                  <View key={seg.label} style={s.legendItem}>
                    <View style={[s.swatch, { backgroundColor: seg.color || PDF_COLORS.accent }]} />
                    <Text style={s.legendTxt}>
                      {seg.label}: <Text style={base.bold}>{pdfFmtPct(seg.pct, 1)}</Text>
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={s.noteText}>{notes.vivNote}</Text>
            </View>
            <View style={s.col50}>
              <Text style={s.subHead}>Tipología de vivienda (% del total)</Text>
              {data.tiposViv.map((t) => (
                <PdfRefBar key={t.label} item={{ label: t.label, val: t.pct, ref: null }} refShort="" />
              ))}
              <Text style={base.microNote}>Base: viviendas familiares registradas (puede diferir de 100% por redondeo o categorías residuales).</Text>
            </View>
          </View>
        </View>

        <View style={base.section}>
          <PdfSectionHeading
            title={data.hasRef ? `Servicios Básicos vs ${data.refName}` : 'Cobertura de Servicios Básicos'}
            refLegend={refLegend}
          />
          {data.servicios.map((srv) => (
            <PdfRefBar key={srv.label} item={srv} refShort={data.refShort} />
          ))}
          <Text style={s.noteText}>{notes.srvNote}</Text>
        </View>

        <PdfFooter />
      </Page>

      {/* PÁGINA 3: ESTRUCTURA, TAMAÑO Y DORMITORIOS DEL HOGAR */}
      <Page size="LETTER" style={base.page}>
        <PdfWatermark url={data.watermarkUrl} />
        <PdfHeader generatedAt={data.generatedAt} bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} />

        <View style={base.section}>
          <PdfSectionHeading title="Composición y Privacidad del Hogar" />
          <View style={s.row2}>
            <View style={s.col50}>
              <Text style={s.subHead}>Tipo de hogar ({pdfFmtInt(data.hog)} hogares)</Text>
              {data.tiposHogar.map((th) => (
                <PdfRefBar key={th.label} item={{ label: th.label, val: th.pct, ref: null }} refShort="" />
              ))}
            </View>
            <View style={s.col50}>
              <Text style={s.subHead}>Condiciones de privacidad</Text>
              <PdfRefBar item={{ label: 'Baño / Ducha exclusivo', val: data.banoExcl, ref: null }} refShort="" />
              <PdfRefBar item={{ label: 'Cocina exclusiva', val: data.cocExcl, ref: null }} refShort="" />
              <View style={s.flatRow}>
                <View style={s.flatCell}>
                  <Text style={s.flatLbl}>Tamaño promedio</Text>
                  <Text style={s.flatVal}>{pdfFmtDec(data.persHogar, 2)} <Text style={s.flatSub}>pers./hogar</Text></Text>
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

        <View style={base.section}>
          <PdfSectionHeading title="Tamaño del Hogar (Integrantes)" />
          <PdfHouseholdHistogram slices={data.tamanoHogar} />
          <Text style={base.microNote}>Distribución porcentual de hogares según número de personas residentes.</Text>
        </View>

        <View style={base.section}>
          <PdfSectionHeading title="Cuartos para Dormir (% de Hogares)" />
          <View style={s.splitTrack}>
            {data.cuartosDormir.map((c, idx) => (
              <View key={c.label} style={{ width: `${c.pct * 100}%`, backgroundColor: PDF_DORM_COLORS[idx % PDF_DORM_COLORS.length] }} />
            ))}
          </View>
          <View style={s.flatRow}>
            {data.cuartosDormir.map((c, idx) => (
              <View key={c.label} style={s.flatCell}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 2 }}>
                  <View style={[s.swatch, { backgroundColor: PDF_DORM_COLORS[idx % PDF_DORM_COLORS.length] }]} />
                  <Text style={s.flatLbl}>{c.label}</Text>
                </View>
                <Text style={s.flatVal}>{pdfFmtPct(c.pct, 1)}</Text>
              </View>
            ))}
          </View>
        </View>

        <PdfFooter />
      </Page>

      {/* PÁGINA 4: CONECTIVIDAD (TIC), ELECTRODOMÉSTICOS, MOVILIDAD Y NOTA METODOLÓGICA */}
      <Page size="LETTER" style={base.page}>
        <PdfWatermark url={data.watermarkUrl} />
        <PdfHeader generatedAt={data.generatedAt} bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} />

        <View style={base.section}>
          <PdfSectionHeading
            title={data.hasRef ? `Conectividad y TIC vs ${data.refName}` : 'Conectividad y TIC (% de Hogares)'}
            refLegend={refLegend}
          />
          <View style={s.grid2Cols}>
            {data.tic.map((item) => (
              <View key={item.label} style={s.grid2Item}>
                <PdfRefBar item={item} refShort={data.refShort} />
              </View>
            ))}
          </View>
        </View>

        <View style={base.section}>
          <PdfSectionHeading
            title={data.hasRef ? `Electrodomésticos del Hogar vs ${data.refName}` : 'Electrodomésticos del Hogar (%)'}
            refLegend={refLegend}
          />
          <View style={s.grid2Cols}>
            {data.electrodomesticos.map((item) => (
              <View key={item.label} style={s.grid2Item}>
                <PdfRefBar item={item} refShort={data.refShort} />
              </View>
            ))}
          </View>
        </View>

        <View style={base.section}>
          <PdfSectionHeading
            title={data.hasRef ? `Movilidad Particular vs ${data.refName}` : 'Movilidad Particular (% de Hogares)'}
            refLegend={refLegend}
          />
          <View style={s.grid3Cols}>
            {data.movilidad.map((item) => (
              <View key={item.label} style={s.grid3Item}>
                <PdfRefBar item={item} refShort={data.refShort} />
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
            <Text style={base.bold}>Definiciones operativas: </Text>
            La vivienda corresponde a la estructura física independiente destinada a alojamiento; el hogar agrupa a la persona o conjunto de personas (con o sin vínculo familiar) que residen habitualmente en la vivienda y comparten gastos de alimentación.
          </Text>
          <Text style={s.methodItem}>
            <Text style={base.bold}>Cálculo de indicadores: </Text>
            Las tasas de alfabetismo (10+ años y estándar UNESCO 15+) y de título universitario excluyen la categoría No Aplica. Los servicios básicos se calculan sobre la base de viviendas con información válida declarada, y los indicadores de TIC, equipamiento y movilidad sobre el total de hogares censados.
          </Text>
          <Text style={[s.methodItem, { marginBottom: 0 }]}>
            <Text style={base.bold}>Referencias comparativas: </Text>
            En los niveles estatal, municipal y parroquial, la marca vertical (|) sobre cada barra y el porcentaje entre paréntesis indican el promedio del nivel territorial inmediato superior (Nacional, Estatal o Municipal).
          </Text>
        </View>

        <PdfFooter />
      </Page>
    </Document>
  );
}
