import './datos.css';
import { useMemo, useState } from 'react';
import { ArrowUpDown, FileSpreadsheet, Search } from 'lucide-react';
import { ChartPanel, PageError, PageLoading } from '../../components/charts/ChartPanel';
import {
  computeServiciosRates,
  filterRowsByGeo,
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

type SortKey = 'code' | 'name' | 'subCount' | 'total_personas' | 'total_viviendas' | 'total_hogares' | 'alfa15' | 'agua' | 'internet';

export default function DatosPage() {
  const { geo, setGeo } = useGeoParams();
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<SortKey>('total_personas');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const qTer = useCensusTable('territorio');
  const qEdu = useCensusTable('educacion');
  const qSrv = useCensusTable('viviendaServicios');
  const qEq = useCensusTable('hogaresEquipamiento');

  const isLoading = qTer.isLoading || qEdu.isLoading || qSrv.isLoading || qEq.isLoading;
  const error = qTer.error || qEdu.error || qSrv.error || qEq.error;

  const built = useMemo(() => {
    const ter = qTer.data || [];
    const edu = qEdu.data || [];
    const srv = qSrv.data || [];
    const eq = qEq.data || [];
    const meta = getTerritoryMeta(ter, geo);

    let levelTitle = 'Entidades Federales';
    let nameHeader = 'Entidad Federal';
    let onRowClick: (code: string) => void = (cod) => setGeo({ ent: cod, mun: '', par: '' });

    const makeRow = (code: string, name: string, f: { ent: string; mun: string; par: string }) => {
      const tSub = filterRowsByGeo(ter, f);
      const sTer = sumColumns(tSub);
      const sEdu = sumColumns(filterRowsByGeo(edu, f));
      const sSrv = computeServiciosRates(sumColumns(filterRowsByGeo(srv, f)));
      const sEq = sumColumns(filterRowsByGeo(eq, f));
      return {
        code,
        name,
        subCount: tSub.length,
        total_personas: num(sTer, 'total_personas'),
        total_viviendas: num(sTer, 'total_viviendas'),
        total_hogares: num(sTer, 'total_hogares'),
        alfa15: safeDiv(num(sEdu, 'alfa15_si'), num(sEdu, 'alfa15_si') + num(sEdu, 'alfa15_no')),
        agua: sSrv.pctAgua,
        internet: safeDiv(num(sEq, 'tec_internet__1'), num(sEq, 'total_hogares')),
      };
    };

    let rows: ReturnType<typeof makeRow>[] = [];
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
  }, [qTer.data, qEdu.data, qSrv.data, qEq.data, geo, setGeo]);

  if (isLoading) return <PageLoading label="Cargando tabla de datos oficiales..." />;
  if (error) return <PageError message={(error as Error).message} />;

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

  const toggleSort = (key: SortKey) => {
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
    { key: 'total_personas', label: 'Población', type: 'number' },
    { key: 'total_viviendas', label: 'Viviendas', type: 'number' },
    { key: 'total_hogares', label: 'Hogares', type: 'number' },
    { key: 'alfa15_pct', label: 'Alfabetismo 15+ (%)', type: 'number' },
    { key: 'agua_pct', label: 'Agua (%)', type: 'number' },
    { key: 'internet_pct', label: 'Internet (%)', type: 'number' },
  ];
  const exportPayload = filtered.map((r) => ({
    ...r,
    alfa15_pct: Number((r.alfa15 * 100).toFixed(2)),
    agua_pct: Number((r.agua * 100).toFixed(2)),
    internet_pct: Number((r.internet * 100).toFixed(2)),
  }));
  const slug = geo.par || geo.mun || geo.ent || 'venezuela_estados';

  const renderTh = (key: SortKey, label: string, isNum = false) => (
    <th className={`sortable${isNum ? ' num' : ''}`} onClick={() => toggleSort(key)}>
      {label}
      {sortCol === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
    </th>
  );

  return (
    <ChartPanel
      title={built.levelTitle}
      description={`${filtered.length} registros · Haz clic en una fila para profundizar o en un encabezado para ordenar.`}
      info={{
        title: 'Explorador Tabular',
        badge: `Nivel: ${built.nameHeader}`,
        summary: 'Muestra los datos agregados al nivel activo (Estados, Municipios o Parroquias).',
        steps: [
          { icon: Search, title: 'Filtrar rápido', text: 'Escribe un nombre o código INE para acotar los registros visibles.' },
          { icon: ArrowUpDown, title: 'Ordenar columnas', text: 'Haz clic en cualquier encabezado para ordenar ascendente o descendente.' },
          { icon: FileSpreadsheet, title: 'Exportar datos', text: 'Descarga exactamente la vista filtrada en CSV o Excel (.xlsx).' },
        ],
      }}
    >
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
            onClick={() => exportRowsToCsv(exportPayload, exportCols, `censo_2024_${slug}.csv`)}
          >
            Descargar CSV ({filtered.length})
          </button>
          <button
            type="button"
            className="btn-top"
            onClick={() => void exportRowsToExcel(exportPayload, exportCols, `censo_2024_${slug}.xlsx`)}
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
              {!geo.mun && renderTh('subCount', 'Parroquias', true)}
              {renderTh('total_personas', 'Población', true)}
              {renderTh('total_viviendas', 'Viviendas', true)}
              {renderTh('total_hogares', 'Hogares', true)}
              {renderTh('alfa15', 'Alfa. 15+', true)}
              {renderTh('agua', 'Agua %', true)}
              {renderTh('internet', 'Internet %', true)}
            </tr>
          </thead>
          <tbody>
            {slice.map((r) => (
              <tr key={r.code} className="u-pointer" title={`Clic para explorar ${r.name}`} onClick={() => built.onRowClick(r.code)}>
                <td className="mono">{r.code}</td>
                <td><strong>{r.name}</strong></td>
                {!geo.mun && <td className="num">{r.subCount}</td>}
                <td className="num">{fmtInt(r.total_personas)}</td>
                <td className="num">{fmtInt(r.total_viviendas)}</td>
                <td className="num">{fmtInt(r.total_hogares)}</td>
                <td className="num">{fmtPct(r.alfa15)}</td>
                <td className="num">{fmtPct(r.agua)}</td>
                <td className="num">{fmtPct(r.internet)}</td>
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
