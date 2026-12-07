import './datos.css';
import { useMemo, useState } from 'react';
import { Database, FileSpreadsheet, GraduationCap, Search } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import { EduPopover } from '../../components/charts/EduPopover';
import {
  computeDemografia,
  computeServiciosRates,
  filterRowsByGeo,
  fmtDec,
  fmtInt,
  fmtPct,
  getTerritoryMeta,
  num,
  safeDiv,
  sumColumns,
} from '../../services/data/aggregator';
import { useCensusTable } from '../../hooks/useCensusQueries';
import { useGeoParams } from '../../hooks/useGeoParams';
import { exportRowsToCsv, exportRowsToExcel, type ExportColumn } from '../../services/export/exporters';

type DimKey = 'resumen' | 'demografia' | 'educacion' | 'vivienda' | 'servicios' | 'hogares' | 'todas';

interface DataRow {
  code: string;
  name: string;
  subCount: number;
  total_personas: number;
  total_viviendas: number;
  total_hogares: number;
  pers_hogar: number;
  hombres_pct: number;
  mujeres_pct: number;
  masculinidad: number;
  edad_mediana: number;
  pct_0_14: number;
  pct_15_64: number;
  pct_65_mas: number;
  envejecimiento: number;
  dependencia: number;
  alfa10: number;
  alfa15: number;
  alfa15_no: number;
  univ: number;
  univ_si: number;
  viv_ocup: number;
  viv_desoc: number;
  viv_const: number;
  casa_pct: number;
  apto_pct: number;
  rancho_pct: number;
  srv_idx: number;
  elec: number;
  agua: number;
  excretas: number;
  basura: number;
  gas: number;
  nuc_pct: number;
  bano_excl: number;
  internet: number;
  movil: number;
  brecha_digital: number;
  nevera: number;
  carro: number;
  moto: number;
}

type ColKey = keyof DataRow;

interface ColDef {
  key: ColKey;
  label: string;
  kind: 'int' | 'dec1' | 'dec2' | 'pct' | 'pp';
  color?: string;
}

const ALL_METRIC_COLS: Record<Exclude<ColKey, 'code' | 'name' | 'subCount'>, ColDef> = {
  total_personas: { key: 'total_personas', label: 'Población', kind: 'int' },
  total_viviendas: { key: 'total_viviendas', label: 'Viviendas', kind: 'int' },
  total_hogares: { key: 'total_hogares', label: 'Hogares', kind: 'int' },
  pers_hogar: { key: 'pers_hogar', label: 'Pers./Hogar', kind: 'dec2' },
  hombres_pct: { key: 'hombres_pct', label: 'Hombres %', kind: 'pct', color: 'var(--male-color)' },
  mujeres_pct: { key: 'mujeres_pct', label: 'Mujeres %', kind: 'pct', color: 'var(--female-color)' },
  masculinidad: { key: 'masculinidad', label: 'Masculinidad', kind: 'dec1' },
  edad_mediana: { key: 'edad_mediana', label: 'Edad Med.', kind: 'dec1' },
  pct_0_14: { key: 'pct_0_14', label: '0–14 %', kind: 'pct' },
  pct_15_64: { key: 'pct_15_64', label: '15–64 %', kind: 'pct', color: 'var(--status-ok)' },
  pct_65_mas: { key: 'pct_65_mas', label: '65+ %', kind: 'pct', color: '#B56C18' },
  envejecimiento: { key: 'envejecimiento', label: 'Envejec.', kind: 'dec1' },
  dependencia: { key: 'dependencia', label: 'Depend. %', kind: 'dec1' },
  alfa10: { key: 'alfa10', label: 'Alfa 10+', kind: 'pct', color: 'var(--status-ok)' },
  alfa15: { key: 'alfa15', label: 'Alfa 15+', kind: 'pct', color: '#0A83B8' },
  alfa15_no: { key: 'alfa15_no', label: 'No Alfa 15+', kind: 'int' },
  univ: { key: 'univ', label: 'Título Univ.', kind: 'pct' },
  univ_si: { key: 'univ_si', label: 'Titulados', kind: 'int' },
  viv_ocup: { key: 'viv_ocup', label: 'Ocupadas %', kind: 'pct' },
  viv_desoc: { key: 'viv_desoc', label: 'Desocup. %', kind: 'pct', color: '#B56C18' },
  viv_const: { key: 'viv_const', label: 'En Obra %', kind: 'pct', color: 'var(--female-color)' },
  casa_pct: { key: 'casa_pct', label: 'Casa %', kind: 'pct' },
  apto_pct: { key: 'apto_pct', label: 'Apto. %', kind: 'pct', color: '#0A83B8' },
  rancho_pct: { key: 'rancho_pct', label: 'Rancho %', kind: 'pct', color: 'var(--female-color)' },
  srv_idx: { key: 'srv_idx', label: 'Índice Srv.', kind: 'pct', color: 'var(--status-ok)' },
  elec: { key: 'elec', label: 'Elec. %', kind: 'pct' },
  agua: { key: 'agua', label: 'Agua %', kind: 'pct', color: '#0A83B8' },
  excretas: { key: 'excretas', label: 'Excretas %', kind: 'pct' },
  basura: { key: 'basura', label: 'Basura %', kind: 'pct' },
  gas: { key: 'gas', label: 'Gas %', kind: 'pct', color: '#B56C18' },
  nuc_pct: { key: 'nuc_pct', label: 'Nuclear %', kind: 'pct' },
  bano_excl: { key: 'bano_excl', label: 'Baño Excl.', kind: 'pct' },
  internet: { key: 'internet', label: 'Internet %', kind: 'pct', color: '#0A83B8' },
  movil: { key: 'movil', label: 'Móvil %', kind: 'pct' },
  brecha_digital: { key: 'brecha_digital', label: 'Brecha Dig.', kind: 'pp' },
  nevera: { key: 'nevera', label: 'Nevera %', kind: 'pct' },
  carro: { key: 'carro', label: 'Carro %', kind: 'pct' },
  moto: { key: 'moto', label: 'Moto %', kind: 'pct' },
};

