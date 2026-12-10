import { memo, useMemo, useState } from 'react';
import { Calculator, Download, FileSpreadsheet, FileText, Table2 } from 'lucide-react';
import { ChartPanel } from '../../../components/charts/ChartPanel';
import { EduPopover } from '../../../components/charts/EduPopover';
import { APP_CONFIG, type CensusYear } from '../../../config/env';
import { useMultiCensusTable } from '../../../hooks/useCensusQueries';
import { PdfPreviewModal, type PdfPreviewPayload } from '../../../pdf/shared/PdfPreviewModal';
import { fmtDec, fmtInt } from '../../../services/data/aggregator';
import {
  computeAbsDelta,
  computeCagr,
  computePpDelta,
  computeRelPct,
  fmtNullableCagr,
  fmtNullablePct,
  fmtNullablePp,
  fmtNullableRelPct,
  getYearsSpan,
  summarizeTerritoryForYear,
  type TerritoryYearSummary,
} from '../../../services/data/intercensal';
import type { GeoFilter, GeoRowBase } from '../../../services/data/types';
import { exportRowsToCsv, exportRowsToExcel, type ExportColumn } from '../../../services/export/exporters';
import { PCT_INDICATORS } from './intercensalConfig';
import { getDefaultYearPair, PeriodPills, type YearPair } from './PeriodPills';

const EMPTY: readonly GeoRowBase[] = [];

interface TablaTabProps {
  geo: GeoFilter;
  territoryName: string;
  allYears: readonly CensusYear[];
  terByYear: Record<CensusYear, GeoRowBase[]>;
}

