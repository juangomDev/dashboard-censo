import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import type { CompararPdfData } from '../comparar/compararPdfTypes';
import type { FichaPdfData } from '../ficha/fichaPdfTypes';
import type { RankingPdfData } from '../ranking/rankingPdfTypes';
import { useCensusYear } from '../../hooks/useGeoParams';

export type PdfPreviewPayload =
  | { kind: 'ficha'; data: FichaPdfData }
  | { kind: 'ranking'; data: RankingPdfData }
  | { kind: 'comparar'; data: CompararPdfData };

interface PdfPreviewModalProps {
  payload: PdfPreviewPayload | null;
  onClose: () => void;
}

// Module-level cache so Bóveda images (banner & watermark) are resolved once per session
const pngDataUrlCache = new Map<string, string>();

async function resolveImageToPngDataUrl(url?: string): Promise<string | undefined> {
  if (!url) return undefined;
  const cached = pngDataUrlCache.get(url);
  if (cached) return cached;

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return undefined;
    const blob = await res.blob();
    let dataUrl: string | undefined;

    if (blob.type === 'image/png' || blob.type === 'image/jpeg') {
      dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read error'));
        reader.readAsDataURL(blob);
      });
    } else {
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
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          dataUrl = canvas.toDataURL('image/png');
        }
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }

    if (dataUrl) pngDataUrlCache.set(url, dataUrl);
    return dataUrl;
  } catch {
    return undefined;
  }
}

export function PdfPreviewModal({ payload, onClose }: PdfPreviewModalProps) {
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
        const [{ pdf }, resolvedBanner, resolvedBannerRight, resolvedWatermark] = await Promise.all([
          import('@react-pdf/renderer'),
          resolveImageToPngDataUrl(payload.data.bannerUrl),
          resolveImageToPngDataUrl(payload.data.bannerRightUrl),
          resolveImageToPngDataUrl(payload.data.watermarkUrl),
        ]);

        let blob: Blob;
        if (payload.kind === 'ficha') {
          const { FichaPdfDocument } = await import('../ficha/FichaPdfDocument');
          const docData: FichaPdfData = {
            ...payload.data,
            bannerUrl: resolvedBanner || '',
            bannerRightUrl: resolvedBannerRight,
            watermarkUrl: resolvedWatermark,
          };
          blob = await pdf(<FichaPdfDocument data={docData} />).toBlob();
        } else if (payload.kind === 'comparar') {
          const { CompararPdfDocument } = await import('../comparar/CompararPdfDocument');
          const docData: CompararPdfData = {
            ...payload.data,
            bannerUrl: resolvedBanner || '',
            bannerRightUrl: resolvedBannerRight,
            watermarkUrl: resolvedWatermark,
          };
          blob = await pdf(<CompararPdfDocument data={docData} />).toBlob();
        } else {
          const { RankingPdfDocument } = await import('../ranking/RankingPdfDocument');
          const docData: RankingPdfData = {
            ...payload.data,
            bannerUrl: resolvedBanner || '',
            bannerRightUrl: resolvedBannerRight,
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

  const { censusYear, censusMeta } = useCensusYear();
  if (!payload) return null;

  const titleText =
    payload.kind === 'ficha'
      ? `Boletín Territorial · ${payload.data.territoryName}`
      : payload.kind === 'comparar'
        ? `Comparativa · ${payload.data.nameA} vs ${payload.data.nameB}`
        : `Ranking · ${payload.data.title} (${payload.data.metricShort})`;
  const subtitleText =
    payload.kind === 'comparar'
      ? `${payload.data.nameA} vs ${payload.data.nameB} · ${censusMeta.fullLabel}`
      : `${payload.data.breadcrumb} · ${censusMeta.fullLabel}`;
  const filename =
    payload.kind === 'ficha'
      ? `Ficha_INE_${payload.data.fileSlug}_${censusYear}.pdf`
      : payload.kind === 'comparar'
        ? `Comparativa_INE_${payload.data.nameA.replace(/\s+/g, '_')}_vs_${payload.data.nameB.replace(/\s+/g, '_')}_${censusYear}.pdf`
        : `Ranking_INE_${payload.data.fileSlug}_${censusYear}.pdf`;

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
