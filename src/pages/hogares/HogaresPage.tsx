import './hogares.css';
import { useMemo } from 'react';
import { BedDouble, Car, DoorOpen, Home, PieChart, Refrigerator, Tag, Target, TrendingUp, Users, Wifi } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { DonutChart, HistogramChart, LollipopList } from '../../components/charts/SvgCharts';
import {
  filterRowsByGeo,
  fmtDec,
  fmtInt,
  fmtPct,
  getCatalogLabel,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';

const DORM_COLORS = ['#7C8494', '#C25943', '#397DC2', '#1B4F8A', '#0A83B8', '#1E7A4C'];

export default function HogaresPage() {
  const { geo } = useGeoParams();
  const qTer = useCensusTable('territorio');
  const qEst = useCensusTable('hogaresEstructura');
  const qEq = useCensusTable('hogaresEquipamiento');

  const data = useMemo(() => {
    const estRows = qEst.data || [];
    const eqRows = qEq.data || [];
    const terRows = qTer.data || [];
    return {
      est: sumColumns(filterRowsByGeo(estRows, geo)),
      eq: sumColumns(filterRowsByGeo(eqRows, geo)),
      eqNat: sumColumns(eqRows),
      ter: sumColumns(filterRowsByGeo(terRows, geo)),
    };
  }, [qEst.data, qEq.data, qTer.data, geo]);

  if (qEst.isLoading || qEq.isLoading) return <PageLoading />;
  if (qEst.error) return <PageError message={(qEst.error as Error).message} onRetry={() => qEst.refetch()} />;
  if (qEq.error) return <PageError message={(qEq.error as Error).message} onRetry={() => qEq.refetch()} />;

  const { est, eq, eqNat, ter } = data;
  const totH = num(est, 'total_hogares') || 1;
  const totHNat = num(eqNat, 'total_hogares') || 1;
  const persHogar = safeDiv(num(ter, 'total_personas'), totH);

  const tamano = [
    num(est, 'tamano_clase__k1'),
    num(est, 'tamano_clase__k2'),
    num(est, 'tamano_clase__k3'),
    num(est, 'tamano_clase__k4'),
    num(est, 'tamano_clase__k5'),
    num(est, 'tamano_clase__k6mas'),
  ];
  const cuartos = [
    num(est, 'cuartos_dormir__0'),
    num(est, 'cuartos_dormir__1'),
    num(est, 'cuartos_dormir__2'),
    num(est, 'cuartos_dormir__3'),
    num(est, 'cuartos_dormir__4'),
    num(est, 'cuartos_dormir__5mas'),
  ];
  const cuartosTot = cuartos.reduce((a, b) => a + b, 0) || totH;

  const tipoHogarSegs = [
    { label: 'Nuclear', value: num(est, 'tipo_hogar__nuc'), color: 'var(--accent-ink)' },
    { label: 'Extendido', value: num(est, 'tipo_hogar__ext'), color: '#0A83B8' },
    { label: 'Unipersonal', value: num(est, 'tipo_hogar__uni'), color: 'var(--status-ok)' },
    { label: 'Compuesto', value: num(est, 'tipo_hogar__comp'), color: '#B56C18' },
  ];

  const banoPct = safeDiv(num(est, 'bano_ducha_exclusivo__1'), num(est, 'bano_ducha_exclusivo__1') + num(est, 'bano_ducha_exclusivo__2'));
  const cocPct = safeDiv(num(est, 'cocina_exclusiva__1'), num(est, 'cocina_exclusiva__1') + num(est, 'cocina_exclusiva__2'));

  const buildLollipops = (pairs: Array<[string, string]>) =>
    pairs.map(([k, label]) => ({
      key: k,
      label,
      pct: safeDiv(num(eq, k), totH),
      natPct: safeDiv(num(eqNat, k), totHNat),
    }));

  const renderDonutCard = (title: string, group: string, prefix: string, count: number, palette: string[], info: string) => {
    const entries = Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`)
      .map((k) => ({ key: k, val: num(est, k) }))
      .filter((x) => x.val > 0)
      .sort((a, b) => b.val - a.val)
      .slice(0, 4);
    const sum = entries.reduce((s, x) => s + x.val, 0) || 1;
    const segs = entries.map((x, i) => ({
      label: getCatalogLabel(group, x.key).replace(/^.*código /i, 'Cód. '),
      value: x.val,
      color: palette[i % palette.length],
    }));
    return (
      <ChartPanel
        title={title}
        description="Principales categorías codificadas."
        info={{
          title,
          badge: 'Top 4 códigos',
          visual: {
            kind: 'legend',
            items: segs.slice(0, 3).map((s) => ({ label: s.label, color: s.color })),
          },
          summary: info,
          steps: [
            { icon: PieChart, title: 'Categoría dominante', text: 'El centro muestra el porcentaje del régimen o fuente principal.' },
            { icon: Tag, title: 'Diccionario INE', text: 'Etiquetas vinculadas a catalogo.json para actualización directa.' },
          ],
        }}
        allowSvgExport
      >
        <div className="donut-wrap">
          <DonutChart segments={segs} centerTop={segs[0] ? fmtPct(segs[0].value / sum, 0) : '0%'} centerBottom="predom." />
          <div className="donut-legend">
            {segs.map((s) => (
              <div key={s.label} className="hbar-head">
                <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                <span className="hbar-nums"><strong>{fmtPct(s.value / sum)}</strong></span>
              </div>
            ))}
          </div>
        </div>
      </ChartPanel>
    );
  };

  return (
    <div className="stack">
      <div className="grid-2">
        <ChartPanel
          title="Tamaño del Hogar (Integrantes)"
          description="Histograma de hogares según número de personas."
          info={{
            title: 'Tamaño del Hogar',
            badge: `Pers./Hogar: ${fmtDec(persHogar)}`,
            summary: 'Distribución de los hogares censados según la cantidad de personas que los integran.',
            steps: [
              { icon: Users, title: 'De 1 a 6+ personas', text: 'Permite ver el peso de hogares unipersonales frente a familias numerosas.' },
              { icon: TrendingUp, title: 'Tamaño promedio', text: 'La tira inferior destaca el promedio y los extremos (1 vs 6+).' },
            ],
            formula: {
              label: 'Personas por Hogar',
              expr: 'Total Personas ÷ Total Hogares',
            },
          }}
          allowSvgExport
        >
          <HistogramChart labels={['1 pers.', '2 pers.', '3 pers.', '4 pers.', '5 pers.', '6+ pers.']} values={tamano} totalForPct={totH} />
          <div className="stat-ledger no-bottom cols-4 u-mt-8">
            <div className="ledger-item"><span className="ledger-lbl">Total Hogares</span><span className="ledger-val">{fmtInt(totH)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Pers./Hogar</span><span className="ledger-val">{fmtDec(persHogar)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">Unipersonales</span><span className="ledger-val">{fmtPct(tamano[0] / totH)}</span></div>
            <div className="ledger-item"><span className="ledger-lbl">6+ Personas</span><span className="ledger-val">{fmtPct(tamano[5] / totH)}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel
          title="Tipo de Hogar, Privacidad y Cuartos"
          description="Composición familiar, baño/cocina exclusivos y dormitorios."
          info={{
            title: 'Estructura del Hogar',
            badge: `Base: ${fmtInt(totH)}`,
            visual: {
              kind: 'legend',
              items: tipoHogarSegs.map((s) => ({ label: s.label, color: s.color })),
            },
            summary: 'Integra la tipología familiar, privacidad sanitaria y disponibilidad de dormitorios.',
            steps: [
              { icon: Home, title: 'Tipo de hogar', text: 'Diferencia hogares nucleares, extendidos, unipersonales y compuestos.' },
              { icon: DoorOpen, title: 'Uso exclusivo', text: 'Mide hogares que no comparten baño ni cocina con otros hogares.' },
              { icon: BedDouble, title: 'Cuartos para dormir', text: 'Barra inferior de 0 a 5+ dormitorios para detectar hacinamiento.' },
            ],
          }}
          allowSvgExport
        >
          <div className="donut-wrap u-mb-12">
            <DonutChart segments={tipoHogarSegs} centerTop={fmtDec(persHogar)} centerBottom="pers./hogar" />
            <div className="donut-legend">
              {tipoHogarSegs.map((s) => (
                <div key={s.label} className="hbar-head">
                  <span><span className="swatch" style={{ background: s.color }} /> {s.label}</span>
                  <span className="hbar-nums">{fmtPct(s.value / totH)}</span>
                </div>
              ))}
              <div className="stat-ledger no-bottom u-mt-4">
                <div className="ledger-item"><span className="ledger-lbl">Baño exclusivo</span><span className="ledger-val">{fmtPct(banoPct)}</span></div>
                <div className="ledger-item"><span className="ledger-lbl">Cocina exclusiva</span><span className="ledger-val">{fmtPct(cocPct)}</span></div>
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

      <div className="grid-3">
        <ChartPanel
          title="Conectividad y TIC"
          description="% hogares (línea = Nacional)"
          info={{
            title: 'Conectividad y TIC',
            badge: '% hogares',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Territorio activo', color: 'var(--accent-ink)' },
                { label: 'Promedio nacional', color: 'var(--ink-primary)' },
              ],
            },
            summary: 'Porcentaje de hogares con acceso a telecomunicaciones y equipos TIC.',
            steps: [
              { icon: Wifi, title: 'Leer el punto', text: 'El círculo azul marca el porcentaje del territorio seleccionado.' },
              { icon: Target, title: 'Referencia nacional', text: 'La línea vertical muestra la media de Venezuela para contrastar.' },
            ],
          }}
        >
          <LollipopList
            items={buildLollipops([
              ['tec_televisor__1', 'Televisor'],
              ['tec_movil__1', 'Teléfono móvil'],
              ['tec_tv_suscripcion__1', 'TV suscripción'],
              ['tec_telefono_fijo__1', 'Teléfono fijo'],
              ['tec_internet__1', 'Internet'],
              ['tec_computadora__1', 'Computadora'],
            ])}
          />
        </ChartPanel>
        <ChartPanel
          title="Electrodomésticos"
          description="Penetración en el hogar"
          info={{
            title: 'Electrodomésticos',
            badge: '% hogares',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Territorio activo', color: 'var(--accent-ink)' },
                { label: 'Promedio nacional', color: 'var(--ink-primary)' },
              ],
            },
            summary: 'Penetración de artefactos esenciales del hogar frente al promedio nacional.',
            steps: [
              { icon: Refrigerator, title: 'Equipamiento', text: 'Refleja disponibilidad de nevera, cocina, lavadora, radio y aire.' },
              { icon: Target, title: 'Brecha rápida', text: 'Si el punto está a la derecha de la marca, supera al país.' },
            ],
          }}
        >
          <LollipopList
            items={buildLollipops([
              ['art_nevera__1', 'Nevera'],
              ['art_cocina__1', 'Cocina'],
              ['art_lavadora__1', 'Lavadora'],
              ['art_radio__1', 'Radio'],
              ['art_aire__1', 'Aire acond.'],
              ['art_microondas__1', 'Microondas'],
            ])}
          />
        </ChartPanel>
        <ChartPanel
          title="Movilidad"
          description="Disponibilidad de vehículos"
          info={{
            title: 'Movilidad del Hogar',
            badge: '% hogares',
            visual: {
              kind: 'legend',
              items: [
                { label: 'Territorio activo', color: 'var(--accent-ink)' },
                { label: 'Promedio nacional', color: 'var(--ink-primary)' },
              ],
            },
            summary: 'Disponibilidad de vehículos particulares (carro, bicicleta, moto) por hogar.',
            steps: [
              { icon: Car, title: 'Parque vehicular', text: 'Mide el porcentaje de hogares que disponen de cada medio.' },
              { icon: Target, title: 'Contraste nacional', text: 'Compara el punto del territorio con la línea vertical del país.' },
            ],
          }}
        >
          <LollipopList
            items={buildLollipops([
              ['veh_carro__1', 'Carro'],
              ['veh_bicicleta__1', 'Bicicleta'],
              ['veh_moto__1', 'Moto'],
            ])}
          />
        </ChartPanel>
      </div>

      <div className="grid-3">
        {renderDonutCard('Tenencia del Hogar', 'tenencia', 'tenencia__', 6, ['#16447A', '#248DB8', '#5AB4C8', '#B56C18'], 'Régimen de propiedad o tenencia de la vivienda ocupada por el hogar.')}
        {renderDonutCard('Combustible de Cocina', 'combustible_cocina', 'combustible_cocina__', 6, ['#1E7A4C', '#3FA673', '#B56C18', '#C25943'], 'Fuente principal de energía utilizada para cocinar en el hogar.')}
        {renderDonutCard('Agua para Beber', 'agua_beber', 'agua_beber__', 7, ['#0A83B8', '#248DB8', '#5AB4C8', '#1B4F8A'], 'Fuente principal de agua utilizada para consumo humano en el hogar.')}
      </div>
    </div>
  );
}
