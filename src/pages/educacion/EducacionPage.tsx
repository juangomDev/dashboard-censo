import './educacion.css';
import { useMemo } from 'react';
import { Award, BarChart3, BookCheck, BookOpen, BookX, Calculator, Filter, Gauge, GraduationCap, HeartHandshake, PieChart, Tag, Target, TrendingUp, Users } from 'lucide-react';
import { BulletChart, RadialBarChart } from '../../components/charts/AdvancedCharts';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import { DonutChart } from '../../components/charts/SvgCharts';
import {
  filterRowsByGeo,
  fmtCompact,
  fmtInt,
  fmtPct,
  getCatalogLabel,
  getTerritoryMeta,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';

const SC_COLORS = ['#1B4F8A', '#0A83B8', '#397DC2', '#C25943', '#B56C18', '#1E7A4C', '#7C8494'];

const ALFA_ZONES = [
  { upTo: 90, label: 'Rezago (<90%)', opacity: 0.08 },
  { upTo: 96, label: 'Medio (90–96%)', opacity: 0.15 },
  { upTo: 100, label: 'Alto (96%+)', opacity: 0.24 },
] as const;

const UNIV_ZONES = [
  { upTo: 40, label: 'Bajo (<40%)', opacity: 0.08 },
  { upTo: 65, label: 'Medio (40–65%)', opacity: 0.15 },
  { upTo: 100, label: 'Alto (65%+)', opacity: 0.24 },
] as const;

export default function EducacionPage() {
  const { geo } = useGeoParams();
  const qEdu = useCensusTable('educacion');
  const qTer = useCensusTable('territorio');

  const { cur, nat, meta } = useMemo(() => {
    const rows = qEdu.data || [];
    const terRows = qTer.data || [];
    return {
      nat: sumColumns(rows),
      cur: sumColumns(filterRowsByGeo(rows, geo)),
      meta: getTerritoryMeta(terRows.length ? terRows : rows, geo),
    };
  }, [qEdu.data, qTer.data, geo]);

  if (qEdu.isLoading) return <PageLoading />;
  if (qEdu.error) return <PageError message={(qEdu.error as Error).message} onRetry={() => qEdu.refetch()} />;

  const alfa10Si = num(cur, 'alfa10_si');
  const alfa10No = num(cur, 'alfa10_no');
  const alfa15Si = num(cur, 'alfa15_si');
  const alfa15No = num(cur, 'alfa15_no');
  const univSi = num(cur, 'univ_si');
  const univNo = num(cur, 'univ_no');

  const alfa10 = safeDiv(alfa10Si, alfa10Si + alfa10No);
  const alfa10Nat = safeDiv(num(nat, 'alfa10_si'), num(nat, 'alfa10_si') + num(nat, 'alfa10_no'));
  const alfa15 = safeDiv(alfa15Si, alfa15Si + alfa15No);
  const alfa15Nat = safeDiv(num(nat, 'alfa15_si'), num(nat, 'alfa15_si') + num(nat, 'alfa15_no'));
  const univ = safeDiv(univSi, univSi + univNo);
  const univNat = safeDiv(num(nat, 'univ_si'), num(nat, 'univ_si') + num(nat, 'univ_no'));

  const gapAlfa10 = (alfa10 - alfa10Nat) * 100;
  const gapAlfa15 = (alfa15 - alfa15Nat) * 100;
  const gapUniv = (univ - univNat) * 100;

  const alfa10Stage = alfa10 * 100 >= 96 ? 'Alto' : alfa10 * 100 >= 90 ? 'Medio' : 'Rezago';
  const alfaStage = alfa15 * 100 >= 96 ? 'Alto' : alfa15 * 100 >= 90 ? 'Medio' : 'Rezago';
  const univStage = univ * 100 >= 65 ? 'Alto' : univ * 100 >= 40 ? 'Medio' : 'Bajo';

  const neKeys = Array.from({ length: 8 }, (_, i) => `nivel_educativo__${i + 2}`);
  const neTot = neKeys.reduce((s, k) => s + num(cur, k), 0) || 1;
  const neNatTot = neKeys.reduce((s, k) => s + num(nat, k), 0) || 1;
  const neAll = neKeys
    .map((k) => ({
      key: k,
      label: getCatalogLabel('nivel_educativo', k),
      val: num(cur, k),
      pct: num(cur, k) / neTot,
      natPct: num(nat, k) / neNatTot,
    }))
    .sort((a, b) => b.val - a.val);

  const maxNe = Math.max(...neAll.map((x) => Math.max(x.pct, x.natPct)), 0.01);

  const scKeys = Array.from({ length: 7 }, (_, i) => `situacion_conyugal__${i + 1}`);
  const scTot = scKeys.reduce((s, k) => s + num(cur, k), 0) || 1;
  const scSegs = scKeys
    .map((k, i) => ({
      label: getCatalogLabel('situacion_conyugal', k),
      value: num(cur, k),
      color: SC_COLORS[i % SC_COLORS.length],
    }))
    .sort((a, b) => b.value - a.value);

  const top2ScPct = ((scSegs[0]?.value || 0) + (scSegs[1]?.value || 0)) / scTot;

  return (
    <div className="edu-page">
      <div className="grid-2 grid-stretch edu-top-grid">
        <ChartPanel
          title="Anillos de Alfabetismo y Educación Superior"
          description="3 tasas clave con marca radial del promedio nacional (|)."
          info={{
            title: 'Radial Bar Educativo',
            badge: 'Excluye No Aplica',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Alfa 10+', color: 'var(--status-ok)' },
                { label: 'Alfa 15+ (UNESCO)', color: '#0A83B8' },
                { label: 'Título Univ.', color: 'var(--accent-ink)' },
              ],
            },
            summary: 'Cada anillo muestra el logro educativo sobre población elegible; el trazo oscuro marca el promedio nacional.',
            steps: [
              { icon: BookOpen, title: 'Anillo exterior y medio', text: 'Comparan el alfabetismo en 10+ años y el estándar UNESCO (15+).' },
              { icon: GraduationCap, title: 'Anillo interior', text: 'Proporción con título universitario sobre la población elegible.' },
              { icon: Filter, title: 'Denominador limpio', text: 'Excluye la categoría NO APLICA para evitar sesgos de edad.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura Educativa · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <TrendingUp size={14} strokeWidth={2.2} />
                  <strong>Diagnóstico de capital humano</strong>
                </div>
                <p>
                  En {meta.name} el alfabetismo en 15+ años (estándar UNESCO) es de <mark>{fmtPct(alfa15)}</mark>{' '}
                  (vs <mark>{fmtPct(alfa15Nat)}</mark> nacional), lo que deja aproximadamente{' '}
                  <mark>{fmtInt(alfa15No)} personas</mark> de 15 años y más sin saber leer ni escribir. En educación
                  superior, <mark>{fmtPct(univ)}</mark> de la población elegible posee título universitario (
                  <mark>{fmtInt(univSi)} profesionales</mark>).
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>¿Por qué se miden 10+ y 15+ por separado?</strong>
                </div>
                <p>
                  El umbral <strong>10+</strong> refleja el alcance temprano de la lectoescritura escolar, mientras que{' '}
                  <strong>15+</strong> es el estándar internacional de la <strong>UNESCO</strong> para comparar países
                  y calcular el Índice de Desarrollo Humano:
                </p>
                <div className="edu-pop-formula">
                  Tasa limpia = Sí ÷ (Sí + No) · excluye NO APLICA
                </div>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Uso en planificación pública</strong>
                </div>
                <p>
                  Identificar el volumen exacto de personas <strong>No Alfabetas 15+</strong> orienta programas de
                  alfabetización de adultos, mientras que la tasa universitaria mide la concentración de talento técnico
                  y profesional disponible en el territorio.
                </p>
              </div>
            </EduPopover>
          }
        >
          <RadialBarChart
            centerTop={fmtPct(alfa15, 1)}
            centerBottom="ALFA 15+"
            rings={[
              { label: 'Alfabetismo 10+', sub: `${fmtInt(alfa10Si)} personas`, pct: alfa10, natPct: alfa10Nat, color: 'var(--status-ok)' },
              { label: 'Alfabetismo 15+ (UNESCO)', sub: `${fmtInt(alfa15Si)} personas`, pct: alfa15, natPct: alfa15Nat, color: '#0A83B8' },
              { label: 'Título Universitario', sub: `${fmtInt(univSi)} titulados`, pct: univ, natPct: univNat, color: 'var(--accent-ink)' },
            ]}
          />
          <div className="stat-ledger is-kpi no-bottom cols-4 u-mt-8">
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--status-ok)' } as React.CSSProperties}>
              <span className="ledger-lbl"><BookCheck size={12} strokeWidth={2.2} /> Alfabetas 10+</span>
              <span className="ledger-val">{fmtInt(alfa10Si)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--female-color)' } as React.CSSProperties}>
              <span className="ledger-lbl"><BookX size={12} strokeWidth={2.2} /> No Alfabetas 15+</span>
              <span className="ledger-val">{fmtInt(alfa15No)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--accent-ink)' } as React.CSSProperties}>
              <span className="ledger-lbl"><GraduationCap size={12} strokeWidth={2.2} /> Con Título Univ.</span>
              <span className="ledger-val">{fmtInt(univSi)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': '#B56C18' } as React.CSSProperties}>
              <span className="ledger-lbl"><Users size={12} strokeWidth={2.2} /> Sin Título (Eleg.)</span>
              <span className="ledger-val">{fmtInt(univNo)}</span>
            </div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Termómetro de Brecha Educativa"
          description="Posición frente a umbrales internacionales y promedio nacional (|)."
          info={{
            title: 'Bullet Charts Educativos',
            badge: '3 indicadores clave',
            summary: 'Muestra si el territorio supera o queda rezagado respecto al promedio de Venezuela y a los umbrales de referencia.',
            steps: [
              { icon: Gauge, title: 'Alfabetismo 10+ y 15+', text: 'Por encima de 96% se considera territorio altamente alfabetizado (escala 80–100%).' },
              { icon: GraduationCap, title: 'Título Universitario', text: 'Compara la proporción de graduados frente al país (escala 0–100%).' },
            ],
          }}
          allowPrint
          extraTools={
            <EduPopover title={`Lectura de Brecha Educativa · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Gauge size={14} strokeWidth={2.2} />
                  <strong>Contraste frente al promedio nacional</strong>
                </div>
                <p>
                  En {meta.name}, el alfabetismo 15+ se ubica{' '}
                  <mark>{`${gapAlfa15 >= 0 ? '+' : ''}${gapAlfa15.toFixed(1)} pp`}</mark> respecto al promedio nacional
                  (etapa <strong>{alfaStage}</strong>), mientras que la formación universitaria presenta una diferencia de{' '}
                  <mark>{`${gapUniv >= 0 ? '+' : ''}${gapUniv.toFixed(1)} pp`}</mark> (nivel <strong>{univStage}</strong>).
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>Cálculo de la brecha</strong>
                </div>
                <div className="edu-pop-formula">
                  Brecha (pp) = % Territorio − % Nacional
                </div>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Interpretación territorial</strong>
                </div>
                <p>
                  Las brechas positivas en educación superior suelen concentrarse en áreas metropolitanas con oferta
                  universitaria directa, mientras que las brechas negativas en 15+ señalan territorios rurales o
                  fronterizos prioritarios para inversión educativa.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="bullet-list">
            <BulletChart
              title="Alfabetismo 10+"
              value={alfa10 * 100}
              valueFormatted={fmtPct(alfa10)}
              target={alfa10Nat * 100}
              min={80}
              max={100}
              zones={ALFA_ZONES}
              barColor="var(--status-ok)"
              stageBadge={alfa10Stage}
            />
            <BulletChart
              title="Alfabetismo 15+ (UNESCO)"
              value={alfa15 * 100}
              valueFormatted={fmtPct(alfa15)}
              target={alfa15Nat * 100}
              min={80}
              max={100}
              zones={ALFA_ZONES}
              barColor="#0A83B8"
              stageBadge={alfaStage}
            />
            <BulletChart
              title="Título Universitario (Elegibles)"
              value={univ * 100}
              valueFormatted={fmtPct(univ)}
              target={univNat * 100}
              min={0}
              max={100}
              zones={UNIV_ZONES}
              barColor="var(--accent-ink)"
              stageBadge={univStage}
            />
          </div>

          <div className="stat-ledger is-kpi no-bottom cols-3 u-mt-10">
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--status-ok)' } as React.CSSProperties}>
              <span className="ledger-lbl"><BookCheck size={12} strokeWidth={2.2} /> Brecha Alfa 10+</span>
              <span className="ledger-val" style={{ color: Math.abs(gapAlfa10) < 0.05 ? 'var(--ink-primary)' : gapAlfa10 > 0 ? 'var(--status-ok)' : 'var(--female-color)' }}>
                {`${gapAlfa10 >= 0 ? '+' : ''}${gapAlfa10.toFixed(1)} pp`}
              </span>
              <span className="ledger-sub">vs Nac. ({fmtPct(alfa10Nat)})</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': '#0A83B8' } as React.CSSProperties}>
              <span className="ledger-lbl"><BookOpen size={12} strokeWidth={2.2} /> Brecha Alfa 15+</span>
              <span className="ledger-val" style={{ color: Math.abs(gapAlfa15) < 0.05 ? 'var(--ink-primary)' : gapAlfa15 > 0 ? 'var(--status-ok)' : 'var(--female-color)' }}>
                {`${gapAlfa15 >= 0 ? '+' : ''}${gapAlfa15.toFixed(1)} pp`}
              </span>
              <span className="ledger-sub">vs Nac. ({fmtPct(alfa15Nat)})</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--accent-ink)' } as React.CSSProperties}>
              <span className="ledger-lbl"><GraduationCap size={12} strokeWidth={2.2} /> Brecha Univ.</span>
              <span className="ledger-val" style={{ color: Math.abs(gapUniv) < 0.05 ? 'var(--ink-primary)' : gapUniv > 0 ? 'var(--status-ok)' : 'var(--female-color)' }}>
                {`${gapUniv >= 0 ? '+' : ''}${gapUniv.toFixed(1)} pp`}
              </span>
              <span className="ledger-sub">vs Nac. ({fmtPct(univNat)})</span>
            </div>
          </div>
        </ChartPanel>
      </div>

      <div className="edu-bottom-grid">
        <ChartPanel
          title="Nivel Educativo Alcanzado vs Nacional"
          description="Los 8 niveles ordenados por participación frente al promedio nacional (|)."
          info={{
            title: 'Nivel Educativo',
            badge: '8 niveles INE',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Territorio activo', color: 'var(--accent-ink)' },
                { label: 'Marca nacional', color: 'var(--ink-primary)' },
              ],
            },
            summary: 'Distribución ordenada de mayor a menor peso frente a la referencia nacional.',
            steps: [
              { icon: BarChart3, title: 'Leer participación', text: 'Cada barra muestra el % y total de personas en ese nivel.' },
              { icon: Target, title: 'Marca vertical', text: 'Indica el promedio nacional para detectar ventajas o rezagos.' },
              { icon: Tag, title: 'Clasificación INE', text: 'Agrupa los 8 niveles registrados por el Censo Básico 2024.' },
            ],
          }}
          extraTools={
            <EduPopover title={`Lectura de Nivel Educativo · ${meta.name}`} placement="up">
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <BarChart3 size={14} strokeWidth={2.2} />
                  <strong>Nivel predominante</strong>
                </div>
                <p>
                  Sobre <mark>{fmtInt(neTot)} personas</mark> con nivel registrado en {meta.name}, la categoría más
                  frecuente es <strong>{neAll[0]?.label}</strong> con <mark>{fmtPct(neAll[0]?.pct || 0)}</mark> (vs{' '}
                  <mark>{fmtPct(neAll[0]?.natPct || 0)}</mark> nacional), seguida por <strong>{neAll[1]?.label}</strong>{' '}
                  (<mark>{fmtPct(neAll[1]?.pct || 0)}</mark>).
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Tag size={14} strokeWidth={2.2} />
                  <strong>Clasificación censal y lectura</strong>
                </div>
                <p>
                  El Censo Básico 2024 clasifica el nivel educativo en <strong>8 categorías oficiales</strong>. Cada
                  barra muestra la participación porcentual del territorio comparada con la marca vertical del promedio
                  nacional.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="edu-ne-grid">
            {neAll.map((it) => (
              <div key={it.key} className="hbar-item">
                <div className="hbar-head">
                  <span className="hbar-label">{it.label}</span>
                  <span className="hbar-nums">
                    <strong>{fmtPct(it.pct)}</strong> · {fmtCompact(it.val)}{' '}
                    <span className="u-muted-70">(Nac: {fmtPct(it.natPct)})</span>
                  </span>
                </div>
                <div className="bar-track bar-track-md">
                  <div className="bar-fill" style={{ width: `${(it.pct / maxNe) * 100}%` }} />
                  <div className="bar-ref-line" style={{ left: `${(it.natPct / maxNe) * 100}%` }} title={`Promedio nacional: ${fmtPct(it.natPct)}`} />
                </div>
              </div>
            ))}
          </div>
        </ChartPanel>

        <ChartPanel
          className="edu-sc-panel"
          title="Situación Conyugal (15 años y más)"
          description={`Distribución proporcional sobre ${fmtInt(scTot)} personas.`}
          info={{
            title: 'Situación Conyugal',
            badge: 'Pob. 15+',
            summary: `Composición proporcional sobre ${fmtInt(scTot)} personas de 15 años y más.`,
            steps: [
              { icon: PieChart, title: 'Proporciones', text: 'Ordenado de mayor a menor participación según estado civil o unión.' },
              { icon: Tag, title: 'Clasificación INE', text: 'Categorías oficiales de situación conyugal del Censo Básico 2024.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura de Situación Conyugal · ${meta.name}`} placement="up">
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <PieChart size={14} strokeWidth={2.2} />
                  <strong>Composición de la población 15+</strong>
                </div>
                <p>
                  De las <mark>{fmtInt(scTot)} personas</mark> de 15 años y más en {meta.name}, la categoría predominante
                  es <strong>{scSegs[0]?.label}</strong> con <mark>{fmtPct((scSegs[0]?.value || 0) / scTot)}</mark>, y las
                  dos primeras categorías concentran <mark>{fmtPct(top2ScPct)}</mark> del total.
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Utilidad demográfica y social</strong>
                </div>
                <p>
                  La situación conyugal en población de 15+ años es clave para estimar la <strong>formación de nuevos
                  hogares</strong>, demanda futura de vivienda y perfiles de jefatura de hogar.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="donut-wrap u-mb-12">
            <DonutChart segments={scSegs} centerTop={fmtCompact(scTot)} centerBottom="pob. 15+" />
            <div className="donut-legend">
              {scSegs.map((s) => (
                <div key={s.label} className="hbar-head">
                  <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                  <span className="hbar-nums"><strong>{fmtPct(s.value / scTot)}</strong> · {fmtCompact(s.value)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="stat-ledger is-kpi no-bottom cols-3">
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--accent-ink)' } as React.CSSProperties}>
              <span className="ledger-lbl"><Users size={12} strokeWidth={2.2} /> Población 15+</span>
              <span className="ledger-val">{fmtInt(alfa15Si + alfa15No)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': '#0A83B8' } as React.CSSProperties}>
              <span className="ledger-lbl"><Award size={12} strokeWidth={2.2} /> Categoría Líder</span>
              <span className="ledger-val">{fmtPct((scSegs[0]?.value || 0) / scTot)}</span>
            </div>
            <div className="ledger-item" style={{ '--ledger-accent': 'var(--status-ok)' } as React.CSSProperties}>
              <span className="ledger-lbl"><HeartHandshake size={12} strokeWidth={2.2} /> Top 2 Acum.</span>
              <span className="ledger-val">{fmtPct(top2ScPct)}</span>
            </div>
          </div>
        </ChartPanel>
      </div>
    </div>
  );
}
