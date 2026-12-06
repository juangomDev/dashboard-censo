import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import type { FichaPdfData } from '../../core/export/fichaPdfTypes';
import type { RankingPdfData } from '../../core/export/RankingPdfDocument';

export type PdfPreviewPayload =
  | { kind: 'ficha'; data: FichaPdfData }
  | { kind: 'ranking'; data: RankingPdfData };

interface FichaPdfModalProps {
  payload: PdfPreviewPayload | null;
  onClose: () => void;
}

async function resolveImageToPngDataUrl(url?: string): Promise<string | undefined> {
  if (!url) return undefined;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return undefined;
    const blob = await res.blob();
    if (blob.type === 'image/png' || blob.type === 'image/jpeg') {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read error'));
        reader.readAsDataURL(blob);
      });
    }
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('img decode error'));
        el.src = objUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 400;
      canvas.height = img.naturalHeight || 400;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch {
    return undefined;
  }
}

export function FichaPdfModal({ payload, onClose }: FichaPdfModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!payload) return;
    let cancelled = false;
    let createdUrl: string | null = null;
    setBlobUrl(null);
    setError(null);

    (async () => {
      try {
        const [{ pdf }, resolvedBanner, resolvedWatermark] = await Promise.all([
          import('@react-pdf/renderer'),
          resolveImageToPngDataUrl(payload.data.bannerUrl),
          resolveImageToPngDataUrl(payload.data.watermarkUrl),
        ]);

        let blob: Blob;
        if (payload.kind === 'ficha') {
          const { FichaPdfDocument } = await import('../../core/export/FichaPdfDocument');
          const docData: FichaPdfData = {
            ...payload.data,
            bannerUrl: resolvedBanner || '',
            watermarkUrl: resolvedWatermark,
          };
          blob = await pdf(<FichaPdfDocument data={docData} />).toBlob();
        } else {
          const { RankingPdfDocument } = await import('../../core/export/RankingPdfDocument');
          const docData: RankingPdfData = {
            ...payload.data,
            bannerUrl: resolvedBanner || '',
            watermarkUrl: resolvedWatermark,
          };
          blob = await pdf(<RankingPdfDocument data={docData} />).toBlob();
        }

        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudo generar la vista previa del PDF.');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [payload, onClose]);

  if (!payload) return null;

  const isFicha = payload.kind === 'ficha';
  const titleText = isFicha
    ? `Boletín Territorial · ${payload.data.territoryName}`
    : `Ranking · ${payload.data.title} (${payload.data.metricShort})`;
  const subtitleText = `${payload.data.breadcrumb} · Censo Básico 2024`;
  const filename = isFicha
    ? `Ficha_INE_${payload.data.fileSlug}_2024.pdf`
    : `Ranking_INE_${payload.data.fileSlug}_2024.pdf`;

  const handleDownload = () => {
    if (!blobUrl) return;
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="pdf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Vista previa PDF: ${titleText}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pdf-modal-shell">
        <header className="pdf-modal-head">
          <div className="pdf-modal-title">
            <FileText size={16} strokeWidth={2.2} />
            <div>
              <strong>{titleText}</strong>
              <span>{subtitleText}</span>
            </div>
          </div>
          <div className="pdf-modal-actions">
            {blobUrl && (
              <>
                <a
                  href={blobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="pdf-modal-btn secondary"
                  title="Abrir PDF en una pestaña nueva"
                >
                  <ExternalLink size={14} strokeWidth={2.1} />
                  <span>Abrir</span>
                </a>
                <button
                  type="button"
                  className="pdf-modal-btn primary"
                  onClick={handleDownload}
                >
                  <Download size={14} strokeWidth={2.2} />
                  <span>Descargar PDF</span>
                </button>
              </>
            )}
            <button
              type="button"
              className="pdf-modal-close"
              aria-label="Cerrar vista previa"
              onClick={onClose}
            >
              <X size={16} strokeWidth={2.2} />
            </button>
          </div>
        </header>

        <div className="pdf-modal-body">
          {error ? (
            <div className="pdf-modal-state pdf-modal-error">
              <p>{error}</p>
            </div>
          ) : !blobUrl ? (
            <div className="pdf-modal-state">
              <span className="spinner" />
              <span>Generando PDF completo...</span>
            </div>
          ) : (
            <iframe
              src={`${blobUrl}#toolbar=1&navpanes=0&view=FitH`}
              title={titleText}
              className="pdf-modal-frame"
            />
          )}
        </div>
      </div>
    </div>
  );
}
