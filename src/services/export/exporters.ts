export interface ExportColumn {
  key: string;
  label: string;
  type?: 'string' | 'number';
}

export function exportRowsToCsv(
  rows: readonly Record<string, unknown>[],
  columns: readonly ExportColumn[],
  filename: string
): void {
  const header = columns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(',');
  const lines = rows.map((r) =>
    columns
      .map((c) => {
        const val = r[c.key] ?? '';
        return typeof val === 'number' ? String(val) : `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(',')
  );
  const blob = new Blob(['\uFEFF' + [header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function exportRowsToExcel(
  rows: readonly Record<string, unknown>[],
  columns: readonly ExportColumn[],
  filename: string
): Promise<void> {
  const headerRow = columns.map((c) => ({
    value: c.label,
    fontWeight: 'bold' as const,
  }));

  const dataRows = rows.map((r) =>
    columns.map((c) => {
      const raw = r[c.key];
      if (c.type === 'number' || typeof raw === 'number') {
        return { type: Number, value: Number(raw ?? 0) };
      }
      return { type: String, value: String(raw ?? '') };
    })
  );

  const { default: writeXlsxFile } = await import('write-excel-file');
  await writeXlsxFile([headerRow, ...dataRows], {
    fileName: filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`,
  });
}

export function exportSvgFromContainer(panelEl: HTMLElement | null, name: string): void {
  const svg = panelEl?.querySelector('svg');
  if (!svg) return;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `censo_2024_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
