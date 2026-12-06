import './vivienda.css';
import { useMemo, useState } from 'react';
import { Building2, Calculator, GraduationCap, Hammer, Home, Layers, LayoutGrid, MousePointerClick, Tag, TrendingUp } from 'lucide-react';
import { TreemapChart, type TreemapItem } from '../../components/charts/AdvancedCharts';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import { WaffleChart } from '../../components/charts/SvgCharts';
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

const HOUSING_TYPES = [
  { key: 'casa', label: 'Casa' },
  { key: 'apartamento', label: 'Apartamento' },
  { key: 'quinta', label: 'Quinta' },
  { key: 'apto_quinta', label: 'Apto. Quinta' },
  { key: 'rancho', label: 'Rancho' },
  { key: 'indigena', label: 'Indígena' },
] as const;

type MatTab = 'paredes' | 'techo' | 'piso';

const MAT_CONFIG: Record<MatTab, { title: string; group: string; prefix: string; count: number; palette: string[] }> = {
  paredes: {
    title: 'Material en Paredes',
    group: 'mat_paredes',
    prefix: 'mat_paredes__',
    count: 13,
    palette: ['#16447A', '#1E5B94', '#2473AC', '#2E8DB8', '#41A3C4', '#5AB4CC', '#3E6B89', '#527B96', '#658AA3', '#7798B0', '#5B6C7D', '#738291', '#8A97A4'],
  },
  techo: {
    title: 'Material en Techo',
    group: 'mat_techo',
    prefix: 'mat_techo__',
    count: 9,
    palette: ['#8C4710', '#A85918', '#C26B24', '#D48234', '#DF9C4E', '#A87C4F', '#8C7A6B', '#A39284', '#B8A89B'],
  },
  piso: {
    title: 'Material en Piso',
    group: 'mat_piso',
    prefix: 'mat_piso__',
    count: 7,
    palette: ['#17663F', '#1E7A4C', '#2E9664', '#46AD7C', '#62BF93', '#5C7E6E', '#7B988A'],
  },
};

