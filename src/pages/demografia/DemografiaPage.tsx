import './demografia.css';
import { useMemo, useState } from 'react';
import { Calculator, Clock, Gauge, GraduationCap, MousePointerClick, Scale, TrendingUp, Users } from 'lucide-react';
import { BulletChart, DumbbellChart } from '../../components/charts/AdvancedCharts';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import { useCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';
import {
  computeDemografia,
  filterRowsByGeo,
  fmtDec,
  fmtInt,
  fmtPct,
  getTerritoryMeta,
  sumColumns,
} from '../../services/data/aggregator';
import { AGE_LABELS } from '../../services/data/types';
import { PopulationPyramid } from './components/PopulationPyramid';
import { buildDemografiaInsights } from './logic/demografiaInsights';

const AGING_ZONES = [
  { upTo: 30, label: 'Joven (<30)', opacity: 0.08 },
  { upTo: 60, label: 'Transición (30–60)', opacity: 0.15 },
  { upTo: 100, label: 'Envejecida (60+)', opacity: 0.24 },
] as const;

const DEP_ZONES = [
  { upTo: 50, label: 'Baja (<50)', opacity: 0.08 },
  { upTo: 65, label: 'Moderada (50–65)', opacity: 0.15 },
  { upTo: 100, label: 'Alta (65+)', opacity: 0.24 },
] as const;

export default function DemografiaPage() {
  const { geo } = useGeoParams();
  const [mode, setMode] = useState<'pct' | 'abs'>('pct');

  const qDem = useCensusTable('demografia');
  const qTer = useCensusTable('territorio');

  const computed = useMemo(() => {
    const rows = qDem.data || [];
    const terRows = qTer.data || [];
    if (!rows.length) return null;
    const nat = computeDemografia(sumColumns(rows));
    const cur = computeDemografia(sumColumns(filterRowsByGeo(rows, geo)));
    const meta = getTerritoryMeta(terRows.length ? terRows : rows, geo);
    const insights = buildDemografiaInsights(cur, nat, meta.name, !geo.ent);
    return { cur, nat, meta, insights };
  }, [qDem.data, qTer.data, geo]);

  if (qDem.isLoading) return <PageLoading />;
  if (qDem.error) return <PageError message={(qDem.error as Error).message} onRetry={() => qDem.refetch()} />;
  if (!computed) return null;

  const { cur, nat, meta, insights } = computed;
  const isPct = mode === 'pct';

  return (
    <div className="grid-asymmetric dem-grid">
      <ChartPanel
        title="Pirámide de Población por Edad y Sexo"
        description="18 grupos quinquenales agrupados en 3 etapas vitales · Pasa el cursor sobre cada barra."
        info={{
          title: 'Guía de la pirámide',
          badge: insights.shapeLabel,
          visual: {
            kind: 'legend',
            items: [
              { label: 'Hombres', color: 'var(--male-color)' },
              { label: 'Mujeres', color: 'var(--female-color)' },
              { label: 'Perfil Nacional', color: 'var(--ink-primary)', dashed: true },
            ],
          },
          summary: isPct
            ? 'Cada barra muestra el peso porcentual del grupo etario comparado contra la línea nacional.'
            : 'Muestra la cantidad exacta de personas por grupo de edad y sexo en el territorio.',
          steps: [
            { icon: Users, title: 'Leer las 3 bandas', text: 'Infancia (0–14), Edad Activa / Bono (15–64) y Adulto Mayor (65+).' },
            { icon: TrendingUp, title: 'Grupo modal', text: 'El quinquenio resaltado en azul en el centro es el más numeroso.' },
            { icon: MousePointerClick, title: 'Inspeccionar barras', text: 'Pasa el cursor sobre cualquier barra para ver cifras exactas.' },
          ],
        }}
        allowSvgExport
        extraTools={
          <EduPopover title={`Lectura Demográfica · ${meta.name}`}>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <TrendingUp size={14} strokeWidth={2.2} />
                <strong>Diagnóstico actual</strong>
              </div>
              <p>
                El <mark>{fmtPct(cur.pctAdultos)}</mark> de la población se encuentra en{' '}
                <strong>edad productiva (15–64 años)</strong>, lo que representa{' '}
                <mark>{fmtDec(insights.supportRatio, 2)} personas activas</mark> por cada dependiente (0–14 o 65+).
                La <strong>edad mediana</strong> es de <mark>{fmtDec(cur.edadMediana, 1)} años</mark> y el grupo
                quinquenal más numeroso es <mark>{AGE_LABELS[cur.modalIdx]} años</mark>.
              </p>
            </div>

            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Calculator size={14} strokeWidth={2.2} />
                <strong>¿Cómo se construye esta pirámide?</strong>
              </div>
              <p>
                Se clasifica la población residente en <strong>18 cohortes quinquenales</strong> (de{' '}
                <code>0–4</code> hasta <code>85+</code> años) separadas por sexo: <strong>hombres a la izquierda</strong>{' '}
                y <strong>mujeres a la derecha</strong>. En modo porcentaje, cada barra se obtiene con:
              </p>
              <div className="edu-pop-formula">
                (Población del grupo y sexo ÷ Población total) × 100
              </div>
            </div>

            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <GraduationCap size={14} strokeWidth={2.2} />
                <strong>Uso académico y en planificación pública</strong>
              </div>
              <ul className="edu-pop-list">
                <li>
                  <strong>Base (0–14 · {fmtPct(cur.pctJovenes)}):</strong> orienta la demanda de matrícula escolar,
                  pediatría y espacios recreativos.
                </li>
                <li>
                  <strong>Cuerpo (15–64 · {fmtPct(cur.pctAdultos)}):</strong> mide la fuerza laboral potencial y la
                  ventana de <em>bono demográfico</em>.
                </li>
                <li>
                  <strong>Cúspide (65+ · {fmtPct(cur.pctMayores)}):</strong> proyecta necesidades de seguridad social,
                  pensiones y atención geriátrica.
                </li>
              </ul>
            </div>
          </EduPopover>
        }
        headerRight={
          <div className="segmented">
            <button type="button" className={isPct ? 'active' : ''} onClick={() => setMode('pct')}>
              Porcentaje (%)
            </button>
            <button type="button" className={!isPct ? 'active' : ''} onClick={() => setMode('abs')}>
              Absolutos
            </button>
          </div>
        }
      >
        <PopulationPyramid cur={cur} nat={nat} mode={mode} isNational={!geo.ent} />

        <div className="stat-ledger no-bottom cols-4 u-mt-8">
          <div className="ledger-item">
            <span className="ledger-lbl">Edad Mediana</span>
            <span className="ledger-val">{fmtDec(cur.edadMediana, 1)} años</span>
          </div>
          <div className="ledger-item">
            <span className="ledger-lbl">Grupo Modal</span>
            <span className="ledger-val">{AGE_LABELS[cur.modalIdx]} años</span>
          </div>
          <div className="ledger-item">
            <span className="ledger-lbl">Masculinidad</span>
            <span className="ledger-val">{fmtDec(cur.indiceMasculinidad, 1)} <small>H/100M</small></span>
          </div>
          <div className="ledger-item" title="Mujeres entre 15 y 49 años sobre el total femenino">
            <span className="ledger-lbl">Mujeres 15–49</span>
            <span className="ledger-val">{fmtPct(cur.pctMujeresFertiles)}</span>
          </div>
        </div>
      </ChartPanel>

      <div className="stack dem-right-stack">
        <ChartPanel
          title="Termómetro Demográfico"
          description="Posición frente a umbrales internacionales y promedio nacional (|)."
          info={{
            title: 'Bullet Charts Demográficos',
            badge: '2 índices clave',
            summary: 'Las zonas grises de fondo marcan umbrales demográficos; la línea vertical indica el promedio nacional.',
            steps: [
              { icon: Clock, title: 'Envejecimiento', text: 'Adultos mayores (65+) por cada 100 niños (0–14).' },
              { icon: Gauge, title: 'Razón de Dependencia', text: 'Personas en edades dependientes por cada 100 en edad productiva (15–64).' },
            ],
            formula: {
              label: 'Relación de Soporte',
              expr: `1 dependiente por cada ${fmtDec(insights.supportRatio, 2)} personas activas`,
            },
          }}
          allowPrint
          extraTools={
            <EduPopover title={`Lectura del Termómetro · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Gauge size={14} strokeWidth={2.2} />
                  <strong>Diagnóstico de presión demográfica</strong>
                </div>
                <p>
                  En {meta.name} hay <mark>{fmtDec(cur.indiceEnvejecimiento, 1)} adultos mayores</mark> por cada 100
                  niños y jóvenes (etapa <strong>{insights.agingStage}</strong>) y una razón de dependencia de{' '}
                  <mark>{fmtDec(cur.razonDependencia, 1)}%</mark> (<mark>{fmtDec(cur.depJuvenil, 1)}%</mark> juvenil y{' '}
                  <mark>{fmtDec(cur.depVejez, 1)}%</mark> de vejez), lo que equivale a{' '}
                  <mark>{fmtDec(insights.supportRatio, 2)} personas activas</mark> por cada dependiente.
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>Fórmulas de cálculo</strong>
                </div>
                <div className="edu-pop-formula">
                  Envejecimiento = (Pob. 65+ ÷ Pob. 0–14) × 100
                </div>
                <div className="edu-pop-formula">
                  Dependencia = ((Pob. 0–14 + Pob. 65+) ÷ Pob. 15–64) × 100
                </div>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Umbrales internacionales y planificación</strong>
                </div>
                <p>
                  Una dependencia inferior a <strong>60%</strong> indica ventana favorable para el ahorro y la inversión
                  productiva; cuando el envejecimiento supera <strong>60 adultos mayores por cada 100 menores</strong>,
                  crece la prioridad de financiamiento previsional y salud crónica.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="bullet-list">
            <BulletChart
              title="Índice de Envejecimiento"
              value={cur.indiceEnvejecimiento}
              valueFormatted={`${fmtDec(cur.indiceEnvejecimiento, 1)} /100`}
              target={nat.indiceEnvejecimiento}
              max={100}
              zones={AGING_ZONES}
              barColor="var(--female-color)"
              stageBadge={insights.agingStage}
            />
            <BulletChart
              title="Razón de Dependencia Total"
              value={cur.razonDependencia}
              valueFormatted={`${fmtDec(cur.razonDependencia, 1)}%`}
              target={nat.razonDependencia}
              max={100}
              zones={DEP_ZONES}
              barColor="var(--accent-ink)"
              stageBadge={insights.depStage}
            />
          </div>

          <div className="stat-ledger no-bottom cols-3 u-mt-10">
            <div className="ledger-item">
              <span className="ledger-lbl">Dep. Juvenil</span>
              <span className="ledger-val">{fmtDec(cur.depJuvenil, 1)}%</span>
              <span className="ledger-sub">0–14 / 15–64</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Dep. Vejez</span>
              <span className="ledger-val">{fmtDec(cur.depVejez, 1)}%</span>
              <span className="ledger-sub">65+ / 15–64</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Soporte Activo</span>
              <span className="ledger-val">{fmtDec(insights.supportRatio, 2)}×</span>
              <span className="ledger-sub">activos / dep.</span>
            </div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Equilibrio por Sexo en el Ciclo Vital"
          description="Brecha Hombres vs Mujeres en 6 etapas vitales (puntos porcentuales)."
          info={{
            title: 'Dumbbell Plot por Ciclo Vital',
            badge: '6 etapas',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Hombres (%)', color: 'var(--male-color)' },
                { label: 'Mujeres (%)', color: 'var(--female-color)' },
                { label: 'Paridad 50%', color: 'var(--ink-secondary)', dashed: true },
              ],
            },
            summary: 'Muestra en qué etapa de la vida se invierte la mayoría masculina a femenina.',
            steps: [
              { icon: Scale, title: 'Leer la distancia', text: 'Cuanto más separados los puntos, mayor es la brecha de género en esa etapa.' },
              { icon: Users, title: 'Longevidad femenina', text: 'En 65+ suele abrirse la brecha hacia la derecha (mayor esperanza de vida femenina).' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura de Equilibrio por Sexo · ${meta.name}`} placement="up">
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Scale size={14} strokeWidth={2.2} />
                  <strong>Diagnóstico por ciclo vital</strong>
                </div>
                <p>
                  {meta.name} registra un índice de masculinidad de <mark>{fmtDec(cur.indiceMasculinidad, 1)} H/100M</mark>,
                  con una brecha neta de <mark>+{fmtInt(Math.abs(cur.mujeres - cur.hombres))}</mark>{' '}
                  {cur.mujeres >= cur.hombres ? 'mujeres' : 'hombres'} en el total territorial.{' '}
                  {(() => {
                    const flip = insights.lifeStageDumbbell.find((r) => r.bVal > r.aVal);
                    const senior = insights.lifeStageDumbbell[insights.lifeStageDumbbell.length - 1];
                    return flip
                      ? <>El cruce hacia mayoría femenina ocurre en <strong>{flip.label} ({flip.sub})</strong> y alcanza su mayor amplitud en <strong>{senior.label}</strong> con <mark>{senior.bVal.toFixed(1)}%</mark> mujeres frente a <mark>{senior.aVal.toFixed(1)}%</mark> hombres.</>
                      : <>La población masculina se mantiene mayoritaria a lo largo de todas las etapas vitales del territorio.</>;
                  })()}
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>¿Cómo se calcula cada etapa?</strong>
                </div>
                <p>
                  Se agrupan los 18 quinquenios en <strong>6 etapas vitales</strong> y se compara el peso porcentual de
                  hombres y mujeres respecto al total de cada etapa, tomando <code>50%</code> como eje de paridad:
                </p>
                <div className="edu-pop-formula">
                  Brecha (pp) = % Hombres en etapa − % Mujeres en etapa
                </div>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Interpretación demográfica</strong>
                </div>
                <p>
                  En infancia suele observarse una ligera mayoría masculina por razón biológica al nacer (~105 varones por
                  cada 100 niñas), mientras que a partir de la adultez y especialmente en <strong>65+</strong> se impone
                  la mayor esperanza de vida femenina (<em>feminización de la vejez</em>).
                </p>
              </div>
            </EduPopover>
          }
        >
          <DumbbellChart
            rows={insights.lifeStageDumbbell}
            min={42}
            max={58}
            aLabel="Hombres"
            bLabel="Mujeres"
            refLine={50}
            refLabel="Paridad 50%"
          />
          <div className="stat-ledger no-bottom cols-3 u-mt-6">
            <div className="ledger-item">
              <span className="ledger-lbl">Total Hombres</span>
              <span className="ledger-val">{fmtInt(cur.hombres)}</span>
              <span className="ledger-sub">{fmtPct(cur.hombres / (cur.total || 1))} del total</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Total Mujeres</span>
              <span className="ledger-val">{fmtInt(cur.mujeres)}</span>
              <span className="ledger-sub">{fmtPct(cur.mujeres / (cur.total || 1))} del total</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Brecha Neta</span>
              <span
                className="ledger-val"
                style={{ color: cur.mujeres >= cur.hombres ? 'var(--female-color)' : 'var(--male-color)' }}
              >
                +{fmtInt(Math.abs(cur.mujeres - cur.hombres))}
              </span>
              <span className="ledger-sub">
                {cur.mujeres >= cur.hombres ? 'mujeres más' : 'hombres más'}
              </span>
            </div>
          </div>
        </ChartPanel>
      </div>
    </div>
  );
}
