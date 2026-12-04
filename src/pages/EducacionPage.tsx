import { useMemo } from 'react';
import { ChartPanel, PageError, PageLoading } from '../components/charts/ChartPanel';
import { DonutChart, RadialGauge } from '../components/charts/SvgCharts';
import {
  filterRowsByGeo,
  fmtCompact,
  fmtInt,
  fmtPct,
  getCatalogLabel,
  num,
  safeDiv,
  sumColumns,
} from '../core/data/aggregator';
import { useCensusTable } from '../core/data/censusApi';
import { useGeoParams } from '../core/data/useGeoParams';

const SC_COLORS = ['#1B4F8A', '#0A83B8', '#397DC2', '#C25943', '#B56C18', '#1E7A4C', '#7C8494'];

export default function EducacionPage() {
  const { geo } = useGeoParams();
  const qEdu = useCensusTable('educacion');

  const { cur, nat } = useMemo(() => {
    const rows = qEdu.data || [];
    return {
      nat: sumColumns(rows),
      cur: sumColumns(filterRowsByGeo(rows, geo)),
    };
  }, [qEdu.data, geo]);

  if (qEdu.isLoading) return <PageLoading />;
  if (qEdu.error) return <PageError message={(qEdu.error as Error).message} onRetry={() => qEdu.refetch()} />;

  const alfa10 = safeDiv(num(cur, 'alfa10_si'), num(cur, 'alfa10_si') + num(cur, 'alfa10_no'));
  const alfa10Nat = safeDiv(num(nat, 'alfa10_si'), num(nat, 'alfa10_si') + num(nat, 'alfa10_no'));
  const alfa15 = safeDiv(num(cur, 'alfa15_si'), num(cur, 'alfa15_si') + num(cur, 'alfa15_no'));
  const alfa15Nat = safeDiv(num(nat, 'alfa15_si'), num(nat, 'alfa15_si') + num(nat, 'alfa15_no'));
  const univ = safeDiv(num(cur, 'univ_si'), num(cur, 'univ_si') + num(cur, 'univ_no'));
  const univNat = safeDiv(num(nat, 'univ_si'), num(nat, 'univ_si') + num(nat, 'univ_no'));

  const neKeys = Array.from({ length: 8 }, (_, i) => `nivel_educativo__${i + 2}`);
  const neTot = neKeys.reduce((s, k) => s + num(cur, k), 0) || 1;
  const neNatTot = neKeys.reduce((s, k) => s + num(nat, k), 0) || 1;
  const neItems = neKeys
    .map((k) => ({
      key: k,
      label: getCatalogLabel('nivel_educativo', k),
      val: num(cur, k),
      pct: num(cur, k) / neTot,
      natPct: num(nat, k) / neNatTot,
    }))
    .sort((a, b) => b.val - a.val);
  const maxNe = Math.max(...neItems.map((x) => Math.max(x.pct, x.natPct)), 0.01);

  const scKeys = Array.from({ length: 7 }, (_, i) => `situacion_conyugal__${i + 1}`);
  const scTot = scKeys.reduce((s, k) => s + num(cur, k), 0) || 1;
  const scSegs = scKeys
    .map((k, i) => ({
      label: getCatalogLabel('situacion_conyugal', k),
      value: num(cur, k),
      color: SC_COLORS[i % SC_COLORS.length],
    }))
    .sort((a, b) => b.value - a.value);

  const gapAlfa15 = (alfa15 - alfa15Nat) * 100;

  return (
    <div className="stack">
      <ChartPanel
        title="Tasas Clave de Alfabetismo y Educación Superior"
        description="Indicadores educativos principales comparados con el promedio nacional."
        infoTitle="Metodología de Alfabetismo y Título"
        infoText="Las tasas excluyen la categoría NO APLICA del denominador para reflejar exactamente a la población elegible (10+ años, 15+ estándar UNESCO y población aplicable a título universitario)."
        allowSvgExport
      >
        <div className="gauge-grid">
          <RadialGauge pct={alfa10} color="var(--status-ok)" title="Alfabetismo (10 años y más)" subtitle={`Nac: ${fmtPct(alfa10Nat)}`} />
          <RadialGauge pct={alfa15} color="#0A83B8" title="Alfabetismo (15 años y más · UNESCO)" subtitle={`Nac: ${fmtPct(alfa15Nat)}`} />
          <RadialGauge pct={univ} color="var(--accent-ink)" title="Título Universitario (Elegibles)" subtitle={`Nac: ${fmtPct(univNat)}`} />
        </div>
        <div className="stat-ledger no-bottom cols-4" style={{ marginTop: 8 }}>
          <div className="ledger-item"><span className="ledger-lbl">Alfabetas 10+</span><span className="ledger-val">{fmtInt(num(cur, 'alfa10_si'))}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">No Alfabetas 10+</span><span className="ledger-val">{fmtInt(num(cur, 'alfa10_no'))}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Con Título Univ.</span><span className="ledger-val">{fmtInt(num(cur, 'univ_si'))}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Sin Título (Eleg.)</span><span className="ledger-val">{fmtInt(num(cur, 'univ_no'))}</span></div>
        </div>
      </ChartPanel>

      <div className="grid-asymmetric">
        <ChartPanel
          title="Nivel Educativo Alcanzado vs Nacional"
          description="Ordenado por participación · Etiquetas vinculadas a catalogo.json."
          infoTitle="Nivel Educativo Alcanzado"
          infoText="Ordenado de mayor a menor peso. La marca vertical negra en cada barra muestra el promedio nacional para detectar al instante qué niveles destacan en el territorio."
        >
          <div className="hbar-list">
            {neItems.map((it) => (
              <div key={it.key} className="hbar-item">
                <div className="hbar-head">
                  <span className="hbar-label">
                    {it.label} <span className="code-tag">{it.key.replace('nivel_educativo__', 'cód. ')}</span>
                  </span>
                  <span className="hbar-nums">
                    <strong>{fmtPct(it.pct)}</strong> · {fmtInt(it.val)} <span style={{ opacity: 0.7 }}>(Nac: {fmtPct(it.natPct)})</span>
                  </span>
                </div>
                <div className="bar-track" style={{ height: 10, overflow: 'visible' }}>
                  <div className="bar-fill" style={{ width: `${(it.pct / maxNe) * 100}%` }} />
                  <div className="bar-ref-line" style={{ left: `${(it.natPct / maxNe) * 100}%` }} title={`Promedio nacional: ${fmtPct(it.natPct)}`} />
                </div>
              </div>
            ))}
          </div>
        </ChartPanel>

        <ChartPanel
          title="Situación Conyugal (15 años y más)"
          description={`Distribución ordenada sobre ${fmtInt(scTot)} personas.`}
          infoTitle="Situación Conyugal (15 años y más)"
          infoText="Composición proporcional de la población de 15 años y más según estado civil o unión declarada en el Censo 2024."
          allowSvgExport
        >
          <div className="donut-wrap" style={{ marginBottom: 14 }}>
            <DonutChart segments={scSegs} centerTop={fmtCompact(scTot)} centerBottom="pob. 15+" />
            <div className="donut-legend">
              {scSegs.map((s) => (
                <div key={s.label} className="hbar-head">
                  <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                  <span className="hbar-nums"><strong>{fmtPct(s.value / scTot)}</strong> · {fmtInt(s.value)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="stat-ledger no-bottom">
            <div className="ledger-item"><span className="ledger-lbl">Población 15+</span><span className="ledger-val">{fmtInt(num(cur, 'alfa15_si') + num(cur, 'alfa15_no'))}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">No Alfabetas 15+</span><span className="ledger-val">{fmtInt(num(cur, 'alfa15_no'))}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Brecha Alfa 15+</span><span className="ledger-val">{`${gapAlfa15 >= 0 ? '+' : ''}${gapAlfa15.toFixed(1)} pp`}</span></div>
          </div>
        </ChartPanel>
      </div>
    </div>
  );
}
