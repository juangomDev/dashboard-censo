import './vivienda.css';
import { useMemo } from 'react';
import { Building2, Hammer, Home, Layers, LayoutGrid, MousePointerClick, PieChart, Tag } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { DonutChart, WaffleChart } from '../../components/charts/SvgCharts';
import {
  filterRowsByGeo,
  fmtInt,
  fmtPct,
  getCatalogLabel,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';

const HOUSING_TYPES = [
  { key: 'casa', label: 'Casa' },
  { key: 'apartamento', label: 'Apartamento' },
  { key: 'quinta', label: 'Quinta' },
  { key: 'apto_quinta', label: 'Apto. Quinta' },
  { key: 'rancho', label: 'Rancho' },
  { key: 'indigena', label: 'Indígena' },
] as const;

export default function ViviendaPage() {
  const { geo } = useGeoParams();
  const qViv = useCensusTable('viviendaFisica');

  const { cur, nat } = useMemo(() => {
    const rows = qViv.data || [];
    return {
      nat: sumColumns(rows),
      cur: sumColumns(filterRowsByGeo(rows, geo)),
    };
  }, [qViv.data, geo]);

  if (qViv.isLoading) return <PageLoading />;
  if (qViv.error) return <PageError message={(qViv.error as Error).message} onRetry={() => qViv.refetch()} />;

  const tot = num(cur, 'total_viviendas') || 1;
  const occSegments = [
    { label: 'Ocupadas', value: num(cur, 'viv_ocupadas'), color: 'var(--accent-ink)' },
    { label: 'Desocupadas', value: num(cur, 'viv_desocupadas'), color: '#B56C18' },
    { label: 'En construcción', value: num(cur, 'viv_en_construccion'), color: 'var(--female-color)' },
    { label: 'Uso ocasional', value: num(cur, 'viv_ocasionales'), color: 'var(--ink-tertiary)' },
  ];

  const tvData = HOUSING_TYPES.map((t) => {
    const oc = num(cur, `viv_fam_ocup_${t.key}`);
    const no = num(cur, `viv_fam_no_ocup_${t.key}`);
    return { ...t, oc, no, sum: oc + no };
  });
  const maxTv = Math.max(...tvData.map((d) => d.sum), 1);
  const tvW = 600;
  const tvH = 225;
  const padL = 14;
  const padR = 14;
  const padT = 28;
  const padB = 42;
  const plotH = tvH - padT - padB;
  const colW = (tvW - padL - padR) / tvData.length;

  const renderMaterialDonut = (
    title: string,
    group: string,
    prefix: string,
    count: number,
    palette: string[],
    infoText: string
  ) => {
    const all = Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`)
      .map((k) => ({ key: k, val: num(cur, k) }))
      .filter((x) => x.val > 0)
      .sort((a, b) => b.val - a.val);
    const top4 = all.slice(0, 4);
    const others = all.slice(4).reduce((s, x) => s + x.val, 0);
    const matTot = all.reduce((s, x) => s + x.val, 0) || 1;
    const segs = top4.map((x, i) => ({
      label: getCatalogLabel(group, x.key).replace(/^Material \w+ /, ''),
      value: x.val,
      color: palette[i % palette.length],
    }));
    if (others > 0) segs.push({ label: 'Otros', value: others, color: '#94A3B8' });

    return (
      <ChartPanel
        title={title}
        description="Principales categorías codificadas."
        info={{
          title,
          badge: 'Top 4 + Otros',
          visual: {
            kind: 'legend',
            items: segs.slice(0, 3).map((s) => ({ label: s.label, color: s.color })),
          },
          summary: infoText,
          steps: [
            { icon: PieChart, title: 'Material predominante', text: 'El centro del anillo resalta el porcentaje de la categoría líder.' },
            { icon: Layers, title: 'Agrupación limpia', text: 'Muestra los 4 códigos principales y agrupa el resto en Otros.' },
            { icon: Tag, title: 'Códigos INE', text: 'Actualizables en catalogo.json cuando se publique el libro oficial.' },
          ],
        }}
        allowSvgExport
      >
        <div className="donut-wrap">
          <DonutChart segments={segs} centerTop={segs[0] ? fmtPct(segs[0].value / matTot, 0) : '0%'} centerBottom="predom." />
          <div className="donut-legend">
            {segs.map((s) => (
              <div key={s.label} className="hbar-head">
                <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                <span className="hbar-nums"><strong>{fmtPct(s.value / matTot)}</strong></span>
              </div>
            ))}
          </div>
        </div>
      </ChartPanel>
    );
  };

  return (
    <div className="stack">
      <div className="grid-asymmetric">
        <ChartPanel
          title="Tipo de Vivienda Familiar (Ocupadas vs No Ocupadas)"
          description={`Azul: ocupadas · Gris: no ocupadas · Total: ${fmtInt(tot)} viviendas.`}
          info={{
            title: 'Tipología de Vivienda',
            badge: `Total: ${fmtInt(tot)}`,
            visual: {
              kind: 'legend',
              items: [
                { label: 'Ocupadas', color: 'var(--accent-ink)' },
                { label: 'No ocupadas', color: 'var(--ink-muted)' },
              ],
            },
            summary: 'Columnas apiladas con la proporción de viviendas ocupadas y desocupadas por tipo.',
            steps: [
              { icon: Home, title: 'Comparar tipologías', text: 'Contrasta casas, apartamentos, quintas, ranchos y viviendas indígenas.' },
              { icon: Building2, title: 'Leer ocupación', text: 'La sección azul refleja viviendas habitadas; la superior gris, no ocupadas.' },
              { icon: MousePointerClick, title: 'Detalle exacto', text: 'Pasa el cursor sobre cada barra para ver el desglose numérico.' },
            ],
          }}
          allowSvgExport
        >
          <svg className="hist-svg" viewBox={`0 0 ${tvW} ${tvH}`}>
            <line x1={padL} y1={padT + plotH} x2={tvW - padR} y2={padT + plotH} stroke="var(--hairline-strong)" strokeWidth="1" />
            {tvData.map((d, i) => {
              const hTot = Math.max(4, (d.sum / maxTv) * plotH);
              const hOc = d.sum ? (d.oc / d.sum) * hTot : 0;
              const hNo = hTot - hOc;
              const x = padL + i * colW + 14;
              const bw = colW - 28;
              const yTop = padT + (plotH - hTot);
              return (
                <g key={d.key} className="u-pointer">
                  <title>{`${d.label}: ${fmtInt(d.sum)} (${fmtPct(d.sum / tot)}) · Ocupadas: ${fmtInt(d.oc)} · No ocupadas: ${fmtInt(d.no)}`}</title>
                  <rect x={x} y={yTop} width={bw} height={hNo} rx="3" fill="var(--ink-muted)" />
                  <rect x={x} y={yTop + hNo} width={bw} height={hOc} rx="3" fill="var(--accent-ink)" />
                  <text x={x + bw / 2} y={yTop - 7} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11" fontWeight="700" fill="var(--ink-primary)">
                    {fmtPct(d.sum / tot)}
                  </text>
                  <text x={x + bw / 2} y={tvH - 22} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink-primary)">
                    {d.label}
                  </text>
                  <text x={x + bw / 2} y={tvH - 7} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
                    {fmtInt(d.sum)}
                  </text>
                </g>
              );
            })}
          </svg>
        </ChartPanel>

        <ChartPanel
          title="Condición de Ocupación (100%)"
          description="Cada bloque equivale al 1% del parque habitacional."
          info={{
            title: 'Waffle de Ocupación',
            badge: '100 bloques = 100%',
            visual: {
              kind: 'legend',
              items: occSegments.map((s) => ({ label: s.label, color: s.color })),
            },
            summary: 'Representación proporcional del parque habitacional según su condición de uso.',
            steps: [
              { icon: LayoutGrid, title: 'Lectura intuitiva', text: 'Cada cuadro de la cuadrícula 10×10 equivale al 1% de las viviendas.' },
              { icon: Hammer, title: 'Estado físico', text: 'La tira inferior resume viviendas construidas, en obra y tasa nacional.' },
            ],
          }}
        >
          <div className="waffle-wrap u-mb-12">
            <WaffleChart segments={occSegments} />
            <div className="waffle-legend">
              {occSegments.map((s) => (
                <div key={s.label} className="hbar-head">
                  <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                  <span className="hbar-nums"><strong>{fmtPct(s.value / tot)}</strong></span>
                </div>
              ))}
            </div>
          </div>
          <div className="stat-ledger no-bottom">
            <div className="ledger-item"><span className="ledger-lbl">Construidas</span><span className="ledger-val">{fmtPct(safeDiv(num(cur, 'viv_construida'), tot))}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">En Construc.</span><span className="ledger-val">{fmtPct(safeDiv(num(cur, 'viv_en_construccion'), tot))}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Ocupación Nac.</span><span className="ledger-val">{fmtPct(safeDiv(num(nat, 'viv_ocupadas'), num(nat, 'total_viviendas')))}</span></div>
          </div>
        </ChartPanel>
      </div>

      <div className="grid-3">
        {renderMaterialDonut('Material en Paredes', 'mat_paredes', 'mat_paredes__', 13, ['#16447A', '#248DB8', '#5AB4C8', '#7C8494'], 'Material predominante en paredes exteriores según los códigos censales del INE.')}
        {renderMaterialDonut('Material en Techo', 'mat_techo', 'mat_techo__', 9, ['#9E5316', '#C97B2E', '#DFAB5F', '#8C7A6B'], 'Material predominante en el techo de las viviendas familiares.')}
        {renderMaterialDonut('Material en Piso', 'mat_piso', 'mat_piso__', 7, ['#1E7A4C', '#3FA673', '#7CCBA2', '#94A3B8'], 'Material predominante en el piso de las viviendas ocupadas.')}
      </div>
    </div>
  );
}