const DIM_COLS: Record<DimKey, Array<Exclude<ColKey, 'code' | 'name' | 'subCount'>>> = {
  resumen: ['total_personas', 'total_viviendas', 'total_hogares', 'pers_hogar', 'edad_mediana', 'alfa15', 'srv_idx', 'internet'],
  demografia: ['total_personas', 'hombres_pct', 'mujeres_pct', 'masculinidad', 'edad_mediana', 'pct_0_14', 'pct_15_64', 'pct_65_mas', 'envejecimiento', 'dependencia'],
  educacion: ['alfa10', 'alfa15', 'alfa15_no', 'univ', 'univ_si'],
  vivienda: ['total_viviendas', 'viv_ocup', 'viv_desoc', 'viv_const', 'casa_pct', 'apto_pct', 'rancho_pct'],
  servicios: ['srv_idx', 'elec', 'agua', 'excretas', 'basura', 'gas'],
  hogares: ['total_hogares', 'pers_hogar', 'nuc_pct', 'bano_excl', 'internet', 'movil', 'brecha_digital', 'nevera', 'carro', 'moto'],
  todas: Object.keys(ALL_METRIC_COLS) as Array<Exclude<ColKey, 'code' | 'name' | 'subCount'>>,
};

const DIM_LABELS: Array<[DimKey, string]> = [
  ['resumen', 'Resumen'],
  ['demografia', 'Demografía'],
  ['educacion', 'Educación'],
  ['vivienda', 'Vivienda'],
  ['servicios', 'Servicios'],
  ['hogares', 'Hogares y TIC'],
  ['todas', 'Todas (38)'],
];