export default function ViviendaPage() {
  const { geo } = useGeoParams();
  const [matTab, setMatTab] = useState<MatTab>('paredes');
  const [treeScale, setTreeScale] = useState<'readable' | 'real'>('readable');
  const qViv = useCensusTable('viviendaFisica');
  const qTer = useCensusTable('territorio');

  const { cur, nat, meta } = useMemo(() => {
    const rows = qViv.data || [];
    const terRows = qTer.data || [];
    return {
      nat: sumColumns(rows),
      cur: sumColumns(filterRowsByGeo(rows, geo)),
      meta: getTerritoryMeta(terRows.length ? terRows : rows, geo),
    };
  }, [qViv.data, qTer.data, geo]);

  if (qViv.isLoading) return <PageLoading />;
  if (qViv.error) return <PageError message={(qViv.error as Error).message} onRetry={() => qViv.refetch()} />;

  const tot = num(cur, 'total_viviendas') || 1;
  const vivOcup = num(cur, 'viv_ocupadas');
  const vivDesoc = num(cur, 'viv_desocupadas');
  const vivConst = num(cur, 'viv_en_construccion');
  const vivOcas = num(cur, 'viv_ocasionales');
  const vacanciaTot = vivDesoc + vivOcas;
  const pctVacancia = safeDiv(vacanciaTot, tot);
  const pctOcup = safeDiv(vivOcup, tot);
  const pctOcupNat = safeDiv(num(nat, 'viv_ocupadas'), num(nat, 'total_viviendas'));

  const occSegments = [
    { label: 'Ocupadas', value: vivOcup, color: 'var(--accent-ink)' },
    { label: 'Desocupadas', value: vivDesoc, color: '#B56C18' },
    { label: 'En construcción', value: vivConst, color: 'var(--female-color)' },
    { label: 'Uso ocasional', value: vivOcas, color: 'var(--ink-tertiary)' },
  ];

  const tvData = HOUSING_TYPES.map((t) => {
    const oc = num(cur, `viv_fam_ocup_${t.key}`);
    const no = num(cur, `viv_fam_no_ocup_${t.key}`);
    const sum = oc + no;
    return { ...t, oc, no, sum, vacRate: safeDiv(no, sum) };
  });
  const tvSorted = [...tvData].sort((a, b) => b.sum - a.sum);
  const leaderType = tvSorted[0];
  const highestVacType = [...tvData].filter((d) => d.sum > tot * 0.01).sort((a, b) => b.vacRate - a.vacRate)[0] || leaderType;
  const verticalSum = (tvData.find((d) => d.key === 'apartamento')?.sum || 0) + (tvData.find((d) => d.key === 'apto_quinta')?.sum || 0);
  const horizontalSum = (tvData.find((d) => d.key === 'casa')?.sum || 0) + (tvData.find((d) => d.key === 'quinta')?.sum || 0);

  const maxTv = Math.max(...tvData.map((d) => d.sum), 1);
  const tvW = 640;
  const tvH = 235;
  const padL = 40;
  const padR = 8;
  const padT = 24;
  const padB = 40;
  const plotH = tvH - padT - padB;
  const colW = (tvW - padL - padR) / tvData.length;
  const yTicks = [0, 0.5, 1];

  const buildMaterialItems = (tab: MatTab): { items: TreemapItem[]; topLabel: string; topPct: number; topVal: number; total: number; activeCount: number } => {
    const cfg = MAT_CONFIG[tab];
    const all = Array.from({ length: cfg.count }, (_, i) => `${cfg.prefix}${i + 1}`)
      .map((k) => ({ key: k, val: num(cur, k), natVal: num(nat, k) }))
      .filter((x) => x.val > 0)
      .sort((a, b) => b.val - a.val);
    const matTot = all.reduce((s, x) => s + x.val, 0) || 1;
    const matNatTot = Array.from({ length: cfg.count }, (_, i) => num(nat, `${cfg.prefix}${i + 1}`)).reduce((a, b) => a + b, 0) || 1;
    const items: TreemapItem[] = all.map((x, i) => {
      const lbl = getCatalogLabel(cfg.group, x.key).replace(/^Material \w+ /, '');
      const natPct = x.natVal / matNatTot;
      return {
        label: lbl,
        value: x.val,
        color: cfg.palette[i % cfg.palette.length],
        sub: `${fmtCompact(x.val)} viv.`,
        natText: `Nac: ${fmtPct(natPct)}`,
        tip: `${lbl}: ${fmtInt(x.val)} viviendas (${fmtPct(x.val / matTot)}) · Nacional: ${fmtPct(natPct)}`,
      };
    });
    return {
      items,
      topLabel: items[0]?.label || '—',
      topPct: items[0] ? items[0].value / matTot : 0,
      topVal: items[0]?.value || 0,
      total: matTot,
      activeCount: items.length,
    };
  };

  const matParedes = buildMaterialItems('paredes');
  const matTecho = buildMaterialItems('techo');
  const matPiso = buildMaterialItems('piso');
  const activeMat = matTab === 'paredes' ? matParedes : matTab === 'techo' ? matTecho : matPiso;

  return (
    <div className="viv-page">
      <div className="viv-top-grid">
        <ChartPanel
          title="Tipo de Vivienda Familiar (Ocupadas vs No Ocupadas)"
          info={{
            title: 'Tipología de Vivienda',
            badge: `Total: ${fmtInt(tot)}`,
            visual: {
              kind: 'legend',
              items: [
                { label: 'Ocupadas', color: 'var(--accent-ink)' },
                { label: 'No ocupadas', color: '#C98A3A' },
              ],
            },
            summary: 'Columnas apiladas con la proporción exacta de viviendas ocupadas y no ocupadas por cada tipo.',
            steps: [
              { icon: Home, title: 'Comparar tipologías', text: 'Contrasta casas, apartamentos, quintas, ranchos y viviendas indígenas.' },
              { icon: Building2, title: 'Detectar vacancia', text: 'El tramo superior ámbar revela en qué tipo se concentra la desocupación.' },
              { icon: MousePointerClick, title: 'Detalle exacto', text: 'Pasa el cursor sobre cada columna para ver ocupadas, no ocupadas y tasa de vacancia.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura Habitacional · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <TrendingUp size={14} strokeWidth={2.2} />
                  <strong>Perfil urbano y tipológico</strong>
                </div>
                <p>
                  En {meta.name} predomina la vivienda de tipo <strong>{leaderType.label}</strong> (
                  <mark>{fmtPct(leaderType.sum / tot)}</mark>). El parque horizontal (casas y quintas) suma{' '}
                  <mark>{fmtPct(horizontalSum / tot)}</mark>, frente a <mark>{fmtPct(verticalSum / tot)}</mark> de
                  vivienda vertical (apartamentos). La mayor tasa de no ocupación dentro de su propia tipología se
                  observa en <strong>{highestVacType.label}</strong> (<mark>{fmtPct(highestVacType.vacRate)}</mark> sin
                  ocupar).
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>Tasa de no ocupación por tipo</strong>
                </div>
                <div className="edu-pop-formula">
                  Vacancia del tipo = No ocupadas del tipo ÷ Total del tipo × 100
                </div>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Utilidad en urbanismo y catastro</strong>
                </div>
                <p>
                  Cruzar tipología con condición de ocupación permite diferenciar si la desocupación corresponde a
                  zonas residenciales de apartamentos, segundas viviendas de descanso o éxodo en áreas rurales.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="adv-chart-legend u-mb-4">
            <span className="legend-dot"><span className="swatch" style={{ background: 'var(--accent-ink)' }} /> Ocupadas</span>
            <span className="legend-dot"><span className="swatch" style={{ background: '#C98A3A' }} /> No ocupadas</span>
          </div>
          <svg className="viv-bar-svg" viewBox={`0 0 ${tvW} ${tvH}`}>
            {yTicks.map((t) => {
              const y = padT + plotH * (1 - t);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={tvW - padR} y2={y} stroke={t === 0 ? 'var(--hairline-strong)' : 'var(--hairline)'} strokeWidth="1" />
                  <text x={padL - 6} y={y + 3.5} textAnchor="end" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
                    {fmtCompact(maxTv * t)}
                  </text>
                </g>
              );
            })}
            {tvData.map((d, i) => {
              const hTot = Math.max(3, (d.sum / maxTv) * plotH);
              const hOc = d.sum ? (d.oc / d.sum) * hTot : 0;
              const hNo = hTot - hOc;
              const x = padL + i * colW + 10;
              const bw = colW - 20;
              const yTop = padT + (plotH - hTot);
              return (
                <g key={d.key} className="u-pointer">
                  <title>{`${d.label}: ${fmtInt(d.sum)} (${fmtPct(d.sum / tot)}) · Ocupadas: ${fmtInt(d.oc)} · No ocupadas: ${fmtInt(d.no)} (${fmtPct(d.vacRate)} vacante)`}</title>
                  {hNo > 0.5 && <rect x={x} y={yTop} width={bw} height={hNo} rx="3" fill="#C98A3A" />}
                  <rect x={x} y={yTop + hNo} width={bw} height={hOc} rx="3" fill="var(--accent-ink)" />
                  <text x={x + bw / 2} y={yTop - 7} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="10.5" fontWeight="700" fill="var(--ink-primary)">
                    {((d.sum / tot) * 100).toFixed(1)}%
                  </text>
                  <text x={x + bw / 2} y={tvH - 22} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink-primary)">
                    {d.label}
                  </text>
                  <text x={x + bw / 2} y={tvH - 7} textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="9.5" fill="var(--ink-tertiary)">
                    {fmtCompact(d.sum)}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="stat-ledger no-bottom cols-4 u-mt-8">
            <div className="ledger-item"><span className="ledger-lbl">Tipología Líder</span><span className="ledger-val">{leaderType.label}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Horizontal</span><span className="ledger-val">{fmtPct(horizontalSum / tot)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Vertical (Aptos)</span><span className="ledger-val">{fmtPct(verticalSum / tot)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Mayor Vacancia</span><span className="ledger-val">{fmtPct(highestVacType.vacRate)}</span><span className="ledger-sub">{highestVacType.label}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Condición de Ocupación (Waffle 10×10)"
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
              { icon: Hammer, title: 'Expansión y vacancia', text: 'Permite ver de golpe cuántas viviendas de cada 100 están desocupadas o en obra.' },
            ],
          }}
          extraTools={
            <EduPopover title={`Lectura de Ocupación · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <LayoutGrid size={14} strokeWidth={2.2} />
                  <strong>Diagnóstico de vacancia</strong>
                </div>
                <p>
                  En {meta.name}, <mark>{Math.round(pctVacancia * 100)} de cada 100 viviendas</mark> (
                  <mark>{fmtInt(vacanciaTot)} unidades</mark>) se encuentran desocupadas o en uso ocasional, mientras
                  que el <mark>{fmtPct(pctOcup)}</mark> está habitado (promedio nacional:{' '}
                  <mark>{fmtPct(pctOcupNat)}</mark>). Además hay <mark>{fmtInt(vivConst)} viviendas</mark> en
                  construcción (<mark>{fmtPct(safeDiv(vivConst, tot))}</mark>).
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Señal de expansión urbana</strong>
                </div>
                <p>
                  Una proporción elevada de viviendas <strong>en construcción</strong> evidencia expansión periurbana o
                  desarrollo inmobiliario activo; en contraste, una tasa alta de <strong>desocupación</strong> alerta
                  sobre vacancia estructural o uso estacional/turístico.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="waffle-wrap">
            <WaffleChart segments={occSegments} />
            <div className="waffle-legend">
              {occSegments.map((s) => (
                <div key={s.label} className="hbar-head">
                  <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                  <span className="hbar-nums"><strong>{fmtPct(s.value / tot)}</strong></span>
                </div>
              ))}
              <div className="viv-vac-note">
                <strong>{Math.round(pctVacancia * 100)} de cada 100</strong> viviendas están desocupadas o en uso ocasional.
              </div>
            </div>
          </div>
          <div className="stat-ledger no-bottom cols-3 u-mt-8">
            <div className="ledger-item"><span className="ledger-lbl">Construidas</span><span className="ledger-val">{fmtPct(safeDiv(num(cur, 'viv_construida'), tot))}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">En Construc.</span><span className="ledger-val">{fmtPct(safeDiv(vivConst, tot))}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Ocup. Nacional</span><span className="ledger-val">{fmtPct(pctOcupNat)}</span></div>
          </div>
        </ChartPanel>
      </div>

      <ChartPanel
        title={`Treemap de Materiales Constructivos · ${MAT_CONFIG[matTab].title}`}
        description={
          treeScale === 'readable'
            ? 'Escala visual suavizada para leer todas las categorías · Valores reales, viviendas y referencia nacional en cada bloque.'
            : 'Proporción real del área por categoría censal · Pasa el cursor sobre los bloques pequeños para ver el detalle.'
        }
        info={{
          title: 'Treemap de Materiales',
          badge: MAT_CONFIG[matTab].title,
          summary: 'Muestra la composición constructiva de las viviendas censadas con valores reales en cada bloque.',
          steps: [
            { icon: Layers, title: 'Escala Legible vs Real', text: 'Legible suaviza la desproporción para ver todos los valores; Real muestra el área exacta.' },
            { icon: Tag, title: 'Categorías INE', text: 'Clasificación oficial de materiales constructivos del Censo Básico 2024.' },
          ],
        }}
        allowSvgExport
        headerRight={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="segmented">
              <button type="button" className={treeScale === 'readable' ? 'active' : ''} onClick={() => setTreeScale('readable')}>
                Legible
              </button>
              <button type="button" className={treeScale === 'real' ? 'active' : ''} onClick={() => setTreeScale('real')}>
                Real
              </button>
            </div>
            <div className="segmented">
              <button type="button" className={matTab === 'paredes' ? 'active' : ''} onClick={() => setMatTab('paredes')}>
                Paredes ({matParedes.activeCount})
              </button>
              <button type="button" className={matTab === 'techo' ? 'active' : ''} onClick={() => setMatTab('techo')}>
                Techo ({matTecho.activeCount})
              </button>
              <button type="button" className={matTab === 'piso' ? 'active' : ''} onClick={() => setMatTab('piso')}>
                Piso ({matPiso.activeCount})
              </button>
            </div>
          </div>
        }
        extraTools={
          <EduPopover title={`Lectura de Materiales · ${meta.name}`} placement="up">
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Layers size={14} strokeWidth={2.2} />
                <strong>Materiales predominantes</strong>
              </div>
              <p>
                En {meta.name}, la categoría predominante en <strong>paredes</strong> concentra{' '}
                <mark>{fmtPct(matParedes.topPct)}</mark> ({matParedes.topLabel}); en <strong>techo</strong> alcanza{' '}
                <mark>{fmtPct(matTecho.topPct)}</mark> ({matTecho.topLabel}); y en <strong>piso</strong> llega a{' '}
                <mark>{fmtPct(matPiso.topPct)}</mark> ({matPiso.topLabel}).
              </p>
            </div>
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <GraduationCap size={14} strokeWidth={2.2} />
                <strong>¿Por qué un Treemap en lugar de gráficos de torta?</strong>
              </div>
              <p>
                Al existir entre <strong>7 y 13 categorías censales</strong> por componente constructivo, un Treemap
                aprovecha el 100% del rectángulo y permite comparar de inmediato la concentración del material dominante
                frente a los secundarios y materiales precarios.
              </p>
            </div>
          </EduPopover>
        }
      >
        <TreemapChart items={activeMat.items} height={205} scaleMode={treeScale} />
        <div className="stat-ledger no-bottom cols-3 u-mt-8">
          <div className="ledger-item">
            <span className="ledger-lbl"><Layers size={12} strokeWidth={2.2} /> Predom. Paredes</span>
            <span className="ledger-val">{fmtPct(matParedes.topPct)}</span>
            <span className="ledger-sub">{matParedes.topLabel} · {fmtCompact(matParedes.topVal)} viv.</span>
          </div>
          <div className="ledger-item">
            <span className="ledger-lbl"><Home size={12} strokeWidth={2.2} /> Predom. Techo</span>
            <span className="ledger-val">{fmtPct(matTecho.topPct)}</span>
            <span className="ledger-sub">{matTecho.topLabel} · {fmtCompact(matTecho.topVal)} viv.</span>
          </div>
          <div className="ledger-item">
            <span className="ledger-lbl"><LayoutGrid size={12} strokeWidth={2.2} /> Predom. Piso</span>
            <span className="ledger-val">{fmtPct(matPiso.topPct)}</span>
            <span className="ledger-sub">{matPiso.topLabel} · {fmtCompact(matPiso.topVal)} viv.</span>
          </div>
        </div>
      </ChartPanel>
    </div>
  );
}
