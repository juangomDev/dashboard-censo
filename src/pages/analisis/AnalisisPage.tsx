import './analisis.css';
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleDot, MousePointerClick, ScatterChart } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import {
  computeDemografia,
  computeServiciosRates,
  filterRowsByGeo,
  fmtInt,
  getTerritoryMeta,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';
import type { GeoFilter, GeoRowBase } from '../../services/data/types';

type AxisKey = 'internet' | 'univ' | 'alfa15' | 'agua' | 'elec' | 'gas' | 'edad' | 'ocup';

const AXES: Record<AxisKey, { label: string; short: string; unit: string }> = {
  internet: { label: 'Hogares con Internet (%)', short: 'Internet', unit: '%' },
  univ: { label: 'Título Universitario (%)', short: 'Título Univ.', unit: '%' },
  alfa15: { label: 'Alfabetismo 15+ (%)', short: 'Alfabetismo 15+', unit: '%' },
  agua: { label: 'Cobertura de Agua (%)', short: 'Agua', unit: '%' },
  elec: { label: 'Servicio Eléctrico (%)', short: 'Electricidad', unit: '%' },
  gas: { label: 'Gas Directo (%)', short: 'Gas Directo', unit: '%' },
  edad: { label: 'Edad Mediana (años)', short: 'Edad Mediana', unit: ' años' },
  ocup: { label: 'Viviendas Ocupadas (%)', short: 'Ocupación', unit: '%' },
};

export default function AnalisisPage() {
  const { geo, setGeo } = useGeoParams();
  const [axisX, setAxisX] = useState<AxisKey>('internet');
  const [axisY, setAxisY] = useState<AxisKey>('univ');

  const qTer = useCensusTable('territorio');
  const qDem = useCensusTable('demografia');
  const qEdu = useCensusTable('educacion');
  const qViv = useCensusTable('viviendaFisica');
  const qSrv = useCensusTable('viviendaServicios');
  const qEst = useCensusTable('hogaresEstructura');
  const qEq = useCensusTable('hogaresEquipamiento');

  const isLoading = qTer.isLoading || qDem.isLoading || qEdu.isLoading || qViv.isLoading || qSrv.isLoading || qEst.isLoading || qEq.isLoading;
  const error = qTer.error || qDem.error || qEdu.error || qViv.error || qSrv.error || qEst.error || qEq.error;

  const computed = useMemo(() => {
    if (isLoading || error) return null;
    const ter = qTer.data || [];
    const dem = qDem.data || [];
    const edu = qEdu.data || [];
    const viv = qViv.data || [];
    const srv = qSrv.data || [];
    const est = qEst.data || [];
    const eq = qEq.data || [];

    const calcMetrics = (f: GeoFilter) => {
      const sTer = sumColumns(filterRowsByGeo(ter, f));
      const sDem = computeDemografia(sumColumns(filterRowsByGeo(dem, f)));
      const sEdu = sumColumns(filterRowsByGeo(edu, f));
      const sViv = sumColumns(filterRowsByGeo(viv, f));
      const sSrv = computeServiciosRates(sumColumns(filterRowsByGeo(srv, f)));
      const sEst = sumColumns(filterRowsByGeo(est, f));
      const sEq = sumColumns(filterRowsByGeo(eq, f));

      return {
        pob: num(sTer, 'total_personas'),
        internet: safeDiv(num(sEq, 'tec_internet__1'), num(sEq, 'total_hogares')) * 100,
        univ: safeDiv(num(sEdu, 'univ_si'), num(sEdu, 'univ_si') + num(sEdu, 'univ_no')) * 100,
        alfa15: safeDiv(num(sEdu, 'alfa15_si'), num(sEdu, 'alfa15_si') + num(sEdu, 'alfa15_no')) * 100,
        agua: sSrv.pctAgua * 100,
        elec: sSrv.pctElec * 100,
        gas: sSrv.pctGas * 100,
        basura: sSrv.pctBasura * 100,
        excretas: sSrv.pctExcretas * 100,
        edad: sDem.edadMediana,
        ocup: safeDiv(num(sViv, 'viv_ocupadas'), num(sViv, 'total_viviendas')) * 100,
        bano: safeDiv(num(sEst, 'bano_ducha_exclusivo__1'), num(sEst, 'bano_ducha_exclusivo__1') + num(sEst, 'bano_ducha_exclusivo__2')) * 100,
      };
    };

    const natM = calcMetrics({ ent: '', mun: '', par: '' });
    const curM = calcMetrics(geo);
    const meta = getTerritoryMeta(ter, geo);

    let scopeLabel = '25 Entidades Federales';
    const units: Array<{ id: string; name: string; x: number; y: number; pob: number; onClick: () => void; active: boolean }> = [];

    if (!geo.ent) {
      const ents = [...new Map(ter.map((r: GeoRowBase) => [r.cod_entidad, r.entidad])).entries()];
      for (const [cod, name] of ents) {
        const m = calcMetrics({ ent: cod, mun: '', par: '' });
        units.push({ id: cod, name, x: m[axisX], y: m[axisY], pob: m.pob, onClick: () => setGeo({ ent: cod, mun: '', par: '' }), active: false });
      }
    } else if (!geo.mun) {
      scopeLabel = `Municipios de ${meta.entName}`;
      const muns = [...new Map(filterRowsByGeo(ter, { ent: geo.ent, mun: '', par: '' }).map((r) => [r.cod_municipio, r.municipio])).entries()];
      for (const [cod, name] of muns) {
        const m = calcMetrics({ ent: geo.ent, mun: cod, par: '' });
        units.push({ id: cod, name, x: m[axisX], y: m[axisY], pob: m.pob, onClick: () => setGeo({ mun: cod, par: '' }), active: false });
      }
    } else {
      scopeLabel = `Parroquias de ${meta.munName}`;
      const pars = filterRowsByGeo(ter, { ent: geo.ent, mun: geo.mun, par: '' });
      for (const p of pars) {
        const m = calcMetrics({ ent: geo.ent, mun: geo.mun, par: p.cod_parroquia });
        units.push({ id: p.cod_parroquia, name: p.parroquia, x: m[axisX], y: m[axisY], pob: m.pob, onClick: () => setGeo({ par: p.cod_parroquia }), active: geo.par === p.cod_parroquia });
      }
    }

    const n = units.length || 1;
    const meanX = units.reduce((s, u) => s + u.x, 0) / n;
    const meanY = units.reduce((s, u) => s + u.y, 0) / n;
    let numR = 0;
    let denX = 0;
    let denY = 0;
    for (const u of units) {
      const dx = u.x - meanX;
      const dy = u.y - meanY;
      numR += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const rVal = denX > 0 && denY > 0 ? numR / Math.sqrt(denX * denY) : 0;

    const gaps = [
      { label: 'Internet', diff: curM.internet - natM.internet },
      { label: 'Título Univ.', diff: curM.univ - natM.univ },
      { label: 'Gas Directo', diff: curM.gas - natM.gas },
      { label: 'Agua', diff: curM.agua - natM.agua },
      { label: 'Electricidad', diff: curM.elec - natM.elec },
      { label: 'Excretas', diff: curM.excretas - natM.excretas },
      { label: 'Basura', diff: curM.basura - natM.basura },
      { label: 'Alfabetismo 15+', diff: curM.alfa15 - natM.alfa15 },
      { label: 'Viv. Ocupadas', diff: curM.ocup - natM.ocup },
      { label: 'Baño Exclusivo', diff: curM.bano - natM.bano },
    ].sort((a, b) => b.diff - a.diff);

    return { meta, scopeLabel, units, rVal, meanX, meanY, natM, gaps };
  }, [isLoading, error, qTer.data, qDem.data, qEdu.data, qViv.data, qSrv.data, qEst.data, qEq.data, geo, axisX, axisY, setGeo]);

  if (isLoading) return <PageLoading label="Cargando indicadores para análisis de correlaciones y brechas..." />;
  if (error || !computed) return <PageError message={(error as Error)?.message || 'Error al calcular análisis.'} />;

  const { meta, scopeLabel, units, rVal, meanX, meanY, natM, gaps } = computed;
  const cfgX = AXES[axisX];
  const cfgY = AXES[axisY];

  const W = 640;
  const H = 370;
  const pL = 52;
  const pR = 24;
  const pT = 20;
  const pB = 46;
  const xs = units.map((u) => u.x);
  const ys = units.map((u) => u.y);
  const maxPob = Math.max(...units.map((u) => u.pob), 1);
  const minX = Math.min(...xs) * 0.95;
  const maxX = Math.max(...xs) * 1.03 || 100;
  const minY = Math.min(...ys) * 0.95;
  const maxY = Math.max(...ys) * 1.03 || 100;
  const sx = (v: number) => pL + ((v - minX) / Math.max(maxX - minX, 0.01)) * (W - pL - pR);
  const sy = (v: number) => H - pB - ((v - minY) / Math.max(maxY - minY, 0.01)) * (H - pT - pB);
  const natX = sx(natM[axisX]);
  const natY = sy(natM[axisY]);
  const maxAbsGap = Math.max(...gaps.map((g) => Math.abs(g.diff)), 10);

  return (
    <div className="grid-asymmetric">
      <ChartPanel
        title={`Correlación entre Indicadores (${scopeLabel})`}
        description="Cruza dos variables censales · Haz clic en cualquier burbuja para entrar."
        info={{
          title: 'Dispersión y Correlación',
          badge: `${cfgX.short} vs ${cfgY.short}`,
          visual: {
            kind: 'legend',
            items: [
              { label: 'Territorio', color: 'var(--accent-ink)' },
              { label: 'Media nacional', color: 'var(--ink-tertiary)', dashed: true },
            ],
          },
          summary: `Cruza ${cfgX.label.toLowerCase()} (eje X) frente a ${cfgY.label.toLowerCase()} (eje Y) en ${units.length} unidades.`,
          steps: [
            { icon: ScatterChart, title: 'Leer tendencia', text: 'Si los puntos suben de izquierda a derecha, existe correlación positiva.' },
            { icon: CircleDot, title: 'Tamaño de burbuja', text: 'El radio es proporcional a la población de cada territorio.' },
            { icon: MousePointerClick, title: 'Entrar al territorio', text: 'Haz clic en cualquier burbuja para filtrar todo el dashboard.' },
          ],
          formula: {
            label: 'Coeficiente r de Pearson',
            expr: `r = ${rVal.toFixed(2)}   [rango de −1.00 a +1.00]`,
          },
        }}
        allowSvgExport
        headerRight={
          <div className="scatter-controls">
            <select aria-label="Variable eje X" value={axisX} onChange={(e) => setAxisX(e.target.value as AxisKey)}>
              {Object.entries(AXES).map(([k, c]) => (
                <option key={k} value={k}>X: {c.short}</option>
              ))}
            </select>
            <select aria-label="Variable eje Y" value={axisY} onChange={(e) => setAxisY(e.target.value as AxisKey)}>
              {Object.entries(AXES).map(([k, c]) => (
                <option key={k} value={k}>Y: {c.short}</option>
              ))}
            </select>
          </div>
        }
      >
        <svg className="scatter-svg" viewBox={`0 0 ${W} ${H}`}>
          <rect x={pL} y={pT} width={W - pL - pR} height={H - pT - pB} fill="var(--paper-canvas)" rx="6" />
          <line x1={natX} y1={pT} x2={natX} y2={H - pB} stroke="var(--ink-tertiary)" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1={pL} y1={natY} x2={W - pR} y2={natY} stroke="var(--ink-tertiary)" strokeWidth="1.2" strokeDasharray="4 3" />
          {units.map((u) => {
            const rad = 6 + Math.sqrt(u.pob / maxPob) * 16;
            return (
              <circle
                key={u.id}
                className="scatter-dot"
                cx={sx(u.x)}
                cy={sy(u.y)}
                r={rad}
                fill={u.active ? 'var(--female-color)' : 'var(--accent-ink)'}
                fillOpacity={u.active ? 0.9 : 0.68}
                stroke="var(--paper-sheet)"
                strokeWidth="1.4"
                onClick={u.onClick}
              >
                <title>{`${u.name} · ${cfgX.short}: ${u.x.toFixed(1)}${cfgX.unit} · ${cfgY.short}: ${u.y.toFixed(1)}${cfgY.unit} · Pob: ${fmtInt(u.pob)}`}</title>
              </circle>
            );
          })}
          <text x={(pL + W - pR) / 2} y={H - 10} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--ink-secondary)">{cfgX.label} →</text>
          <text x="15" y={(pT + H - pB) / 2} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--ink-secondary)" transform={`rotate(-90 15 ${(pT + H - pB) / 2})`}>{cfgY.label} →</text>
          <text x={pL + 4} y={H - pB + 14} fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">{minX.toFixed(0)}{cfgX.unit}</text>
          <text x={W - pR} y={H - pB + 14} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">{maxX.toFixed(0)}{cfgX.unit}</text>
          <text x={pL - 6} y={pT + 10} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">{maxY.toFixed(0)}</text>
          <text x={pL - 6} y={H - pB} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="10" fill="var(--ink-tertiary)">{minY.toFixed(0)}</text>
        </svg>

        <div className="stat-ledger no-bottom cols-4 u-mt-8">
          <div className="ledger-item"><span className="ledger-lbl">Correlación (r)</span><span className="ledger-val">{rVal.toFixed(2)}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Unidades</span><span className="ledger-val">{units.length}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Media X</span><span className="ledger-val">{meanX.toFixed(1)}{cfgX.unit}</span></div>
          <div className="ledger-item"><span className="ledger-lbl">Media Y</span><span className="ledger-val">{meanY.toFixed(1)}{cfgY.unit}</span></div>
        </div>
      </ChartPanel>

      <ChartPanel
        title="Brechas vs Promedio Nacional"
        description={geo.ent ? `Diferencia de ${meta.name} en puntos porcentuales (pp).` : 'Selecciona un estado, municipio o parroquia para ver sus brechas.'}
        info={{
          title: 'Barras Divergentes',
          badge: geo.ent ? meta.name : 'Nivel Nacional',
          visual: {
            kind: 'legend',
            items: [
              { label: '(+) Sobre nacional', color: 'var(--status-ok)' },
              { label: '(−) Bajo nacional', color: 'var(--female-color)' },
            ],
          },
          summary: 'Mide la brecha en puntos porcentuales (pp) frente al promedio nacional (eje central 0).',
          steps: [
            { icon: ArrowRight, title: 'Hacia la derecha (+)', text: 'Indicadores donde el territorio supera la media nacional.' },
            { icon: ArrowLeft, title: 'Hacia la izquierda (−)', text: 'Áreas con rezago relativo prioritarias para atención.' },
          ],
          formula: {
            label: 'Brecha en puntos porcentuales',
            expr: 'Brecha (pp) = (% Territorio − % Nacional)',
          },
        }}
      >
        <div className="diverge-list">
          {gaps.map((g) => {
            const pctW = (Math.abs(g.diff) / maxAbsGap) * 48;
            const isPos = g.diff >= 0;
            const left = isPos ? 50 : 50 - pctW;
            const color = Math.abs(g.diff) < 0.05 ? 'var(--ink-muted)' : isPos ? 'var(--status-ok)' : 'var(--female-color)';
            return (
              <div key={g.label} className="diverge-row" title={`${g.label}: ${g.diff >= 0 ? '+' : ''}${g.diff.toFixed(1)} pp frente al promedio nacional`}>
                <span className="diverge-lbl">{g.label}</span>
                <div className="diverge-track">
                  <div className="diverge-zero" />
                  <div className="diverge-bar" style={{ left: `${left}%`, width: `${Math.max(pctW, 0.8)}%`, background: color }} />
                </div>
                <span className="diverge-val" style={{ color }}>{`${g.diff >= 0 ? '+' : ''}${g.diff.toFixed(1)} pp`}</span>
              </div>
            );
          })}
        </div>

        <div className="diverge-explain">
          <span className="diverge-explain-title">¿Qué explica esta gráfica?</span>
          <p>
            Mide la <strong>brecha en puntos porcentuales (pp)</strong> entre el territorio elegido y el promedio de toda Venezuela (línea central <code>0 pp</code>).
            Las barras hacia la <strong className="u-text-ok">derecha (+)</strong> muestran indicadores donde el territorio supera la media nacional;
            hacia la <strong className="u-text-female">izquierda (−)</strong> revelan dónde existe rezago relativo para priorizar políticas públicas.
          </p>
          {geo.ent ? (
            <div className="diverge-summary">
              <div className="ledger-item">
                <span className="ledger-lbl">Mayor ventaja</span>
                <span className="ledger-val ledger-val-sm u-text-ok">
                  {gaps[0].label} ({gaps[0].diff >= 0 ? '+' : ''}{gaps[0].diff.toFixed(1)} pp)
                </span>
              </div>
              <div className="ledger-item">
                <span className="ledger-lbl">Mayor brecha / menor margen</span>
                <span className={`ledger-val ledger-val-sm${gaps[gaps.length - 1].diff < 0 ? ' u-text-female' : ''}`}>
                  {gaps[gaps.length - 1].label} ({gaps[gaps.length - 1].diff >= 0 ? '+' : ''}{gaps[gaps.length - 1].diff.toFixed(1)} pp)
                </span>
              </div>
            </div>
          ) : (
            <p className="u-text-tertiary">
              <em>En nivel Nacional todas las brechas son 0.0 pp. Selecciona un estado, municipio o parroquia para activar el contraste.</em>
            </p>
          )}
        </div>
      </ChartPanel>
    </div>
  );
}
