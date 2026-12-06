import './hogares.css';
import { useMemo, useState } from 'react';
import {
  BedDouble,
  Calculator,
  Car,
  DoorOpen,
  Droplets,
  Flame,
  GraduationCap,
  Home,
  KeyRound,
  Map as MapIcon,
  MousePointerClick,
  Refrigerator,
  Tag,
  Target,
  TrendingUp,
  Users,
  Wifi,
} from 'lucide-react';
import { DumbbellChart, type DumbbellRow } from '../../components/charts/AdvancedCharts';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import { ChoroplethMap, DonutChart, HistogramChart } from '../../components/charts/SvgCharts';
import {
  filterRowsByGeo,
  fmtCompact,
  fmtDec,
  fmtInt,
  fmtPct,
  getCatalogLabel,
  getTerritoryMeta,
  groupRowsByKey,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable, useGeoAdmin1, useGeoAdmin2, useGeoAdmin3 } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';

const DORM_COLORS = ['#7C8494', '#C25943', '#397DC2', '#1B4F8A', '#0A83B8', '#1E7A4C'];

type EquipTab = 'tic' | 'elec' | 'mov' | 'all';

const TIC_ITEMS: Array<[string, string]> = [
  ['tec_televisor__1', 'Televisor'],
  ['tec_movil__1', 'Teléfono móvil'],
  ['tec_tv_suscripcion__1', 'TV suscripción'],
  ['tec_telefono_fijo__1', 'Teléfono fijo'],
  ['tec_internet__1', 'Internet'],
  ['tec_computadora__1', 'Computadora'],
];
const ELEC_ITEMS: Array<[string, string]> = [
  ['art_nevera__1', 'Nevera'],
  ['art_cocina__1', 'Cocina'],
  ['art_lavadora__1', 'Lavadora'],
  ['art_radio__1', 'Radio'],
  ['art_aire__1', 'Aire acond.'],
  ['art_microondas__1', 'Microondas'],
];
const MOV_ITEMS: Array<[string, string]> = [
  ['veh_carro__1', 'Carro'],
  ['veh_bicicleta__1', 'Bicicleta'],
  ['veh_moto__1', 'Moto'],
];
const ALL_EQUIP: Array<[string, string]> = [...TIC_ITEMS, ...ELEC_ITEMS, ...MOV_ITEMS];

