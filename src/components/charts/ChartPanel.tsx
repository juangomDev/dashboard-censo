import { useRef, type ReactNode } from 'react';
import { exportSvgFromContainer } from '../../core/export/exporters';

interface ChartPanelProps {
  title: string;
  description?: string;
  infoTitle: string;
  infoText: string;
  allowSvgExport?: boolean;
  headerRight?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function ChartPanel({
  title,
  description,
  infoTitle,
  infoText,
  allowSvgExport = false,
  headerRight,
  className = '',
  children,
}: ChartPanelProps) {
  const panelRef = useRef<HTMLElement>(null);

  return (
    <article ref={panelRef} className={`chart-panel ${className}`.trim()}>
      <div className="panel-tools">
        {allowSvgExport && (
          <button
            type="button"
            className="svg-dl-btn"
            title="Descargar gráfica como SVG"
            aria-label={`Descargar ${title} en SVG`}
            onClick={() => exportSvgFromContainer(panelRef.current, title)}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
        )}
        <div className="info-anchor">
          <button type="button" className="info-btn" aria-label={`Información sobre ${infoTitle}`}>
            !
          </button>
          <div className="info-popover" role="tooltip">
            <strong>{infoTitle}</strong>
            {infoText}
          </div>
        </div>
      </div>

      <div className="panel-head">
        <div>
          <h2 className="panel-title">{title}</h2>
          {description && <p className="panel-desc">{description}</p>}
        </div>
        {headerRight}
      </div>

      {children}
    </article>
  );
}

export function PageLoading({ label = 'Cargando datos oficiales del Censo 2024...' }: { label?: string }) {
  return (
    <div className="state-banner">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function PageError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-banner state-error">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn-top" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}