export const TablaTab = memo(function TablaTab({
  geo,
  territoryName,
  allYears,
  terByYear,
}: TablaTabProps) {
  const [pair, setPair] = useState<YearPair>(() => getDefaultYearPair(allYears));
  const yearA = pair.a;
  const yearB = pair.b;
  const [pdfPayload, setPdfPayload] = useState<PdfPreviewPayload | null>(null);

  const qDem = useMultiCensusTable('demografia', allYears, true);
  const qEdu = useMultiCensusTable('educacion', allYears, true);
  const qViv = useMultiCensusTable('viviendaFisica', allYears, true);
  const qSrv = useMultiCensusTable('viviendaServicios', allYears, true);
  const qEst = useMultiCensusTable('hogaresEstructura', allYears, true);
  const qEq = useMultiCensusTable('hogaresEquipamiento', allYears, true);

  const isSyncing =
    qDem.isAnyLoading ||
    qEdu.isAnyLoading ||
    qViv.isAnyLoading ||
    qSrv.isAnyLoading ||
    qEst.isAnyLoading ||
    qEq.isAnyLoading;

  const yearsSpan = getYearsSpan(yearA, yearB);

  const { tableRows, pctGains, pctDrops, topShiftLabel, topShiftDiff } = useMemo(() => {
    const byYear: Record<CensusYear, TerritoryYearSummary> = {};
    for (const y of allYears) {
      byYear[y] = summarizeTerritoryForYear(
        y,
        {
          territorio: terByYear[y] || EMPTY,
          demografia: qDem.dataByYear[y] || EMPTY,
          educacion: qEdu.dataByYear[y] || EMPTY,
          viviendaFisica: qViv.dataByYear[y] || EMPTY,
          viviendaServicios: qSrv.dataByYear[y] || EMPTY,
          hogaresEstructura: qEst.dataByYear[y] || EMPTY,
          hogaresEquipamiento: qEq.dataByYear[y] || EMPTY,
        },
        geo
      );
    }

    const sumA = byYear[yearA];
    const sumB = byYear[yearB];

    const macroDefs: Array<{
      label: string;
      pick: (s?: TerritoryYearSummary) => number | null;
      fmt: (v: number | null) => string;
      isDec?: boolean;
    }> = [
      { label: 'Población', pick: (s) => s?.pob ?? null, fmt: (v) => (v === null ? 'N/D' : fmtInt(v)) },
      { label: 'Viviendas', pick: (s) => s?.viv ?? null, fmt: (v) => (v === null ? 'N/D' : fmtInt(v)) },
      { label: 'Hogares', pick: (s) => s?.hog ?? null, fmt: (v) => (v === null ? 'N/D' : fmtInt(v)) },
      { label: 'Pers. / Hogar', pick: (s) => s?.persHogar ?? null, fmt: (v) => (v === null ? 'N/D' : fmtDec(v)), isDec: true },
    ];

    const rows = [
      ...macroDefs.map((m) => {
        const vA = m.pick(sumA);
        const vB = m.pick(sumB);
        const absD = computeAbsDelta(vA, vB);
        const relD = computeRelPct(vA, vB);
        const cagrVal = computeCagr(vA, vB, yearsSpan);
        return {
          label: m.label,
          byYear: Object.fromEntries(allYears.map((y) => [y, m.fmt(m.pick(byYear[y]))])),
          deltaText: m.isDec
            ? absD === null
              ? 'N/D'
              : `${absD >= 0 ? '+' : ''}${absD.toFixed(2)}`
            : fmtNullableRelPct(relD),
          cagrText: fmtNullableCagr(cagrVal),
          positive: (absD ?? 0) >= 0,
        };
      }),
      ...PCT_INDICATORS.map((ind) => {
        const vA = (sumA?.[ind.key] as number | null) ?? null;
        const vB = (sumB?.[ind.key] as number | null) ?? null;
        const pp = computePpDelta(vA, vB);
        const cagrVal = computeCagr(vA, vB, yearsSpan);
        return {
          label: `${ind.label} (%)`,
          byYear: Object.fromEntries(
            allYears.map((y) => [y, fmtNullablePct((byYear[y]?.[ind.key] as number | null) ?? null)])
          ),
          deltaText: fmtNullablePp(pp),
          cagrText: fmtNullableCagr(cagrVal),
          positive: (pp ?? 0) >= 0,
        };
      }),
    ];

    // Summary stats across ALL pct indicators for accurate PDF verdict
    let gains = 0;
    let drops = 0;
    let bestLabel = '—';
    let bestDiff = 0;
    for (const ind of PCT_INDICATORS) {
      const vA = (sumA?.[ind.key] as number | null) ?? null;
      const vB = (sumB?.[ind.key] as number | null) ?? null;
      const pp = computePpDelta(vA, vB);
      if (pp === null) continue;
      if (pp > 0.1) gains += 1;
      else if (pp < -0.1) drops += 1;
      if (Math.abs(pp) > Math.abs(bestDiff)) {
        bestDiff = pp;
        bestLabel = ind.label;
      }
    }

    return { tableRows: rows, pctGains: gains, pctDrops: drops, topShiftLabel: bestLabel, topShiftDiff: bestDiff };
  }, [allYears, terByYear, qDem.dataByYear, qEdu.dataByYear, qViv.dataByYear, qSrv.dataByYear, qEst.dataByYear, qEq.dataByYear, geo, yearA, yearB, yearsSpan]);

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const cols: ExportColumn[] = [
      { key: 'indicador', label: 'Indicador', type: 'string' },
      ...allYears.map((y) => ({ key: `y_${y}`, label: `Censo ${y}`, type: 'string' as const })),
      { key: 'delta', label: `Variación (${yearA}→${yearB})`, type: 'string' },
      { key: 'cagr', label: `CAGR anual (${yearsSpan}a)`, type: 'string' },
    ];
    const rows = tableRows.map((r) => {
      const obj: Record<string, unknown> = { indicador: r.label, delta: r.deltaText, cagr: r.cagrText };
      for (const y of allYears) obj[`y_${y}`] = r.byYear[y];
      return obj;
    });
    const slug = `${geo.par || geo.mun || geo.ent || 'venezuela'}_${yearA}_${yearB}`;
    if (kind === 'csv') exportRowsToCsv(rows, cols, `intercensal_${slug}.csv`);
    else void exportRowsToExcel(rows, cols, `intercensal_${slug}.xlsx`);
  };

  const openIntercensalPdf = () => {
    setPdfPayload({
      kind: 'comparar',
      data: {
        nameA: `${territoryName} (${yearB})`,
        nameB: `${territoryName} (${yearA})`,
        generatedAt: new Date().toLocaleDateString('es-VE', { year: 'numeric', month: 'short', day: '2-digit' }),
        bannerUrl: APP_CONFIG.bannerUrl,
        bannerRightUrl: APP_CONFIG.bannerRightUrl,
        watermarkUrl: APP_CONFIG.watermarkUrl,
        winsA: pctGains,
        winsB: pctDrops,
        topGapLabel: topShiftLabel,
        topGapText: `${topShiftDiff >= 0 ? '+' : ''}${topShiftDiff.toFixed(1)} pp`,
        verdictSummary: `En ${territoryName}, entre ${yearA} y ${yearB} (${yearsSpan} años), ${pctGains} indicadores porcentuales avanzaron y ${pctDrops} retrocedieron. El mayor cambio se registró en ${topShiftLabel} (${topShiftDiff >= 0 ? '+' : ''}${topShiftDiff.toFixed(1)} pp).`,
        sections: [
          {
            title: `1. Evolución Intercensal Completa (${yearA} → ${yearB})`,
            rows: tableRows.map((r) => ({
              label: r.label,
              valA: r.byYear[yearB] || 'N/D',
              valB: r.byYear[yearA] || 'N/D',
              diffText: `${r.deltaText} (${r.cagrText})`,
              positive: r.positive,
            })),
          },
        ],
      },
    });
  };

  return (
    <>
      <ChartPanel
        title={`Tabla Intercensal Completa · ${territoryName}`}
        description={`Valores por censo, variación ${yearA}→${yearB} y tasa anualizada (CAGR)`}
        allowPrint
        info={{
          title: 'Tabla Intercensal y CAGR',
          badge: `${yearA} → ${yearB} (${yearsSpan} años)`,
          summary: 'Reúne todas las cifras censales del territorio con variación neta y tasa de crecimiento anual compuesta (CAGR).',
          steps: [
            { icon: Table2, title: 'Exportación', text: 'Descarga los datos en CSV, Excel (.xlsx) o genera la Ficha Comparativa en PDF.' },
          ],
          formula: { label: 'CAGR', expr: '((Final / Base)^(1 / años) − 1) × 100' },
        }}
        extraTools={
          <EduPopover title="Fórmula CAGR y notas metodológicas">
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Calculator size={14} strokeWidth={2.2} />
                <strong>Tasa de crecimiento anualizada (CAGR)</strong>
              </div>
              <div className="edu-pop-formula">CAGR = ((Valor_Final / Valor_Base)^(1 / Δaños) − 1) × 100</div>
              <p>Permite comparar con justicia períodos de distinta duración (ej. 10 años en 2001–2011 frente a 13 años en 2011–2024).</p>
            </div>
          </EduPopover>
        }
        headerRight={
          <div className="ic-export-actions">
            {isSyncing && <span className="sync-pill">Sincronizando…</span>}
            <PeriodPills allYears={allYears} value={pair} onChange={setPair} ariaLabel="Período para variación y CAGR" />
            <button type="button" className="btn-ghost" onClick={() => handleExport('csv')}>
              <Download size={13} /> CSV
            </button>
            <button type="button" className="btn-ghost" onClick={() => handleExport('xlsx')}>
              <FileSpreadsheet size={13} /> Excel
            </button>
            <button type="button" className="btn-primary-sm" onClick={openIntercensalPdf}>
              <FileText size={13} /> Ficha PDF
            </button>
          </div>
        }
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Indicador</th>
                {allYears.map((y) => (
                  <th key={y} className="num">
                    Censo {y}
                  </th>
                ))}
                <th className="num">Δ ({yearA}→{yearB})</th>
                <th className="num">CAGR anual</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.label}>
                  <td>{r.label}</td>
                  {allYears.map((y) => (
                    <td key={y} className="num">
                      {r.byYear[y]}
                    </td>
                  ))}
                  <td className={`num ${r.deltaText === 'N/D' ? '' : r.positive ? 'delta-pos' : 'delta-neg'}`}>
                    {r.deltaText}
                  </td>
                  <td className="num">{r.cagrText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartPanel>

      <PdfPreviewModal payload={pdfPayload} onClose={() => setPdfPayload(null)} />
    </>
  );
});