export default function HogaresPage() {
  const { geo, setGeo, resetGeo } = useGeoParams();
  const [equipTab, setEquipTab] = useState<EquipTab>('tic');
  const [mapEquipKey, setMapEquipKey] = useState<string>('tec_internet__1');

  const qTer = useCensusTable('territorio');
  const qEst = useCensusTable('hogaresEstructura');
  const qEq = useCensusTable('hogaresEquipamiento');
  const qAdm1 = useGeoAdmin1();
  const qAdm2 = useGeoAdmin2(Boolean(geo.ent));
  const qAdm3 = useGeoAdmin3(Boolean(geo.mun));

  const data = useMemo(() => {
    const estRows = qEst.data || [];
    const eqRows = qEq.data || [];
    const terRows = qTer.data || [];
    return {
      est: sumColumns(filterRowsByGeo(estRows, geo)),
      estNat: sumColumns(estRows),
      eq: sumColumns(filterRowsByGeo(eqRows, geo)),
      eqNat: sumColumns(eqRows),
      ter: sumColumns(filterRowsByGeo(terRows, geo)),
      meta: getTerritoryMeta(terRows.length ? terRows : estRows, geo),
    };
  }, [qEst.data, qEq.data, qTer.data, geo]);

  const levelKeyField: 'cod_entidad' | 'cod_municipio' | 'cod_parroquia' = geo.mun
    ? 'cod_parroquia'
    : geo.ent
      ? 'cod_municipio'
      : 'cod_entidad';
  const eqRowsAll = qEq.data || [];
  const eqByCode = useMemo(() => groupRowsByKey(eqRowsAll, levelKeyField), [eqRowsAll, levelKeyField]);

  if (qEst.isLoading || qEq.isLoading || qAdm1.isLoading) return <PageLoading />;
  if (qEst.error) return <PageError message={(qEst.error as Error).message} onRetry={() => qEst.refetch()} />;
  if (qEq.error) return <PageError message={(qEq.error as Error).message} onRetry={() => qEq.refetch()} />;

  const { est, estNat, eq, eqNat, ter, meta } = data;
  const totH = num(est, 'total_hogares') || 1;
  const totHNat = num(eqNat, 'total_hogares') || 1;
  const persHogar = safeDiv(num(ter, 'total_personas'), totH);

  const tamanoLabels = ['1 pers.', '2 pers.', '3 pers.', '4 pers.', '5 pers.', '6+ pers.'];
  const tamano = [
    num(est, 'tamano_clase__k1'),
    num(est, 'tamano_clase__k2'),
    num(est, 'tamano_clase__k3'),
    num(est, 'tamano_clase__k4'),
    num(est, 'tamano_clase__k5'),
    num(est, 'tamano_clase__k6mas'),
  ];
  const modalTamIdx = tamano.reduce((best, v, i) => (v > tamano[best] ? i : best), 0);

  const cuartos = [
    num(est, 'cuartos_dormir__0'),
    num(est, 'cuartos_dormir__1'),
    num(est, 'cuartos_dormir__2'),
    num(est, 'cuartos_dormir__3'),
    num(est, 'cuartos_dormir__4'),
    num(est, 'cuartos_dormir__5mas'),
  ];
  const cuartosTot = cuartos.reduce((a, b) => a + b, 0) || totH;
  const avgDorm = (cuartos[1] * 1 + cuartos[2] * 2 + cuartos[3] * 3 + cuartos[4] * 4 + cuartos[5] * 5.2) / cuartosTot;
  const persPerDorm = safeDiv(persHogar, Math.max(avgDorm, 0.5));
  const pctLowDorm = (cuartos[0] + cuartos[1]) / cuartosTot;

  const tipoHogarSegs = [
    { label: 'Nuclear', value: num(est, 'tipo_hogar__nuc'), color: 'var(--accent-ink)' },
    { label: 'Extendido', value: num(est, 'tipo_hogar__ext'), color: '#0A83B8' },
    { label: 'Unipersonal', value: num(est, 'tipo_hogar__uni'), color: 'var(--status-ok)' },
    { label: 'Compuesto', value: num(est, 'tipo_hogar__comp'), color: '#B56C18' },
  ];

  const banoPct = safeDiv(num(est, 'bano_ducha_exclusivo__1'), num(est, 'bano_ducha_exclusivo__1') + num(est, 'bano_ducha_exclusivo__2'));
  const cocPct = safeDiv(num(est, 'cocina_exclusiva__1'), num(est, 'cocina_exclusiva__1') + num(est, 'cocina_exclusiva__2'));

  const movilPct = safeDiv(num(eq, 'tec_movil__1'), totH);
  const internetPct = safeDiv(num(eq, 'tec_internet__1'), totH);
  const neveraPct = safeDiv(num(eq, 'art_nevera__1'), totH);
  const carroPct = safeDiv(num(eq, 'veh_carro__1'), totH);
  const motoPct = safeDiv(num(eq, 'veh_moto__1'), totH);
  const brechaDigitalPP = (movilPct - internetPct) * 100;

  const activePairs =
    equipTab === 'tic'
      ? TIC_ITEMS
      : equipTab === 'elec'
        ? ELEC_ITEMS
        : equipTab === 'mov'
          ? MOV_ITEMS
          : ALL_EQUIP;

  const mapEquipLabel = ALL_EQUIP.find(([k]) => k === mapEquipKey)?.[1] || 'Internet';
  const labelToKey = new Map(ALL_EQUIP.map(([k, lbl]) => [lbl, k]));

  const dumbbellRows: DumbbellRow[] = activePairs
    .map(([k, label]) => {
      const val = safeDiv(num(eq, k), totH) * 100;
      const natVal = safeDiv(num(eqNat, k), totHNat) * 100;
      return {
        label,
        aVal: val,
        bVal: natVal,
        aTip: `${label} · ${meta.name}: ${val.toFixed(1)}% (${fmtInt(num(eq, k))} hogares) · Clic para ver en mapa`,
        bTip: `${label} · Nacional: ${natVal.toFixed(1)}%`,
      };
    })
    .sort((a, b) => b.aVal - a.aVal);

  // Mapa interactivo conectado al ítem seleccionado en Equipamiento/TIC/Movilidad
  const isParZoom = Boolean(geo.mun && qAdm3.data?.data[geo.mun]);
  const isMunZoom = !isParZoom && Boolean(geo.ent && qAdm2.data?.data[geo.ent]);

  let viewBox = qAdm1.data?.viewBox || '0 0 720 580';
  let mapTitle = `Mapa de Equipamiento: ${mapEquipLabel}`;
  let selectedCode = '';
  let onSelect = (cod: string) => setGeo({ ent: cod, mun: '', par: '' });
  let features: Array<{ cod: string; name: string; d: string; val: number; hasData: boolean }> = [];

  const calcEquipRate = (sub: typeof eqRowsAll) => {
    const s = sumColumns(sub);
    const h = num(s, 'total_hogares');
    return { val: safeDiv(num(s, mapEquipKey), h), hasData: sub.length > 0 && h > 0 };
  };

  if (isParZoom && qAdm3.data) {
    viewBox = qAdm3.data.viewBox;
    mapTitle = `${mapEquipLabel} · Mun. ${meta.munName}`;
    selectedCode = geo.par;
    onSelect = (cod) => setGeo({ par: cod });
    features = (qAdm3.data.data[geo.mun] || []).map((f) => {
      const r = calcEquipRate(eqByCode.get(f.cod) || []);
      return { ...f, ...r };
    });
  } else if (isMunZoom && qAdm2.data) {
    viewBox = qAdm2.data.viewBox;
    mapTitle = `${mapEquipLabel} en ${meta.entName}`;
    onSelect = (cod) => setGeo({ mun: cod, par: '' });
    features = (qAdm2.data.data[geo.ent] || []).map((f) => {
      const r = calcEquipRate(eqByCode.get(f.cod) || []);
      return { ...f, ...r };
    });
  } else if (qAdm1.data) {
    features = qAdm1.data.data.map((f) => {
      const r = calcEquipRate(eqByCode.get(f.cod) || []);
      return { ...f, ...r };
    });
  }

  let missingNotice: string | undefined;
  if (geo.mun) {
    const mapCodes = new Set(features.map((f) => f.cod));
    const missing = filterRowsByGeo(eqRowsAll, { ent: geo.ent, mun: geo.mun, par: '' }).filter(
      (r) => !mapCodes.has(r.cod_parroquia) && Number(r.total_hogares || 0) > 0
    ).length;
    if (missing > 0) {
      missingNotice = `${missing} ${missing === 1 ? 'parroquia sin polígono' : 'parroquias sin polígono'} · usa el selector superior`;
    }
  }

  const renderCategoryCard = (
    title: string,
    group: string,
    prefix: string,
    count: number,
    color: string,
    summary: string,
    Icon: typeof KeyRound
  ) => {
    const keys = Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
    const sum = keys.reduce((s, k) => s + num(est, k), 0) || 1;
    const natSum = keys.reduce((s, k) => s + num(estNat, k), 0) || 1;
    const items = keys
      .map((k) => ({
        key: k,
        label: getCatalogLabel(group, k).replace(/^.*código /i, 'Cód. '),
        fullLabel: getCatalogLabel(group, k),
        val: num(est, k),
        pct: num(est, k) / sum,
        natPct: num(estNat, k) / natSum,
      }))
      .filter((x) => x.val > 0 || x.natPct > 0.001)
      .sort((a, b) => b.val - a.val);
    const maxP = Math.max(...items.map((x) => Math.max(x.pct, x.natPct)), 0.01);

    return (
      <ChartPanel
        title={title}
        description={`${items.length} categorías registradas frente al promedio nacional (|).`}
        info={{
          title,
          badge: `${items.length} categorías`,
          visual: {
            kind: 'legend',
            items: [
              { label: meta.name, color },
              { label: 'Promedio Nacional', color: 'var(--ink-primary)' },
            ],
          },
          summary,
          steps: [
            { icon: Tag, title: 'Cobertura completa', text: 'Incluye todas las categorías con hogares registrados, sin recortes.' },
            { icon: Target, title: 'Referencia nacional', text: 'La marca vertical indica el promedio de Venezuela.' },
          ],
        }}
        extraTools={
          <EduPopover title={`Lectura · ${title} (${meta.name})`} placement="up">
            <div className="edu-pop-section">
              <div className="edu-pop-sec-head">
                <Icon size={14} strokeWidth={2.2} />
                <strong>Categoría predominante</strong>
              </div>
              <p>
                {summary} En {meta.name}, sobre <mark>{fmtInt(sum)} hogares</mark>, predomina{' '}
                <strong>{items[0]?.fullLabel || '—'}</strong> con <mark>{fmtPct(items[0]?.pct || 0)}</mark> (vs{' '}
                <mark>{fmtPct(items[0]?.natPct || 0)}</mark> nacional).
              </p>
            </div>
          </EduPopover>
        }
      >
        <div className="hog-cat-list">
          {items.map((it) => (
            <div key={it.key} className="hbar-item">
              <div className="hbar-head">
                <span className="hbar-label">{it.label}</span>
                <span className="hbar-nums">
                  <strong>{fmtPct(it.pct)}</strong> · {fmtCompact(it.val)}{' '}
                  <span className="u-muted-70">(Nac: {fmtPct(it.natPct)})</span>
                </span>
              </div>
              <div className="bar-track bar-track-md">
                <div className="bar-fill" style={{ width: `${(it.pct / maxP) * 100}%`, background: color }} />
                <div className="bar-ref-line" style={{ left: `${(it.natPct / maxP) * 100}%` }} title={`Promedio nacional: ${fmtPct(it.natPct)}`} />
              </div>
            </div>
          ))}
        </div>
      </ChartPanel>
    );
  };

  return (
    <div className="hog-page">
      <div className="grid-2 grid-stretch">
        <ChartPanel
          title="Tamaño del Hogar (Integrantes)"
          description="Histograma con barra modal resaltada en azul marino."
          info={{
            title: 'Tamaño del Hogar',
            badge: `Moda: ${tamanoLabels[modalTamIdx]}`,
            summary: 'Distribución de los hogares censados según la cantidad de personas que los integran.',
            steps: [
              { icon: Users, title: 'Barra modal', text: 'La barra más oscura señala el tamaño de hogar más frecuente.' },
              { icon: TrendingUp, title: 'Extremos familiares', text: 'Contrasta hogares unipersonales frente a familias de 6 o más personas.' },
            ],
            formula: {
              label: 'Personas por Hogar',
              expr: 'Total Personas ÷ Total Hogares',
            },
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura de Tamaño del Hogar · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Users size={14} strokeWidth={2.2} />
                  <strong>Composición por integrantes</strong>
                </div>
                <p>
                  En {meta.name} se censaron <mark>{fmtInt(totH)} hogares</mark> con un promedio de{' '}
                  <mark>{fmtDec(persHogar)} personas por hogar</mark>. El tamaño más frecuente (moda) es de{' '}
                  <mark>{tamanoLabels[modalTamIdx]}</mark> (<mark>{fmtPct(tamano[modalTamIdx] / totH)}</mark>), mientras
                  que los hogares unipersonales representan <mark>{fmtPct(tamano[0] / totH)}</mark> y los de 6+
                  integrantes <mark>{fmtPct(tamano[5] / totH)}</mark>.
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Calculator size={14} strokeWidth={2.2} />
                  <strong>Fórmula del promedio</strong>
                </div>
                <div className="edu-pop-formula">
                  Personas / Hogar = Población Total ÷ Total de Hogares
                </div>
              </div>
            </EduPopover>
          }
        >
          <HistogramChart labels={tamanoLabels} values={tamano} totalForPct={totH} highlightModal className="hog-hist-svg" />
          <div className="stat-ledger no-bottom cols-4 u-mt-8">
            <div className="ledger-item"><span className="ledger-lbl">Total Hogares</span><span className="ledger-val">{fmtInt(totH)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Pers./Hogar</span><span className="ledger-val">{fmtDec(persHogar)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Hogar Modal</span><span className="ledger-val">{tamanoLabels[modalTamIdx]}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">6+ Personas</span><span className="ledger-val">{fmtPct(tamano[5] / totH)}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel
          className="hog-donut-panel"
          title="Tipo de Hogar, Privacidad y Dormitorios"
          description="Composición familiar, uso exclusivo y relación personas/dormitorio."
          info={{
            title: 'Estructura y Espacio',
            badge: `Base: ${fmtInt(totH)}`,
            visual: {
              kind: 'legend',
              items: tipoHogarSegs.map((s) => ({ label: s.label, color: s.color })),
            },
            summary: 'Integra la tipología familiar, privacidad sanitaria y disponibilidad de dormitorios.',
            steps: [
              { icon: Home, title: 'Tipo de hogar', text: 'Diferencia hogares nucleares, extendidos, unipersonales y compuestos.' },
              { icon: DoorOpen, title: 'Uso exclusivo', text: 'Mide hogares que no comparten baño ni cocina con otros hogares.' },
              { icon: BedDouble, title: 'Presión habitacional', text: 'Cruza personas por hogar con dormitorios para estimar densidad.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura de Espacio y Privacidad · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <BedDouble size={14} strokeWidth={2.2} />
                  <strong>Presión habitacional estimada</strong>
                </div>
                <p>
                  En {meta.name} se estima un promedio de <mark>{fmtDec(persPerDorm, 2)} personas por dormitorio</mark>,
                  y el <mark>{fmtPct(pctLowDorm)}</mark> de los hogares dispone de <strong>0 o 1 cuarto para dormir</strong>.
                  En privacidad sanitaria, <mark>{fmtPct(banoPct)}</mark> cuenta con baño exclusivo y{' '}
                  <mark>{fmtPct(cocPct)}</mark> con cocina exclusiva.
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Uso en diagnóstico de hacinamiento</strong>
                </div>
                <p>
                  Una alta proporción de hogares en <code>0–1 dormitorios</code> combinada con un tamaño promedio
                  superior a 3.5 personas por hogar señala presión habitacional y necesidad de políticas de vivienda.
                </p>
              </div>
            </EduPopover>
          }
        >
          <div className="donut-wrap u-mb-10">
            <DonutChart segments={tipoHogarSegs} centerTop={fmtDec(persPerDorm, 2)} centerBottom="pers./dorm." />
            <div className="donut-legend">
              {tipoHogarSegs.map((s) => (
                <div key={s.label} className="hbar-head">
                  <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                  <span className="hbar-nums"><strong>{fmtPct(s.value / totH)}</strong></span>
                </div>
              ))}
              <div className="stat-ledger no-bottom cols-3 u-mt-6">
                <div className="ledger-item"><span className="ledger-lbl">Baño excl.</span><span className="ledger-val ledger-val-sm">{fmtPct(banoPct)}</span></div>
                <div className="ledger-item"><span className="ledger-lbl">Cocina excl.</span><span className="ledger-val ledger-val-sm">{fmtPct(cocPct)}</span></div>
                <div className="ledger-item"><span className="ledger-lbl">0–1 dorm.</span><span className="ledger-val ledger-val-sm">{fmtPct(pctLowDorm)}</span></div>
              </div>
            </div>
          </div>
          <div className="u-divider-top">
            <div className="hbar-head u-mb-6">
              <span className="ledger-lbl">Cuartos para Dormir (% de hogares)</span>
            </div>
            <div className="stacked-bar stacked-bar-sm u-mb-8">
              {cuartos.map((v, i) => (
                <div
                  key={i}
                  className="stacked-seg"
                  style={{ width: `${(v / cuartosTot) * 100}%`, background: DORM_COLORS[i] }}
                  title={`${i === 5 ? '5+' : i} dorm.: ${fmtPct(v / cuartosTot)} (${fmtInt(v)})`}
                />
              ))}
            </div>
            <div className="stat-ledger no-bottom cols-6 u-pt-4">
              {['0', '1', '2', '3', '4', '5+'].map((lbl, i) => (
                <div key={lbl} className="ledger-item">
                  <span className="ledger-lbl">{lbl} dorm.</span>
                  <span className="ledger-val ledger-val-sm">{fmtPct(cuartos[i] / cuartosTot)}</span>
                </div>
              ))}
            </div>
          </div>
        </ChartPanel>
      </div>

      <div className="hog-mid-grid">
        <ChartPanel
          title="Equipamiento, TIC y Movilidad vs Nacional"
          description="Haz clic en cualquier fila para verla en el mapa · Verde supera al país."
          info={{
            title: 'Dumbbell de Equipamiento',
            badge: '15 indicadores',
            visual: {
              kind: 'legend',
              items: [
                { label: meta.name, color: 'var(--accent-ink)' },
                { label: 'Promedio Nacional', color: 'var(--ink-tertiary)' },
              ],
            },
            summary: 'Conecta el porcentaje del territorio con el promedio nacional y sincroniza el mapa de la derecha.',
            steps: [
              { icon: Wifi, title: 'TIC y Conectividad', text: 'Compara acceso a móvil, internet, TV, computadora y teléfono fijo.' },
              { icon: Refrigerator, title: 'Electrodomésticos', text: 'Penetración de nevera, cocina, lavadora, radio, aire y microondas.' },
              { icon: Car, title: 'Movilidad', text: 'Disponibilidad de carro, moto y bicicleta por hogar.' },
            ],
          }}
          allowSvgExport
          headerRight={
            <div className="segmented">
              <button type="button" className={equipTab === 'tic' ? 'active' : ''} onClick={() => setEquipTab('tic')}>TIC (6)</button>
              <button type="button" className={equipTab === 'elec' ? 'active' : ''} onClick={() => setEquipTab('elec')}>Artef. (6)</button>
              <button type="button" className={equipTab === 'mov' ? 'active' : ''} onClick={() => setEquipTab('mov')}>Mov. (3)</button>
              <button type="button" className={equipTab === 'all' ? 'active' : ''} onClick={() => setEquipTab('all')}>Todos</button>
            </div>
          }
          extraTools={
            <EduPopover title={`Lectura de Brecha Digital y Equipamiento · ${meta.name}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Wifi size={14} strokeWidth={2.2} />
                  <strong>Brecha digital (móvil vs internet residencial)</strong>
                </div>
                <p>
                  En {meta.name}, <mark>{fmtPct(movilPct)}</mark> de los hogares posee teléfono móvil frente a{' '}
                  <mark>{fmtPct(internetPct)}</mark> con internet en el hogar, lo que genera una <strong>brecha digital</strong>{' '}
                  de <mark>{brechaDigitalPP.toFixed(1)} pp</mark> de hogares conectados únicamente por vía celular.
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <Target size={14} strokeWidth={2.2} />
                  <strong>Equipamiento esencial y movilidad</strong>
                </div>
                <p>
                  El <mark>{fmtPct(neveraPct)}</mark> de los hogares dispone de nevera; en movilidad particular,{' '}
                  <mark>{fmtPct(carroPct)}</mark> tiene carro frente a <mark>{fmtPct(motoPct)}</mark> con moto. Haz
                  clic en cualquier fila para mapear su distribución geográfica en el panel derecho.
                </p>
              </div>
            </EduPopover>
          }
        >
          <DumbbellChart
            rows={dumbbellRows}
            min={0}
            max={100}
            aLabel={meta.name}
            bLabel="Promedio Nacional"
            aColor="var(--accent-ink)"
            bColor="var(--ink-tertiary)"
            colorBySign
            compact={equipTab === 'all'}
            selectedLabel={mapEquipLabel}
            onRowClick={(r) => {
              const key = labelToKey.get(r.label);
              if (key) setMapEquipKey(key);
            }}
          />
          <div className="stat-ledger no-bottom cols-4 u-mt-8">
            <div className="ledger-item"><span className="ledger-lbl">Brecha Digital</span><span className="ledger-val ledger-val-sm">{brechaDigitalPP.toFixed(1)} pp</span><span className="ledger-sub">Móvil − Internet</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Internet</span><span className="ledger-val ledger-val-sm">{fmtPct(internetPct)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Nevera</span><span className="ledger-val ledger-val-sm">{fmtPct(neveraPct)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Carro / Moto</span><span className="ledger-val ledger-val-sm">{fmtPct(carroPct)} / {fmtPct(motoPct)}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel
          className="map-panel"
          title={mapTitle}
          info={{
            title: 'Mapa de Equipamiento',
            badge: mapEquipLabel,
            visual: {
              kind: 'gradient',
              colors: ['var(--map-0)', 'var(--map-1)', 'var(--map-2)', 'var(--map-3)', 'var(--map-4)'],
              minLabel: 'Menor %',
              maxLabel: 'Mayor %',
            },
            summary: `Porcentaje de hogares con ${mapEquipLabel.toLowerCase()} por unidad territorial.`,
            steps: [
              { icon: MapIcon, title: 'Sincronizado con Dumbbell', text: 'Haz clic en cualquier ítem de la izquierda para cambiar el mapa.' },
              { icon: MousePointerClick, title: 'Zoom territorial', text: 'Haz clic en estados o municipios para bajar hasta parroquias.' },
            ],
          }}
          allowSvgExport
          extraTools={
            <EduPopover title={`Lectura Geográfica · ${mapEquipLabel}`}>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <MapIcon size={14} strokeWidth={2.2} />
                  <strong>Distribución territorial de {mapEquipLabel}</strong>
                </div>
                <p>
                  En {meta.name}, el <mark>{fmtPct(safeDiv(num(eq, mapEquipKey), totH))}</mark> de los hogares dispone
                  de <strong>{mapEquipLabel.toLowerCase()}</strong> ({fmtInt(num(eq, mapEquipKey))} hogares), frente al{' '}
                  <mark>{fmtPct(safeDiv(num(eqNat, mapEquipKey), totHNat))}</mark> del promedio nacional.
                </p>
              </div>
              <div className="edu-pop-section">
                <div className="edu-pop-sec-head">
                  <GraduationCap size={14} strokeWidth={2.2} />
                  <strong>Uso territorial</strong>
                </div>
                <p>
                  Cruzar el equipamiento del hogar en el mapa revela contrastes climáticos y urbanos (como mayor
                  penetración de aire acondicionado en regiones cálidas o internet fijo en ejes metropolitanos).
                </p>
              </div>
            </EduPopover>
          }
        >
          <ChoroplethMap
            viewBox={viewBox}
            features={features}
            esequibo={!isMunZoom && !isParZoom ? qAdm1.data?.esequibo : undefined}
            contextPaths={qAdm1.data?.context}
            lakePath={qAdm1.data?.lake}
            showContext={!isMunZoom && !isParZoom}
            selectedCode={selectedCode}
            onSelect={onSelect}
            formatVal={(v) => fmtPct(v)}
            metricLabel={mapEquipLabel}
            legendLabel={mapEquipLabel}
            missingNotice={missingNotice}
            levelKey={isParZoom ? `par-${geo.mun}` : isMunZoom ? `mun-${geo.ent}` : 'national'}
            levelDepth={isParZoom ? 2 : isMunZoom ? 1 : 0}
            backLabel={
              geo.par
                ? `Mun. ${meta.munName}`
                : isParZoom
                  ? meta.entName
                  : isMunZoom
                    ? 'Venezuela'
                    : undefined
            }
            onBack={
              geo.par
                ? () => setGeo({ ent: geo.ent, mun: geo.mun, par: '' })
                : isParZoom
                  ? () => setGeo({ ent: geo.ent, mun: '', par: '' })
                  : isMunZoom
                    ? resetGeo
                    : undefined
            }
            onReset={geo.ent ? resetGeo : undefined}
          />
        </ChartPanel>
      </div>

      <div className="grid-3 grid-stretch">
        {renderCategoryCard('Tenencia del Hogar', 'tenencia', 'tenencia__', 6, 'var(--accent-ink)', 'Régimen de propiedad o tenencia de la vivienda ocupada por el hogar.', KeyRound)}
        {renderCategoryCard('Combustible de Cocina', 'combustible_cocina', 'combustible_cocina__', 6, 'var(--status-ok)', 'Fuente principal de energía utilizada para cocinar en el hogar.', Flame)}
        {renderCategoryCard('Agua para Beber', 'agua_beber', 'agua_beber__', 7, '#0A83B8', 'Fuente principal de agua utilizada para consumo humano en el hogar.', Droplets)}
      </div>
    </div>
  );
}