export default function DatosPage() {
  const { geo, setGeo, censusYear, censusMeta } = useGeoParams();
  const [dim, setDim] = useState<DimKey>('resumen');
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<ColKey>('total_personas');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const qTer = useCensusTable('territorio');
  const qDem = useCensusTable('demografia');
  const qEdu = useCensusTable('educacion');
  const qViv = useCensusTable('viviendaFisica');
  const qSrv = useCensusTable('viviendaServicios');
  const qEst = useCensusTable('hogaresEstructura');
  const qEq = useCensusTable('hogaresEquipamiento');

  const isLoading = qTer.isLoading || qDem.isLoading || qEdu.isLoading || qViv.isLoading || qSrv.isLoading || qEst.isLoading || qEq.isLoading;
  const error = qTer.error || qDem.error || qEdu.error || qViv.error || qSrv.error || qEst.error || qEq.error;

  const built = useMemo(() => {
    if (isLoading || error) return null;
    const ter = qTer.data || [];
    const dem = qDem.data || [];
    const edu = qEdu.data || [];
    const viv = qViv.data || [];
    const srv = qSrv.data || [];
    const est = qEst.data || [];
    const eq = qEq.data || [];
    const meta = getTerritoryMeta(ter, geo);

    let levelTitle = 'Entidades Federales (25)';
    let nameHeader = 'Entidad Federal';
    let onRowClick: (code: string) => void = (cod) => setGeo({ ent: cod, mun: '', par: '' });

    const makeRow = (code: string, name: string, f: { ent: string; mun: string; par: string }): DataRow => {
      const tSub = filterRowsByGeo(ter, f);
      const sTer = sumColumns(tSub);
      const sDem = computeDemografia(sumColumns(filterRowsByGeo(dem, f)));
      const sEdu = sumColumns(filterRowsByGeo(edu, f));
      const sViv = sumColumns(filterRowsByGeo(viv, f));
      const sSrv = computeServiciosRates(sumColumns(filterRowsByGeo(srv, f)));
      const sEst = sumColumns(filterRowsByGeo(est, f));
      const sEq = sumColumns(filterRowsByGeo(eq, f));

      const pob = num(sTer, 'total_personas');
      const totViv = num(sViv, 'total_viviendas') || 1;
      const totHog = num(sTer, 'total_hogares') || num(sEst, 'total_hogares') || 1;
      const totEq = num(sEq, 'total_hogares') || totHog;
      const internet = safeDiv(num(sEq, 'tec_internet__1'), totEq);
      const movil = safeDiv(num(sEq, 'tec_movil__1'), totEq);

      return {
        code,
        name,
        subCount: tSub.length,
        total_personas: pob,
        total_viviendas: num(sTer, 'total_viviendas'),
        total_hogares: num(sTer, 'total_hogares'),
        pers_hogar: safeDiv(pob, totHog),
        hombres_pct: safeDiv(sDem.hombres, sDem.total),
        mujeres_pct: safeDiv(sDem.mujeres, sDem.total),
        masculinidad: sDem.indiceMasculinidad,
        edad_mediana: sDem.edadMediana,
        pct_0_14: sDem.pctJovenes,
        pct_15_64: sDem.pctAdultos,
        pct_65_mas: sDem.pctMayores,
        envejecimiento: sDem.indiceEnvejecimiento,
        dependencia: sDem.razonDependencia,
        alfa10: safeDiv(num(sEdu, 'alfa10_si'), num(sEdu, 'alfa10_si') + num(sEdu, 'alfa10_no')),
        alfa15: safeDiv(num(sEdu, 'alfa15_si'), num(sEdu, 'alfa15_si') + num(sEdu, 'alfa15_no')),
        alfa15_no: num(sEdu, 'alfa15_no'),
        univ: safeDiv(num(sEdu, 'univ_si'), num(sEdu, 'univ_si') + num(sEdu, 'univ_no')),
        univ_si: num(sEdu, 'univ_si'),
        viv_ocup: safeDiv(num(sViv, 'viv_ocupadas'), totViv),
        viv_desoc: safeDiv(num(sViv, 'viv_desocupadas'), totViv),
        viv_const: safeDiv(num(sViv, 'viv_en_construccion'), totViv),
        casa_pct: safeDiv(num(sViv, 'viv_fam_ocup_casa') + num(sViv, 'viv_fam_no_ocup_casa'), totViv),
        apto_pct: safeDiv(num(sViv, 'viv_fam_ocup_apartamento') + num(sViv, 'viv_fam_no_ocup_apartamento'), totViv),
        rancho_pct: safeDiv(num(sViv, 'viv_fam_ocup_rancho') + num(sViv, 'viv_fam_no_ocup_rancho'), totViv),
        srv_idx: (sSrv.pctElec + sSrv.pctAgua + sSrv.pctExcretas + sSrv.pctBasura + sSrv.pctGas) / 5,
        elec: sSrv.pctElec,
        agua: sSrv.pctAgua,
        excretas: sSrv.pctExcretas,
        basura: sSrv.pctBasura,
        gas: sSrv.pctGas,
        nuc_pct: safeDiv(num(sEst, 'tipo_hogar__nuc'), num(sEst, 'total_hogares') || totHog),
        bano_excl: safeDiv(num(sEst, 'bano_ducha_exclusivo__1'), num(sEst, 'bano_ducha_exclusivo__1') + num(sEst, 'bano_ducha_exclusivo__2')),
        internet,
        movil,
        brecha_digital: (movil - internet) * 100,
        nevera: safeDiv(num(sEq, 'art_nevera__1'), totEq),
        carro: safeDiv(num(sEq, 'veh_carro__1'), totEq),
        moto: safeDiv(num(sEq, 'veh_moto__1'), totEq),
      };
    };

    let rows: DataRow[] = [];
    if (!geo.ent) {
      const ents = [...new Map(ter.map((r) => [r.cod_entidad, r.entidad])).entries()];
      rows = ents.map(([cod, name]) => makeRow(cod, name, { ent: cod, mun: '', par: '' }));
    } else if (!geo.mun) {
      levelTitle = `Municipios de ${meta.entName}`;
      nameHeader = 'Municipio';
      onRowClick = (cod) => setGeo({ mun: cod, par: '' });
      const muns = [...new Map(filterRowsByGeo(ter, { ent: geo.ent, mun: '', par: '' }).map((r) => [r.cod_municipio, r.municipio])).entries()];
      rows = muns.map(([cod, name]) => makeRow(cod, name, { ent: geo.ent, mun: cod, par: '' }));
    } else {
      levelTitle = geo.par ? `Parroquia ${meta.parName}` : `Parroquias de ${meta.munName}`;
      nameHeader = 'Parroquia';
      onRowClick = (cod) => setGeo({ par: cod });
      const pars = filterRowsByGeo(ter, geo);
      rows = pars.map((p) => makeRow(p.cod_parroquia, p.parroquia, { ent: geo.ent, mun: geo.mun, par: p.cod_parroquia }));
    }

    return { levelTitle, nameHeader, onRowClick, rows };
  }, [isLoading, error, qTer.data, qDem.data, qEdu.data, qViv.data, qSrv.data, qEst.data, qEq.data, geo, setGeo]);

  if (isLoading) return <PageLoading label="Cargando las 7 tablas censales para el escritorio de datos abiertos..." />;
  if (error || !built) return <PageError message={(error as Error)?.message || 'Error al cargar datos.'} />;

  const activeCols = DIM_COLS[dim].map((k) => ALL_METRIC_COLS[k]);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? built.rows.filter((r) => r.name.toLowerCase().includes(q) || r.code.includes(q))
    : built.rows.slice();

  const dir = sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    const va = a[sortCol];
    const vb = b[sortCol];
    return typeof va === 'string' && typeof vb === 'string' ? va.localeCompare(vb) * dir : (Number(va) - Number(vb)) * dir;
  });

  const pageSize = 25;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: ColKey) => {
    if (sortCol === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortCol(key);
      setSortDir('desc');
    }
  };

  const exportCols: ExportColumn[] = [
    { key: 'code', label: 'Código', type: 'string' },
    { key: 'name', label: built.nameHeader, type: 'string' },
    ...(!geo.mun ? [{ key: 'subCount', label: 'Parroquias', type: 'number' as const }] : []),
    ...activeCols.map((c) => ({
      key: c.key,
      label: c.kind === 'pct' ? `${c.label} (%)` : c.label,
      type: 'number' as const,
    })),
  ];

  const exportPayload = filtered.map((r) => {
    const out: Record<string, string | number> = { code: r.code, name: r.name, subCount: r.subCount };
    for (const c of activeCols) {
      const raw = Number(r[c.key]);
      out[c.key] = c.kind === 'pct' ? Number((raw * 100).toFixed(2)) : c.kind === 'int' ? Math.round(raw) : Number(raw.toFixed(2));
    }
    return out;
  });

  const slug = `${geo.par || geo.mun || geo.ent || 'venezuela'}_${dim}`;

  const renderTh = (key: ColKey, label: string, isNum = false) => (
    <th key={key} className={`sortable${isNum ? ' num' : ''}`} onClick={() => toggleSort(key)}>
      {label}
      {sortCol === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
    </th>
  );

  const renderCell = (r: DataRow, c: ColDef) => {
    const v = Number(r[c.key]);
    if (c.kind === 'pct') {
      return (
        <td key={c.key} className="num">
          <div className="spark-cell">
            <span>{fmtPct(v)}</span>
            <div className="spark-track">
              <div className="spark-fill" style={{ width: `${Math.min(100, Math.max(0, v * 100))}%`, background: c.color || 'var(--accent-ink)' }} />
            </div>
          </div>
        </td>
      );
    }
    if (c.kind === 'int') return <td key={c.key} className="num">{fmtInt(v)}</td>;
    if (c.kind === 'dec1') return <td key={c.key} className="num">{fmtDec(v, 1)}</td>;
    if (c.kind === 'pp') return <td key={c.key} className="num">{`${v.toFixed(1)} pp`}</td>;
    return <td key={c.key} className="num">{fmtDec(v, 2)}</td>;
  };

  return (
    <ChartPanel
      title={`Datos Abiertos · ${built.levelTitle}`}
      description={`${filtered.length} registros · ${activeCols.length} indicadores visibles · Clic en un encabezado para ordenar o en una fila para profundizar.`}
      info={{
        title: 'Escritorio de Datos Abiertos',
        badge: `${activeCols.length} columnas`,
        summary: `Integra las 7 tablas oficiales del ${censusMeta.fullLabel} en un explorador tabular exportable.`,
        steps: [
          { icon: Database, title: 'Elegir dimensión', text: 'Cambia entre Resumen, Demografía, Educación, Vivienda, Servicios, Hogares o Todas (38).' },
          { icon: Search, title: 'Filtrar y ordenar', text: 'Busca por nombre o código y ordena ascendente o descendente por cualquier columna.' },
          { icon: FileSpreadsheet, title: 'Exportar CSV / Excel', text: 'Descarga exactamente las filas filtradas y las columnas seleccionadas.' },
        ],
      }}
      extraTools={
        <EduPopover title={`Guía de Datos Abiertos · ${censusMeta.fullLabel}`}>
          <div className="edu-pop-section">
            <div className="edu-pop-sec-head">
              <Database size={14} strokeWidth={2.2} />
              <strong>Integración de las 7 tablas censales</strong>
            </div>
            <p>
              Esta tabla consolida automáticamente <mark>38 indicadores calculados</mark> a partir de las 7 tablas
              oficiales del {censusMeta.fullLabel} (Territorio, Demografía, Educación, Vivienda Física, Servicios Básicos,
              Estructura del Hogar y Equipamiento TIC).
            </p>
          </div>
          <div className="edu-pop-section">
            <div className="edu-pop-sec-head">
              <GraduationCap size={14} strokeWidth={2.2} />
              <strong>Uso académico y exportación</strong>
            </div>
            <p>
              Selecciona la pestaña <strong>Todas (38)</strong> si deseas descargar la sábana completa de indicadores en{' '}
              <code>CSV</code> o <code>Excel (.xlsx)</code> lista para importar en SPSS, R, Stata o Python.
            </p>
          </div>
        </EduPopover>
      }
    >
      <div className="datos-dim-bar">
        <div className="segmented">
          {DIM_LABELS.map(([k, lbl]) => (
            <button key={k} type="button" className={dim === k ? 'active' : ''} onClick={() => setDim(k)}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="table-toolbar">
        <input
          className="table-search"
          type="search"
          placeholder={`Filtrar ${built.nameHeader.toLowerCase()} o código...`}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <div className="u-row-gap-8">
          <button
            type="button"
            className="btn-top"
            onClick={() => exportRowsToCsv(exportPayload, exportCols, `censo_${censusYear}_${slug}.csv`)}
          >
            Descargar CSV ({filtered.length} × {activeCols.length})
          </button>
          <button
            type="button"
            className="btn-top"
            onClick={() => void exportRowsToExcel(exportPayload, exportCols, `censo_${censusYear}_${slug}.xlsx`)}
          >
            Descargar Excel (.xlsx)
          </button>
        </div>
      </div>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {renderTh('code', 'Código')}
              {renderTh('name', built.nameHeader)}
              {!geo.mun && renderTh('subCount', 'Parroq.', true)}
              {activeCols.map((c) => renderTh(c.key, c.label, true))}
            </tr>
          </thead>
          <tbody>
            {slice.map((r) => (
              <tr key={r.code} className="u-pointer" title={`Clic para explorar ${r.name}`} onClick={() => built.onRowClick(r.code)}>
                <td className="mono">{r.code}</td>
                <td><strong>{r.name}</strong></td>
                {!geo.mun && <td className="num">{r.subCount}</td>}
                {activeCols.map((c) => renderCell(r, c))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="table-pager">
          <span>Página {safePage} de {totalPages} ({filtered.length} registros)</span>
          <div className="u-row-gap-6">
            <button type="button" className="btn-top" disabled={safePage <= 1} onClick={() => setPage(Math.max(1, safePage - 1))}>
              ← Anterior
            </button>
            <button type="button" className="btn-top" disabled={safePage >= totalPages} onClick={() => setPage(Math.min(totalPages, safePage + 1))}>
              Siguiente →
            </button>
          </div>
        </div>
      )}
    </ChartPanel>
  );
}
