import './demografia.css';
import { useMemo, useState } from 'react';
import { Baby, Briefcase, Calendar, Clock, Gauge, HeartHandshake, MousePointerClick, Scale, TrendingUp, Users } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { DonutChart } from '../../components/charts/SvgCharts';
import {
  computeDemografia,
  filterRowsByGeo,
  fmtCompact,
  fmtDec,
  fmtInt,
  fmtPct,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable } from '../../hooks/useCensusQueries';
import { AGE_LABELS } from '../../services/data/types';
import { useGeoParams } from '../../hooks/useGeoParams';

export default function DemografiaPage() {
  const { geo } = useGeoParams();
  const [mode, setMode] = useState<'pct' | 'abs'>('pct');
  const qDem = useCensusTable('demografia');

  const { A, NAT } = useMemo(() => {
    const rows = qDem.data || [];
    const nat = computeDemografia(sumColumns(rows));
    const cur = computeDemografia(sumColumns(filterRowsByGeo(rows, geo)));
    return { A: cur, NAT: nat };
  }, [qDem.data, geo]);

  if (qDem.isLoading) return <PageLoading />;
  if (qDem.error) return <PageError message={(qDem.error as Error).message} onRetry={() => qDem.refetch()} />;

  const isPct = mode === 'pct';
  const valsH = A.edadH.map((v) => (isPct ? (v / (A.total || 1)) * 100 : v));
  const valsM = A.edadM.map((v) => (isPct ? (v / (A.total || 1)) * 100 : v));
  const natH = NAT.edadH.map((v) => (v / (NAT.total || 1)) * 100);
  const natM = NAT.edadM.map((v) => (v / (NAT.total || 1)) * 100);

  const maxVal = Math.max(...valsH, ...valsM, ...(isPct ? [...natH, ...natM] : [0]), 1);
  const svgW = 700;
  const rowH = 24;
  const topPad = 24;
  const leftCenter = 314;
  const rightCenter = 386;
  const maxBarW = 245;
  const svgH = topPad + 18 * rowH + 16;

  const refPtsH: string[] = [];
  const refPtsM: string[] = [];
  for (let i = 17; i >= 0; i--) {
    const y = topPad + (17 - i) * rowH + (rowH - 4) / 2;
    refPtsH.push(`${leftCenter - (natH[i] / maxVal) * maxBarW},${y}`);
    refPtsM.push(`${rightCenter + (natM[i] / maxVal) * maxBarW},${y}`);
  }

  return (
    <div className="grid-asymmetric">
      <ChartPanel
        title="Pirámide de Población por Edad y Sexo"
        description="18 grupos quinquenales (0–4 hasta 85+ años) · Pasa el cursor sobre cada barra."
        info={{
          title: 'Guía de la pirámide',
          badge: `Modo: ${isPct ? 'Porcentaje (%)' : 'Absolutos'}`,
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
            { icon: Users, title: 'Comparar sexos', text: 'Izquierda muestra hombres; derecha muestra mujeres por quinquenio.' },
            { icon: TrendingUp, title: 'Leer la silueta', text: 'Base ancha = alta natalidad; centro ancho = bono demográfico.' },
            { icon: MousePointerClick, title: 'Inspeccionar barras', text: 'Pasa el cursor sobre cualquier barra para ver cifras exactas.' },
          ],
        }}
        allowSvgExport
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
        <div className="pyramid-legend">
          <span className="legend-dot">
            <span className="swatch swatch-male" /> Hombres ({fmtPct(A.hombres / (A.total || 1))})
          </span>
          <span className="legend-dot">
            <span className="swatch swatch-female" /> Mujeres ({fmtPct(A.mujeres / (A.total || 1))})
          </span>
          {isPct && (
            <span className="legend-dot">
              <span className="swatch-dashed" /> Promedio Nacional
            </span>
          )}
        </div>

        <svg className="pyramid-svg" viewBox={`0 0 ${svgW} ${svgH}`}>
          <text x={leftCenter - 8} y="14" textAnchor="end" fontSize="11" fontWeight="800" fill="var(--male-color)">
            HOMBRES
          </text>
          <text x="350" y="14" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--ink-tertiary)">
            EDAD
          </text>
          <text x={rightCenter + 8} y="14" textAnchor="start" fontSize="11" fontWeight="800" fill="var(--female-color)">
            MUJERES
          </text>
          {Array.from({ length: 18 }, (_, idx) => 17 - idx).map((i) => {
            const y = topPad + (17 - i) * rowH;
            const wH = (valsH[i] / maxVal) * maxBarW;
            const wM = (valsM[i] / maxVal) * maxBarW;
            const lblH = isPct ? `${valsH[i].toFixed(1)}%` : fmtCompact(A.edadH[i]);
            const lblM = isPct ? `${valsM[i].toFixed(1)}%` : fmtCompact(A.edadM[i]);
            return (
              <g key={AGE_LABELS[i]}>
                <text x={leftCenter - wH - 6} y={y + 12} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fontWeight="500" fill="var(--ink-secondary)">
                  {lblH}
                </text>
                <rect className="pyr-bar" x={leftCenter - wH} y={y} width={wH} height={rowH - 4} rx="2.5" fill="var(--male-color)">
                  <title>{`Hombres ${AGE_LABELS[i]}: ${fmtInt(A.edadH[i])} (${fmtPct(A.edadH[i] / (A.total || 1))})`}</title>
                </rect>
                <text x="350" y={y + 12.5} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11" fill="var(--ink-secondary)">
                  {AGE_LABELS[i]}
                </text>
                <rect className="pyr-bar" x={rightCenter} y={y} width={wM} height={rowH - 4} rx="2.5" fill="var(--female-color)">
                  <title>{`Mujeres ${AGE_LABELS[i]}: ${fmtInt(A.edadM[i])} (${fmtPct(A.edadM[i] / (A.total || 1))})`}</title>
                </rect>
                <text x={rightCenter + wM + 6} y={y + 12} textAnchor="start" fontFamily="IBM Plex Mono" fontSize="9.5" fontWeight="500" fill="var(--ink-secondary)">
                  {lblM}
                </text>
              </g>
            );
          })}
          {isPct && (
            <>
              <polyline fill="none" stroke="var(--ink-primary)" strokeWidth="1.6" strokeDasharray="4 3" points={refPtsH.join(' ')} />
              <polyline fill="none" stroke="var(--ink-primary)" strokeWidth="1.6" strokeDasharray="4 3" points={refPtsM.join(' ')} />
            </>
          )}
        </svg>

        <div className="stat-ledger no-bottom cols-4 u-mt-10">
          <div className="ledger-item"><span className="ledger-lbl">Total Población</span><span className="ledger-val">{fmtInt(A.total)}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Grupo Modal</span><span className="ledger-val">{AGE_LABELS[A.modalIdx]} años</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Jóvenes (0–14)</span><span className="ledger-val">{fmtPct(A.pctJovenes)}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Adulto Mayor (65+)</span><span className="ledger-val">{fmtPct(A.pctMayores)}</span></div>
        </div>
      </ChartPanel>

      <div className="stack dem-right-stack">
        <ChartPanel
          title="Composición por Sexo"
          description="Relación hombres / mujeres en el territorio."
          info={{
            title: 'Composición por Sexo',
            badge: `Base: ${fmtCompact(A.total)}`,
            visual: {
              kind: 'legend',
              items: [
                { label: 'Hombres', color: 'var(--male-color)' },
                { label: 'Mujeres', color: 'var(--female-color)' },
              ],
            },
            summary: 'Resume el equilibrio entre hombres y mujeres junto con la edad mediana y dependencia.',
            steps: [
              { icon: Scale, title: 'Masculinidad', text: 'Valores > 100 indican mayoría masculina; < 100 mayoría femenina.' },
              { icon: Calendar, title: 'Edad Mediana', text: 'Edad que divide a la población en dos mitades iguales.' },
            ],
            formula: {
              label: 'Índice de Masculinidad',
              expr: '(Hombres ÷ Mujeres) × 100',
            },
          }}
          allowSvgExport
        >
          <div className="donut-wrap">
            <DonutChart
              segments={[
                { label: 'Hombres', value: A.hombres, color: 'var(--male-color)' },
                { label: 'Mujeres', value: A.mujeres, color: 'var(--female-color)' },
              ]}
              centerTop={fmtDec(A.indiceMasculinidad, 1)}
              centerBottom="H / 100 M"
            />
            <div className="donut-legend">
              <div className="hbar-head">
                <span><span className="swatch swatch-male" /> Hombres</span>
                <span className="hbar-nums">{fmtInt(A.hombres)} ({fmtPct(A.hombres / (A.total || 1))})</span>
              </div>
              <div className="hbar-head">
                <span><span className="swatch swatch-female" /> Mujeres</span>
                <span className="hbar-nums">{fmtInt(A.mujeres)} ({fmtPct(A.mujeres / (A.total || 1))})</span>
              </div>
              <div className="stat-ledger no-bottom u-mt-6">
                <div className="ledger-item"><span className="ledger-lbl">Edad Mediana</span><span className="ledger-val">{fmtDec(A.edadMediana, 1)} años</span></div>
                <div className="ledger-item"><span className="ledger-lbl">Dependencia</span><span className="ledger-val">{fmtDec(A.razonDependencia, 1)}</span></div>
              </div>
            </div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Grandes Grupos Etarios"
          description="Estructura joven, activa y adulto mayor."
          info={{
            title: 'Grandes Grupos Etarios',
            badge: '3 bloques',
            visual: {
              kind: 'legend',
              items: [
                { label: '0–14 años', color: '#397DC2' },
                { label: '15–64 años', color: 'var(--male-color)' },
                { label: '65+ años', color: 'var(--female-color)' },
              ],
            },
            summary: 'Agrupa los 18 quinquenios en tres grandes etapas funcionales de la vida.',
            steps: [
              { icon: Baby, title: 'Infancia (0–14)', text: 'Demanda escolar, pediátrica y recreativa.' },
              { icon: Briefcase, title: 'Edad activa (15–64)', text: 'Fuerza potencial de trabajo y producción.' },
              { icon: HeartHandshake, title: 'Adulto mayor (65+)', text: 'Población en etapa de retiro y cuidados.' },
            ],
          }}
        >
          <div className="stacked-bar u-mb-12">
            <div className="stacked-seg" style={{ width: `${A.pctJovenes * 100}%`, background: '#397DC2' }} title={`0–14 años: ${fmtPct(A.pctJovenes)}`} />
            <div className="stacked-seg" style={{ width: `${A.pctAdultos * 100}%`, background: 'var(--male-color)' }} title={`15–64 años: ${fmtPct(A.pctAdultos)}`} />
            <div className="stacked-seg" style={{ width: `${A.pctMayores * 100}%`, background: 'var(--female-color)' }} title={`65+ años: ${fmtPct(A.pctMayores)}`} />
          </div>
          <div className="hbar-list">
            <div className="hbar-head"><span><span className="swatch swatch-youth" /> <strong>0–14 años</strong> (Infancia)</span><span className="hbar-nums">{fmtPct(A.pctJovenes)}</span></div>
            <div className="hbar-head"><span><span className="swatch swatch-male" /> <strong>15–64 años</strong> (Edad activa)</span><span className="hbar-nums">{fmtPct(A.pctAdultos)}</span></div>
            <div className="hbar-head"><span><span className="swatch swatch-female" /> <strong>65 y más</strong> (Adulto mayor)</span><span className="hbar-nums">{fmtPct(A.pctMayores)}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Indicadores Demográficos Avanzados"
          description="Índices derivados de la estructura por edad y sexo."
          info={{
            title: 'Indicadores Avanzados',
            badge: '4 índices',
            summary: 'Índices estadísticos derivados directamente de los 18 grupos quinquenales.',
            steps: [
              { icon: Clock, title: 'Envejecimiento', text: 'Adultos mayores (65+) por cada 100 niños menores de 15 años.' },
              { icon: Gauge, title: 'Dependencia', text: 'Carga potencial de jóvenes y mayores sobre la población 15–64.' },
              { icon: Users, title: 'Masculinidad por etapa', text: 'La línea vertical marca la paridad exacta (100 H / 100 M).' },
            ],
            formula: {
              label: 'Razón de Dependencia',
              expr: '[(Pob. 0–14 + Pob. 65+) ÷ Pob. 15–64] × 100',
            },
          }}
        >
          <div className="stat-ledger no-top cols-4">
            <div className="ledger-item" title="Adultos mayores (65+) por cada 100 menores de 15 años">
              <span className="ledger-lbl">Envejecimiento</span>
              <span className="ledger-val">{fmtDec(A.indiceEnvejecimiento, 1)}</span>
              <span className="ledger-sub">65+ / 100 (0–14)</span>
            </div>
            <div className="ledger-item" title="Mujeres entre 15 y 49 años sobre el total femenino">
              <span className="ledger-lbl">Edad Fértil</span>
              <span className="ledger-val">{fmtPct(A.pctMujeresFertiles)}</span>
              <span className="ledger-sub">{fmtInt(A.mujeresFertiles)}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Dep. Juvenil</span>
              <span className="ledger-val">{fmtDec(A.depJuvenil, 1)}</span>
              <span className="ledger-sub">0–14 / 15–64</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Dep. Vejez</span>
              <span className="ledger-val">{fmtDec(A.depVejez, 1)}</span>
              <span className="ledger-sub">65+ / 15–64</span>
            </div>
          </div>
          <div className="hbar-list">
            <div className="hbar-head u-mb-2">
              <span className="ledger-lbl">Índice de Masculinidad por Etapa (H / 100 M)</span>
            </div>
            {[
              { lbl: '0–14 años', v: A.imJovenes, c: '#397DC2' },
              { lbl: '15–64 años', v: A.imAdultos, c: 'var(--male-color)' },
              { lbl: '65 y más', v: A.imMayores, c: 'var(--female-color)' },
            ].map((row) => (
              <div key={row.lbl} className="hbar-item">
                <div className="hbar-head">
                  <span className="hbar-label">{row.lbl}</span>
                  <span className="hbar-nums"><strong>{fmtDec(row.v, 1)}</strong> H / 100 M</span>
                </div>
                <div className="bar-track bar-track-sm">
                  <div className="bar-fill" style={{ width: `${Math.min(100, (row.v / 120) * 100)}%`, background: row.c }} />
                  <div className="bar-ref-line" style={{ left: `${(100 / 120) * 100}%` }} title="Paridad 100 H / 100 M" />
                </div>
              </div>
            ))}
          </div>
        </ChartPanel>
      </div>
    </div>
  );
}
