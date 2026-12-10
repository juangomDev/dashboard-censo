import { Document, Image, Page, Text, View } from '@react-pdf/renderer';
import { pdfFmtDec, pdfFmtInt, pdfFmtPct, pdfSafeDiv } from '../shared/pdfTheme';
import {
  EditorialBar,
  EditorialDormSegmentedBar,
  EditorialHouseholdHistogram,
  EditorialMapBalance,
  EditorialVectorPyramid,
} from './FichaEditorialCharts';
import { ED_COLORS, ED_DORM_COLORS, edStyles as st } from './fichaEditorialTheme';
import type { FichaPdfData } from './fichaPdfTypes';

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

  const demNote = `Estructura ${demStage}: por cada 100 menores de 15 años hay ${pdfFmtDec(d.indiceEnvejecimiento, 1)} adultos mayores (65+). La razón de dependencia total es de ${pdfFmtDec(d.razonDependencia, 1)}% (${pdfFmtDec(d.depJuvenil, 1)}% juvenil y ${pdfFmtDec(d.depVejez, 1)}% por vejez) y el grupo quinquenal más numeroso es ${d.modalGroup} años.`;

  return { execSummary, demNote };
}

function EditorialHeader({ bannerUrl, bannerRightUrl }: { bannerUrl: string; bannerRightUrl?: string }) {
  return (
    <View style={st.headerWrap} fixed>
      <View style={st.ribbonRow}>
        <Text style={st.ribbonLeft}>REPÚBLICA BOLIVARIANA DE VENEZUELA</Text>
        <Text style={st.ribbonRight}>MINISTERIO DEL PODER POPULAR DE PLANIFICACIÓN · INE · SEGEN</Text>
      </View>

      {bannerUrl || bannerRightUrl ? (
        <View style={st.bannerRow}>
          {bannerUrl ? <Image src={bannerUrl} style={st.bannerImg} /> : <View />}
          {bannerRightUrl ? <Image src={bannerRightUrl} style={st.bannerRightImg} /> : null}
        </View>
      ) : null}

      <View style={st.tricolorRow}>
        <View style={st.tricolorY} />
        <View style={st.tricolorB} />
        <View style={st.tricolorR} />
      </View>
    </View>
  );
}

