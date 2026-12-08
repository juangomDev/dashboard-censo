import { memo, useMemo, useState } from 'react';
import { Calculator, Columns3, Layers, Scale, TrendingUp, Users } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import { EduPopover } from '../../../components/charts/EduPopover';
import {
  CompactPyramidChart,
  LayeredDiffPyramidChart,
  type LayeredPyramidSeries,
} from '../../../components/charts/IntercensalCharts';
import type { CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { computeDemografia, filterRowsByGeo, sumColumns, type DemografiaStats } from '../../../services/data/aggregator';
import { AGE_LABELS, type GeoFilter, type GeoRowBase } from '../../../services/data/types';

const EMPTY: readonly GeoRowBase[] = [];
const YEAR_COLORS = ['var(--series-3)', 'var(--series-2)', 'var(--series-0)', 'var(--series-4)'] as const;

interface PiramideTabProps {
  geo: GeoFilter;
  territoryName: string;
  allYears: readonly CensusYear[];
  yearA: CensusYear;
  yearB: CensusYear;
}

export const PiramideTab = memo(function PiramideTab({
  geo,
  territoryName,
  allYears,
  yearA,
  yearB,
}: PiramideTabProps) {
  const [pyrLayout, setPyrLayout] = useState<'lado' | 'solapada'>('lado');
  const [solapadaMode, setSolapadaMode] = useState<'pct' | 'abs'>('pct');
  const [cardModeByYear, setCardModeByYear] = useState<Record<CensusYear, 'pct' | 'abs'>>({});

  const qDem = useMultiCensusTable('demografia', allYears, true);

  const { demByYear, sharedPctMax, layeredSeries, cohortShifts } = useMemo(() => {
    const byYear: Record<CensusYear, DemografiaStats | null> = {};
    for (const y of allYears) {
      const rows = qDem.dataByYear[y] || EMPTY;
      if (rows.length === 0) {
        byYear[y] = null;
      } else {
        const d = computeDemografia(sumColumns(filterRowsByGeo(rows, geo)));
        byYear[y] = d.total > 0 ? d : null;
      }
    }

    let maxPctRaw = 1;
    for (const y of allYears) {
      const d = byYear[y];
      if (!d) continue;
      for (let i = 0; i < 18; i++) {
        const h = (d.edadH[i] / (d.total || 1)) * 100;
        const m = (d.edadM[i] / (d.total || 1)) * 100;
        if (h > maxPctRaw) maxPctRaw = h;
        if (m > maxPctRaw) maxPctRaw = m;
      }
    }
    const pctAxisMax = Math.max(2, Math.ceil(maxPctRaw));

    const series: LayeredPyramidSeries[] = [];
    allYears.forEach((y, idx) => {
      const d = byYear[y];
      if (d) {
        series.push({ year: y, dem: d, color: YEAR_COLORS[idx % YEAR_COLORS.length] });
      }
    });

    const dA = byYear[yearA];
    const dB = byYear[yearB];
    const shifts =
      dA && dB
        ? AGE_LABELS.map((label, i) => {
            const pA = ((dA.edadH[i] + dA.edadM[i]) / (dA.total || 1)) * 100;
            const pB = ((dB.edadH[i] + dB.edadM[i]) / (dB.total || 1)) * 100;
            return { label, pA, pB, diff: pB - pA };
          })
        : [];

    return { demByYear: byYear, sharedPctMax: pctAxisMax, layeredSeries: series, cohortShifts: shifts };
  }, [allYears, qDem.dataByYear, geo, yearA, yearB]);

  const topGrow = useMemo(() => [...cohortShifts].sort((a, b) => b.diff - a.diff).slice(0, 4), [cohortShifts]);
  const topShrink = useMemo(() => [...cohortShifts].sort((a, b) => a.diff - b.diff).slice(0, 4), [cohortShifts]);
  const maxShiftAbs = useMemo(
    () => Math.max(1, ...topGrow.map((c) => Math.abs(c.diff)), ...topShrink.map((c) => Math.abs(c.diff))),
    [topGrow, topShrink]
  );

  const demA = demByYear[yearA];
  const demB = demByYear[yearB];

  const setCardMode = (y: CensusYear, mode: 'pct' | 'abs') => {
    setCardModeByYear((prev) => ({ ...prev, [y]: mode }));
  };

  if (pyrLayout === 'lado') {
    return (
      <div className="grid-3 grid-stretch">
        {allYears.map((y, idx) => {
          const d = demByYear[y];
          const mode = cardModeByYear[y] ?? 'pct';
          return (
            <ChartPanel
              key={y}
              title={`Censo ${y}`}
              allowSvgExport
              headerRight={
                <div className="ic-pyr-card-tools">
                  {idx === 0 && (
                    <button
                      type="button"
                      className="btn-pyr-xs"
                      onClick={() => setPyrLayout('solapada')}
                      title="Superponer las pirámides en un solo gráfico"
                    >
                      <Layers size={11} /> Solapar
                    </button>
                  )}
                  <div className="segmented is-compact" role="tablist" aria-label={`Escala Censo ${y}`}>
                    <button type="button" className={mode === 'pct' ? 'active' : ''} onClick={() => setCardMode(y, 'pct')}>
                      %
                    </button>
                    <button type="button" className={mode === 'abs' ? 'active' : ''} onClick={() => setCardMode(y, 'abs')}>
                      Abs
                    </button>
                  </div>
                </div>
              }
              info={{
                title: `Pirámide ${y} · ${territoryName}`,
                badge: mode === 'pct' ? 'Escala % compartida' : 'Valores absolutos',
                summary:
                  mode === 'pct'
                    ? 'Comparte el mismo eje horizontal (%) con los otros censos para comparar directamente la evolución de cada cohorte.'
                    : 'Muestra la población absoluta residente por grupo quinquenal y sexo.',
                steps: [
                  { icon: Users, title: 'Escala independiente', text: 'Alterna entre % y Abs en cada pirámide por separado.' },
                  { icon: Layers, title: 'Solapar', text: 'Usa el botón "Solapar" en el primer panel para ver los 3 censos superpuestos.' },
                ],
              }}
            >
              {qDem.isAnyLoading && !d ? (
                <span className="sync-pill">Sincronizando {y}…</span>
              ) : (
                <CompactPyramidChart
                  dem={d}
                  yearLabel={`Censo ${y}`}
                  mode={mode}
                  sharedAxisMax={mode === 'pct' ? sharedPctMax : undefined}
                />
              )}
            </ChartPanel>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid-asymmetric grid-stretch">
      <ChartPanel
        title={`Pirámide Solapada (${allYears.join(' → ')}) · ${territoryName}`}
        allowSvgExport
        headerRight={
          <div className="ic-pyr-card-tools">
            <button
              type="button"
              className="btn-pyr-xs"
              onClick={() => setPyrLayout('lado')}
              title="Ver las 3 pirámides una al lado de la otra"
            >
              <Columns3 size={11} /> {allYears.length} en línea
            </button>
            <div className="segmented is-compact" role="tablist" aria-label="Escala de pirámide solapada">
              <button type="button" className={solapadaMode === 'pct' ? 'active' : ''} onClick={() => setSolapadaMode('pct')}>
                %
              </button>
              <button type="button" className={solapadaMode === 'abs' ? 'active' : ''} onClick={() => setSolapadaMode('abs')}>
                Abs
              </button>
            </div>
          </div>
        }
        info={{
          title: 'Pirámide Solapada',
          badge: allYears.join(' → '),
          visual: {
            kind: 'legend',
            items: layeredSeries.map((s) => ({ label: `Censo ${s.year}`, color: s.color })),
          },
          summary: 'Superpone las 3 pirámides en orden cronológico fijo (2001 al fondo, 2011 en medio y 2024 arriba) con el valor actual al final de cada barra.',
          steps: [
            { icon: Layers, title: 'Orden de capas', text: '2024 siempre aparece al frente; 2011 y 2001 sobresalen cuando tuvieron mayor peso en esa edad.' },
            { icon: Scale, title: 'Detalle exacto', text: 'Pasa el cursor sobre cualquier barra para leer las cifras exactas de todos los censos.' },
          ],
        }}
        extraTools={
          <EduPopover title="Cómo leer la pirámide solapada">
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Calculator size={14} strokeWidth={2.2} />
                <strong>Capas cronológicas</strong>
              </div>
              <p>
                Se dibuja primero <strong>2001</strong>, encima <strong>2011</strong> y arriba del todo <strong>2024</strong>.
                Al final de cada barra se muestra la cifra de 2024; al pasar el mouse se despliegan los 3 censos.
              </p>
            </div>
          </EduPopover>
        }
      >
        <LayeredDiffPyramidChart series={layeredSeries} mode={solapadaMode} />
      </ChartPanel>

      <ChartPanel
        title={`Mayores Cambios por Cohorte (${yearA} → ${yearB})`}
        description="Grupos quinquenales que más ganaron y más perdieron peso poblacional"
        info={{
          title: 'Desplazamiento por Cohortes',
          badge: `${yearA} → ${yearB}`,
          summary: 'Resume los 4 grupos de edad con mayor crecimiento relativo, los 4 con mayor contracción y el balance por grandes etapas vitales.',
          steps: [{ icon: TrendingUp, title: 'Transición demográfica', text: 'Las barras proporcionales permiten cuantificar en qué edades se concentra el envejecimiento.' }],
        }}
      >
        <div className="pyr-shifts-wrap">
          <div className="pyr-shift-block">
            <div className="pyr-shift-head is-pos">Mayor expansión ({yearA} → {yearB})</div>
            {topGrow.map((c) => (
              <div key={`g-${c.label}`} className="pyr-shift-row">
                <div className="pyr-shift-meta">
                  <span className="pyr-shift-age">{c.label} años</span>
                  <span className="pyr-shift-vals mono">{`${c.pA.toFixed(1)}% → ${c.pB.toFixed(1)}%`}</span>
                </div>
                <div className="pyr-shift-track">
                  <div className="pyr-shift-fill is-pos" style={{ width: `${(Math.abs(c.diff) / maxShiftAbs) * 100}%` }} />
                </div>
                <span className="pyr-shift-pill is-pos mono">{`+${c.diff.toFixed(1)} pp`}</span>
              </div>
            ))}
          </div>

          <div className="pyr-shift-block">
            <div className="pyr-shift-head is-neg">Mayor contracción ({yearA} → {yearB})</div>
            {topShrink.map((c) => (
              <div key={`s-${c.label}`} className="pyr-shift-row">
                <div className="pyr-shift-meta">
                  <span className="pyr-shift-age">{c.label} años</span>
                  <span className="pyr-shift-vals mono">{`${c.pA.toFixed(1)}% → ${c.pB.toFixed(1)}%`}</span>
                </div>
                <div className="pyr-shift-track">
                  <div className="pyr-shift-fill is-neg" style={{ width: `${(Math.abs(c.diff) / maxShiftAbs) * 100}%` }} />
                </div>
                <span className="pyr-shift-pill is-neg mono">{`${c.diff.toFixed(1)} pp`}</span>
              </div>
            ))}
          </div>

          {demA && demB && (
            <div className="pyr-shift-block">
              <div className="pyr-shift-head">Balance por etapa vital ({yearA} → {yearB})</div>
              {[
                { label: 'Infancia 0–14', a: demA.pctJovenes * 100, b: demB.pctJovenes * 100 },
                { label: 'Edad activa 15–64', a: demA.pctAdultos * 100, b: demB.pctAdultos * 100 },
                { label: 'Adulto mayor 65+', a: demA.pctMayores * 100, b: demB.pctMayores * 100 },
              ].map((st) => {
                const d = st.b - st.a;
                const tone = d >= 0 ? 'is-pos' : 'is-neg';
                return (
                  <div key={st.label} className="pyr-stage-row">
                    <span className="pyr-shift-age">{st.label}</span>
                    <span className="pyr-shift-vals mono">{`${st.a.toFixed(1)}% → ${st.b.toFixed(1)}%`}</span>
                    <span className={`pyr-shift-pill ${tone} mono`}>{`${d >= 0 ? '+' : ''}${d.toFixed(1)} pp`}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {demA && demB && (
          <div className="stat-ledger no-bottom cols-3 u-mt-8">
            <div className="ledger-item">
              <span className="ledger-lbl">Edad Mediana</span>
              <span className="ledger-val ledger-val-sm">{`${demB.edadMediana.toFixed(1)} a.`}</span>
              <span className="ledger-sub">{`${yearA}: ${demA.edadMediana.toFixed(1)}`}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Envejecimiento</span>
              <span className="ledger-val ledger-val-sm">{demB.indiceEnvejecimiento.toFixed(1)}</span>
              <span className="ledger-sub">{`${yearA}: ${demA.indiceEnvejecimiento.toFixed(1)}`}</span>
            </div>
            <div className="ledger-item">
              <span className="ledger-lbl">Dependencia</span>
              <span className="ledger-val ledger-val-sm">{demB.razonDependencia.toFixed(1)}</span>
              <span className="ledger-sub">{`${yearA}: ${demA.razonDependencia.toFixed(1)}`}</span>
            </div>
          </div>
        )}
      </ChartPanel>
    </div>
  );
});