function EditorialFooter({ territoryName }: { territoryName: string }) {
  return (
    <View style={st.footer} fixed>
      <Text>Instituto Nacional de Estadística (INE) · Ficha Territorial: {territoryName} · Censo Básico 2024</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

function EditorialSectionHead({ num, title, legend }: { num: string; title: string; legend?: string }) {
  return (
    <View style={st.secHeader}>
      <Text style={st.secTitle}>
        <Text style={st.secNum}>{num}. </Text>
        {title}
      </Text>
      {legend ? <Text style={st.secLegend}>{legend}</Text> : null}
    </View>
  );
}

export function FichaPdfDocument({ data }: { data: FichaPdfData }) {
  const notes = buildNarratives(data);
  const refLegend = data.hasRef ? `Marca (|) = Promedio ${data.refName}` : undefined;

  const occPct = data.occ[0]?.pct || 0;
  const topHogar = [...data.tiposHogar].sort((a, b) => b.pct - a.pct)[0];
  const modalTamano = [...data.tamanoHogar].sort((a, b) => b.pct - a.pct)[0];
  const topViv = [...data.tiposViv].sort((a, b) => b.pct - a.pct)[0];

  const sortedSrv = [...data.servicios].sort((a, b) => b.val - a.val);
  const bestSrvLbl = sortedSrv[0]?.label;
  const worstSrvLbl = sortedSrv[sortedSrv.length - 1]?.label;

  return (
    <Document
      title={`Ficha Estadística Territorial — ${data.territoryName} (Censo Básico 2024)`}
      author="Instituto Nacional de Estadística (INE Venezuela)"
      subject="Ficha Estadística Territorial · Censo Básico 2024"
    >
      <Page size="A4" style={st.page} wrap>
        {data.watermarkUrl ? (
          <View style={st.watermarkWrap} fixed>
            <Image src={data.watermarkUrl} style={st.watermarkImg} />
          </View>
        ) : null}

        <EditorialHeader bannerUrl={data.bannerUrl} bannerRightUrl={data.bannerRightUrl} />

        {/* PORTADA / BLOQUE EJECUTIVO SUPERIOR */}
        <View style={st.titleBlock} wrap={false}>
          <View style={st.kickerRow}>
            <Text style={st.kicker}>FICHA ESTADÍSTICA TERRITORIAL · CENSO BÁSICO 2024</Text>
            <Text style={st.genDate}>Emisión: {data.generatedAt}</Text>
          </View>
          <Text style={st.mainTitle}>{data.territoryName}</Text>
          <Text style={st.subTitle}>{data.breadcrumb} · {data.badge}</Text>
        </View>

        {/* 4 KPIs Ejecutivos */}
        <View style={st.kpiGrid} wrap={false}>
          <View style={st.kpiCard}>
            <Text style={st.kpiLabel}>Población Total</Text>
            <Text style={st.kpiValue}>{pdfFmtInt(data.pob)}</Text>
            <Text style={st.kpiSub}>Habitantes censados</Text>
          </View>
          <View style={[st.kpiCard, { borderTopColor: ED_COLORS.accent }]}>
            <Text style={st.kpiLabel}>Viviendas</Text>
            <Text style={st.kpiValue}>{pdfFmtInt(data.viv)}</Text>
            <Text style={st.kpiSub}>{pdfFmtPct(occPct)} ocupadas</Text>
          </View>
          <View style={[st.kpiCard, { borderTopColor: ED_COLORS.ok }]}>
            <Text style={st.kpiLabel}>Hogares</Text>
            <Text style={st.kpiValue}>{pdfFmtInt(data.hog)}</Text>
            <Text style={st.kpiSub}>Predom.: {topHogar?.label || 'Nuclear'}</Text>
          </View>
          <View style={[st.kpiCard, { borderTopColor: ED_COLORS.female }]}>
            <Text style={st.kpiLabel}>Personas / Hogar</Text>
            <Text style={st.kpiValue}>{pdfFmtDec(data.persHogar, 2)}</Text>
            <Text style={st.kpiSub}>Modal: {modalTamano?.label || '—'}</Text>
          </View>
        </View>

        {/* SECCIÓN 1: SÍNTESIS TERRITORIAL */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="1" title="Síntesis Territorial" />

          <View style={st.narrativeBox}>
            <Text style={st.narrativeText}>{notes.execSummary}</Text>
          </View>

          <View style={st.table}>
            <View style={st.tHead}>
              <Text style={[st.tHeadTxt, { flex: 1 }]}>{data.stat1Label}</Text>
              <Text style={[st.tHeadTxt, { flex: 1 }]}>{data.stat2Label}</Text>
              <Text style={[st.tHeadTxt, { flex: 1, textAlign: 'right' }]}>Edad Mediana</Text>
              <Text style={[st.tHeadTxt, { flex: 1, textAlign: 'right' }]}>Cobertura Servicios</Text>
            </View>
            <View style={st.tRow}>
              <Text style={[st.tCellBold, { flex: 1 }]}>
                {data.stat1Val} {data.stat1Sub ? `(${data.stat1Sub})` : ''}
              </Text>
              <Text style={[st.tCellBold, { flex: 1 }]}>{data.stat2Val}</Text>
              <Text style={[st.tCellNum, { flex: 1 }]}>{pdfFmtDec(data.edadMediana, 1)} años</Text>
              <Text style={[st.tCellNum, { flex: 1, color: ED_COLORS.accent }]}>{pdfFmtPct(data.srvPromedio)}</Text>
            </View>
          </View>

          <EditorialMapBalance
            mapPaths={data.mapPaths}
            mapIsMulti={data.mapIsMulti}
            shortMapName={data.shortMapName}
            badge={data.badge}
            hombres={data.hombres}
            mujeres={data.mujeres}
            occPct={occPct}
          />
        </View>

        {/* SECCIÓN 2: ESTRUCTURA DEMOGRÁFICA Y PIRÁMIDE POBLACIONAL */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="2" title="Estructura Demográfica y Pirámide Poblacional" />
          <Text style={st.bodyText}>{notes.demNote}</Text>

          <View style={st.row2}>
            <View style={st.col55}>
              <View style={st.table}>
                <View style={st.tHead}>
                  <Text style={[st.tHeadTxt, { flex: 1.5 }]}>Indicador Demográfico</Text>
                  <Text style={[st.tHeadTxt, { flex: 1, textAlign: 'right' }]}>Valor</Text>
                </View>
                {[
                  ['Índice de Masculinidad', `${pdfFmtDec(data.indiceMasculinidad, 1)} H/100M`],
                  ['Índice de Envejecimiento', `${pdfFmtDec(data.indiceEnvejecimiento, 1)} (65+/0–14)`],
                  ['Razón de Dependencia Total', `${pdfFmtDec(data.razonDependencia, 1)}%`],
                  ['Dependencia Juvenil / Vejez', `${pdfFmtDec(data.depJuvenil, 1)}% / ${pdfFmtDec(data.depVejez, 1)}%`],
                  ['Mujeres en Edad Fértil (15–49)', pdfFmtPct(data.pctMujeresFertiles)],
                ].map(([lbl, val], idx) => (
                  <View key={lbl} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                    <Text style={[st.tCell, { flex: 1.5 }]}>{lbl}</Text>
                    <Text style={[st.tCellNum, { flex: 1 }]}>{val}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={st.col45}>
              <View style={st.table}>
                <View style={st.tHead}>
                  <Text style={[st.tHeadTxt, { flex: 1.3 }]}>Grandes Grupos / Sexo</Text>
                  <Text style={[st.tHeadTxt, { flex: 1, textAlign: 'right' }]}>Proporción / Total</Text>
                </View>
                {[
                  ['Infancia (0–14 años)', pdfFmtPct(data.pctJovenes)],
                  ['Edad Activa (15–64 años)', pdfFmtPct(data.pctAdultos)],
                  ['Adulto Mayor (65+ años)', pdfFmtPct(data.pctMayores)],
                  ['Total Hombres', pdfFmtInt(data.hombres)],
                  ['Total Mujeres', pdfFmtInt(data.mujeres)],
                ].map(([lbl, val], idx) => (
                  <View key={lbl} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                    <Text style={[st.tCell, { flex: 1.3 }]}>{lbl}</Text>
                    <Text style={[st.tCellNum, { flex: 1 }]}>{val}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <EditorialVectorPyramid
            hombres={data.hombres}
            mujeres={data.mujeres}
            ageBands={data.ageBands}
            modalGroup={data.modalGroup}
          />
        </View>

        {/* SECCIÓN 3: EDUCACIÓN Y ALFABETISMO */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="3" title="Educación y Alfabetismo" legend={refLegend} />
          <View style={st.table}>
            <View style={st.tHead}>
              <Text style={[st.tHeadTxt, { width: '36%' }]}>Indicador Educativo</Text>
              <Text style={[st.tHeadTxt, { width: '38%' }]}>Cobertura (%)</Text>
              <Text style={[st.tHeadTxt, { width: '13%', textAlign: 'right' }]}>Territorio</Text>
              <Text style={[st.tHeadTxt, { width: '13%', textAlign: 'right' }]}>{data.hasRef ? data.refShort : 'Base'}</Text>
            </View>
            {data.educacion.map((ed, idx) => (
              <View key={ed.label} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                <Text style={[st.tCellBold, { width: '36%' }]}>{ed.label}</Text>
                <View style={{ width: '38%', paddingRight: 8 }}>
                  <EditorialBar pct={ed.val} refPct={ed.ref} color={idx === 2 ? ED_COLORS.accent : ED_COLORS.primary} />
                </View>
                <Text style={[st.tCellNum, { width: '13%' }]}>{pdfFmtPct(ed.val)}</Text>
                <Text style={[st.tCellMut, { width: '13%' }]}>
                  {ed.ref !== null ? pdfFmtPct(ed.ref) : 'Elegible'}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* SECCIÓN 4: VIVIENDA FÍSICA Y CONDICIÓN DE OCUPACIÓN */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="4" title="Vivienda Física y Condición de Ocupación" />

          <Text style={st.subHead}>Condición de Ocupación ({pdfFmtInt(data.viv)} viviendas totales)</Text>
          <View style={st.table}>
            <View style={st.tHead}>
              {data.occ.map((seg) => (
                <Text key={seg.label} style={[st.tHeadTxt, { flex: 1, textAlign: 'right' }]}>
                  {seg.label}
                </Text>
              ))}
            </View>
            <View style={st.tRow}>
              {data.occ.map((seg) => (
                <Text key={seg.label} style={[st.tCellNum, { flex: 1 }]}>
                  {pdfFmtPct(seg.pct, 1)}
                </Text>
              ))}
            </View>
          </View>

          <Text style={[st.subHead, { marginTop: 4 }]}>Tipología de Vivienda (% del Total)</Text>
          <View style={st.table}>
            <View style={st.tHead}>
              <Text style={[st.tHeadTxt, { width: '32%' }]}>Tipología</Text>
              <Text style={[st.tHeadTxt, { width: '44%' }]}>Distribución Proporcional</Text>
              <Text style={[st.tHeadTxt, { width: '12%', textAlign: 'right' }]}>% Total</Text>
              <Text style={[st.tHeadTxt, { width: '12%', textAlign: 'right' }]}>Estado</Text>
            </View>
            {data.tiposViv.map((t, idx) => {
              const isPred = t.label === topViv?.label;
              return (
                <View
                  key={t.label}
                  style={isPred ? [st.tRow, st.tRowHighlight] : idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}
                >
                  <Text style={[isPred ? st.tCellBold : st.tCell, { width: '32%' }]}>{t.label}</Text>
                  <View style={{ width: '44%', paddingRight: 8 }}>
                    <EditorialBar pct={t.pct} color={isPred ? ED_COLORS.accent : ED_COLORS.primary} />
                  </View>
                  <Text style={[st.tCellNum, { width: '12%' }]}>{pdfFmtPct(t.pct, 1)}</Text>
                  <View style={{ width: '12%', alignItems: 'flex-end' }}>
                    {isPred ? <Text style={st.badgeAccent}>Predom.</Text> : <Text style={st.tCellMut}>—</Text>}
                  </View>
                </View>
              );
            })}
          </View>
          <Text style={st.microNote}>
            Base: viviendas familiares registradas (puede diferir ligeramente de 100% por redondeo o categorías residuales).
          </Text>
        </View>

        {/* SECCIÓN 5: COBERTURA DE SERVICIOS BÁSICOS */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="5" title="Cobertura de Servicios Básicos" legend={refLegend} />
          <View style={st.table}>
            <View style={st.tHead}>
              <Text style={[st.tHeadTxt, { width: '26%' }]}>Servicio Básico</Text>
              <Text style={[st.tHeadTxt, { width: '38%' }]}>Nivel de Cobertura</Text>
              <Text style={[st.tHeadTxt, { width: '12%', textAlign: 'right' }]}>Cobertura</Text>
              <Text style={[st.tHeadTxt, { width: '24%', textAlign: 'right' }]}>Estado</Text>
            </View>
            {data.servicios.map((srv, idx) => {
              const isBest = srv.label === bestSrvLbl;
              const isWorst = srv.label === worstSrvLbl;
              return (
                <View key={srv.label} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                  <Text style={[st.tCellBold, { width: '26%' }]}>{srv.label}</Text>
                  <View style={{ width: '38%', paddingRight: 8 }}>
                    <EditorialBar
                      pct={srv.val}
                      refPct={srv.ref}
                      color={isWorst ? ED_COLORS.alert : isBest ? ED_COLORS.ok : ED_COLORS.primary}
                    />
                  </View>
                  <Text style={[st.tCellNum, { width: '12%' }]}>{pdfFmtPct(srv.val)}</Text>
                  <View style={{ width: '24%', alignItems: 'flex-end' }}>
                    {isBest ? (
                      <Text style={st.badgeOk}>Mayor cobertura</Text>
                    ) : isWorst ? (
                      <Text style={st.badgeAlert}>Menor cobertura</Text>
                    ) : (
                      <Text style={st.tCellMut}>
                        {srv.ref !== null ? `${data.refShort}: ${pdfFmtPct(srv.ref)}` : 'Estándar'}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
            <View style={[st.tRow, st.tRowHighlight]}>
              <Text style={[st.tCellBold, { width: '26%', color: ED_COLORS.primary }]}>Promedio General (5 servicios)</Text>
              <View style={{ width: '38%', paddingRight: 8 }}>
                <EditorialBar pct={data.srvPromedio} color={ED_COLORS.accent} />
              </View>
              <Text style={[st.tCellNum, { width: '12%', color: ED_COLORS.accent }]}>{pdfFmtPct(data.srvPromedio)}</Text>
              <Text style={[st.tCellMut, { width: '24%' }]}>Media simple</Text>
            </View>
          </View>
        </View>

        {/* SECCIÓN 6: COMPOSICIÓN Y PRIVACIDAD DEL HOGAR */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="6" title="Composición y Privacidad del Hogar" />
          <View style={st.row2}>
            <View style={st.col50}>
              <Text style={st.subHead}>Tipo de Hogar ({pdfFmtInt(data.hog)} hogares)</Text>
              <View style={st.table}>
                <View style={st.tHead}>
                  <Text style={[st.tHeadTxt, { flex: 1.2 }]}>Tipo</Text>
                  <Text style={[st.tHeadTxt, { flex: 1.4 }]}>Proporción</Text>
                  <Text style={[st.tHeadTxt, { width: 38, textAlign: 'right' }]}>%</Text>
                </View>
                {data.tiposHogar.map((th, idx) => (
                  <View key={th.label} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                    <Text style={[st.tCell, { flex: 1.2 }]}>{th.label}</Text>
                    <View style={{ flex: 1.4, paddingRight: 6 }}>
                      <EditorialBar pct={th.pct} color={th.label === topHogar?.label ? ED_COLORS.accent : ED_COLORS.primary} />
                    </View>
                    <Text style={[st.tCellNum, { width: 38 }]}>{pdfFmtPct(th.pct, 1)}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={st.col50}>
              <Text style={st.subHead}>Condiciones de Privacidad y Síntesis</Text>
              <View style={st.table}>
                <View style={st.tHead}>
                  <Text style={[st.tHeadTxt, { flex: 1.5 }]}>Condición</Text>
                  <Text style={[st.tHeadTxt, { flex: 1, textAlign: 'right' }]}>Valor</Text>
                </View>
                {[
                  ['Cocina exclusiva', pdfFmtPct(data.cocExcl)],
                  ['Baño / Ducha exclusivo', pdfFmtPct(data.banoExcl)],
                  ['Tamaño promedio', `${pdfFmtDec(data.persHogar, 2)} pers./hogar`],
                  ['Hogar predominante', topHogar?.label || 'Nuclear'],
                ].map(([lbl, val], idx) => (
                  <View key={lbl} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                    <Text style={[st.tCell, { flex: 1.5 }]}>{lbl}</Text>
                    <Text style={[st.tCellNum, { flex: 1 }]}>{val}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <Text style={[st.subHead, { marginTop: 4 }]}>Tamaño del Hogar (Integrantes · Barra modal resaltada)</Text>
          <EditorialHouseholdHistogram slices={data.tamanoHogar} />

          <Text style={[st.subHead, { marginTop: 8 }]}>Cuartos para Dormir (% de Hogares)</Text>
          <EditorialDormSegmentedBar slices={data.cuartosDormir} />
          <View style={st.table}>
            <View style={st.tHead}>
              {data.cuartosDormir.map((c) => (
                <Text key={c.label} style={[st.tHeadTxt, { flex: 1, textAlign: 'right' }]}>
                  {c.label}
                </Text>
              ))}
            </View>
            <View style={st.tRow}>
              {data.cuartosDormir.map((c, idx) => (
                <View key={c.label} style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 1.5,
                      backgroundColor: ED_DORM_COLORS[idx % ED_DORM_COLORS.length],
                      marginRight: 3,
                    }}
                  />
                  <Text style={st.tCellNum}>{pdfFmtPct(c.pct, 1)}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* SECCIÓN 7: CONECTIVIDAD Y TIC (% DE HOGARES) */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="7" title="Conectividad y TIC (% de Hogares)" legend={refLegend} />
          <View style={st.table}>
            <View style={st.tHead}>
              <Text style={[st.tHeadTxt, { width: '32%' }]}>Tecnología / Servicio TIC</Text>
              <Text style={[st.tHeadTxt, { width: '42%' }]}>Hogares con Acceso</Text>
              <Text style={[st.tHeadTxt, { width: '13%', textAlign: 'right' }]}>Cobertura</Text>
              <Text style={[st.tHeadTxt, { width: '13%', textAlign: 'right' }]}>{data.hasRef ? data.refShort : 'Base'}</Text>
            </View>
            {data.tic.map((item, idx) => (
              <View key={item.label} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                <Text style={[st.tCellBold, { width: '32%' }]}>{item.label}</Text>
                <View style={{ width: '42%', paddingRight: 8 }}>
                  <EditorialBar pct={item.val} refPct={item.ref} color={ED_COLORS.primary} />
                </View>
                <Text style={[st.tCellNum, { width: '13%' }]}>{pdfFmtPct(item.val)}</Text>
                <Text style={[st.tCellMut, { width: '13%' }]}>
                  {item.ref !== null ? pdfFmtPct(item.ref) : 'Hogares'}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* SECCIÓN 8: ELECTRODOMÉSTICOS Y MOVILIDAD PARTICULAR (% DE HOGARES) */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="8" title="Electrodomésticos y Movilidad Particular (% de Hogares)" legend={refLegend} />
          <View style={st.row2}>
            <View style={st.col58}>
              <Text style={st.subHead}>Electrodomésticos del Hogar</Text>
              <View style={st.table}>
                <View style={st.tHead}>
                  <Text style={[st.tHeadTxt, { width: '36%' }]}>Artefacto</Text>
                  <Text style={[st.tHeadTxt, { width: '42%' }]}>Cobertura</Text>
                  <Text style={[st.tHeadTxt, { width: '22%', textAlign: 'right' }]}>% Hog.</Text>
                </View>
                {data.electrodomesticos.map((item, idx) => (
                  <View key={item.label} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                    <Text style={[st.tCell, { width: '36%' }]}>{item.label}</Text>
                    <View style={{ width: '42%', paddingRight: 6 }}>
                      <EditorialBar pct={item.val} refPct={item.ref} color={ED_COLORS.primary} />
                    </View>
                    <Text style={[st.tCellNum, { width: '22%' }]}>{pdfFmtPct(item.val)}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={st.col42}>
              <Text style={st.subHead}>Movilidad Particular</Text>
              <View style={st.table}>
                <View style={st.tHead}>
                  <Text style={[st.tHeadTxt, { width: '34%' }]}>Vehículo</Text>
                  <Text style={[st.tHeadTxt, { width: '40%' }]}>Tenencia</Text>
                  <Text style={[st.tHeadTxt, { width: '26%', textAlign: 'right' }]}>% Hog.</Text>
                </View>
                {data.movilidad.map((item, idx) => (
                  <View key={item.label} style={idx % 2 === 1 ? [st.tRow, st.tRowAlt] : st.tRow}>
                    <Text style={[st.tCellBold, { width: '34%' }]}>{item.label}</Text>
                    <View style={{ width: '40%', paddingRight: 6 }}>
                      <EditorialBar pct={item.val} refPct={item.ref} color={ED_COLORS.accent} />
                    </View>
                    <Text style={[st.tCellNum, { width: '26%' }]}>{pdfFmtPct(item.val)}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* SECCIÓN 9: NOTA METODOLÓGICA Y ALCANCE */}
        <View style={st.section} wrap={false}>
          <EditorialSectionHead num="9" title="Nota Metodológica y Alcance" />
          <View style={st.methodBox}>
            <Text style={st.methodItem}>
              <Text style={st.bold}>Definiciones operativas: </Text>
              La vivienda corresponde a la estructura física independiente destinada a alojamiento; el hogar agrupa a la persona o conjunto de personas (con o sin vínculo familiar) que residen habitualmente en la vivienda y comparten gastos de alimentación.
            </Text>
            <Text style={st.methodItem}>
              <Text style={st.bold}>Cálculo de indicadores: </Text>
              Las tasas de alfabetismo (10+ años y estándar UNESCO 15+) y de título universitario excluyen la categoría No Aplica. Los servicios básicos se calculan sobre la base de viviendas con información válida declarada, y los indicadores de TIC, equipamiento y movilidad sobre el total de hogares censados.
            </Text>
            <Text style={st.methodItem}>
              <Text style={st.bold}>Referencias comparativas: </Text>
              En los niveles estatal, municipal y parroquial, la marca vertical (|) sobre las barras indica el promedio del nivel territorial inmediato superior (Nacional, Estatal o Municipal).
            </Text>
            <Text style={[st.methodItem, { marginBottom: 0 }]}>
              <Text style={st.bold}>Fuente oficial: </Text>
              Instituto Nacional de Estadística (INE) · Censo Básico 2024 · divulgacion.ine.gob.ve/dashboard.
            </Text>
          </View>
        </View>

        <EditorialFooter territoryName={data.territoryName} />
      </Page>
    </Document>
  );
}
