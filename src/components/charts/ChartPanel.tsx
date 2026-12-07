import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download, FileCode2, Info, Printer, Sigma, type LucideIcon } from 'lucide-react';
import { exportSvgFromContainer } from '../../services/export/exporters';
import { useCensusYear } from '../../hooks/useGeoParams';

export type PopoverVisual =
  | {
      kind: 'gradient';
      colors: string[];
      minLabel: string;
      maxLabel: string;
    }
  | {
      kind: 'legend';
      items: Array<{ label: string; color: string; dashed?: boolean }>;
    };

export interface PopoverStep {
  icon: LucideIcon;
  title: string;
  text: string;
}

export interface PopoverGuide {
  title: string;
  badge?: string;
  summary: string;
  visual?: PopoverVisual;
  steps: PopoverStep[];
  formula?: {
    label: string;
    expr: string;
  };
}

interface ChartPanelProps {
  title: string;
  description?: string;
  info?: PopoverGuide;
  infoTitle?: string;
  infoText?: string;
  allowSvgExport?: boolean;
  allowPrint?: boolean;
  onCustomDownload?: () => void;
  downloadTitle?: string;
  extraTools?: ReactNode;
  headerRight?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function ChartPanel({
  title,
  description,
  info,
  infoTitle,
  infoText,
  allowSvgExport = false,
  allowPrint = false,
  onCustomDownload,
  downloadTitle,
  extraTools,
  headerRight,
  className = '',
  children,
}: ChartPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const dlRef = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [dlOpen, setDlOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);

  const showDownload = allowSvgExport || allowPrint || Boolean(onCustomDownload);

  const checkDirection = () => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setOpenUp(spaceBelow < 340 && spaceAbove > spaceBelow);
  };

  useEffect(() => {
    if (!pinned && !dlOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (pinned && anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        setPinned(false);
      }
      if (dlOpen && dlRef.current && !dlRef.current.contains(e.target as Node)) {
        setDlOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(false);
        setDlOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [pinned, dlOpen]);

  const handlePrintPanel = () => {
    setDlOpen(false);
    const el = panelRef.current;
    if (!el) {
      window.print();
      return;
    }
    el.classList.add('is-print-target');
    document.body.classList.add('print-single-panel');
    const cleanup = () => {
      el.classList.remove('is-print-target');
      document.body.classList.remove('print-single-panel');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  };

  const resolvedTitle = info?.title || infoTitle || title;

  return (
    <article ref={panelRef} className={`chart-panel ${className}`.trim()}>
      <div className="panel-tools">
        <div className="panel-tools-bar">
          {extraTools && (
            <>
              {extraTools}
              <span className="tool-sep" aria-hidden="true" />
            </>
          )}

          {showDownload && (
            <div ref={dlRef} className={`tool-dl-wrap${dlOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="tool-icon-btn"
                title={downloadTitle || (allowSvgExport ? 'Descargar PDF o SVG' : 'Guardar en PDF / Imprimir')}
                aria-label={`Opciones de descarga para ${title}`}
                aria-expanded={allowSvgExport && !onCustomDownload ? dlOpen : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onCustomDownload) {
                    setPinned(false);
                    setDlOpen(false);
                    onCustomDownload();
                  } else if (allowSvgExport) {
                    setPinned(false);
                    setDlOpen((v) => !v);
                  } else {
                    handlePrintPanel();
                  }
                }}
              >
                <Download size={13} strokeWidth={2.1} />
              </button>

              {allowSvgExport && dlOpen && (
                <div className="tool-dl-menu" role="menu">
                  <button type="button" className="tool-dl-item" role="menuitem" onClick={handlePrintPanel}>
                    <Printer size={13} strokeWidth={2} />
                    <span>Imprimir / PDF</span>
                  </button>
                  <button
                    type="button"
                    className="tool-dl-item"
                    role="menuitem"
                    onClick={() => {
                      setDlOpen(false);
                      exportSvgFromContainer(panelRef.current, title);
                    }}
                  >
                    <FileCode2 size={13} strokeWidth={2} />
                    <span>Imagen SVG</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div
            ref={anchorRef}
            className={`info-anchor${pinned ? ' is-open' : ''}${openUp ? ' open-up' : ''}`}
            onMouseEnter={checkDirection}
            onFocus={checkDirection}
          >
            <button
              type="button"
              className="tool-icon-btn tool-info-btn"
              aria-label={`Información sobre ${resolvedTitle}`}
              aria-expanded={pinned}
              onClick={(e) => {
                e.stopPropagation();
                setDlOpen(false);
                checkDirection();
                setPinned((v) => !v);
              }}
            >
              !
            </button>

            <div className={`info-popover${info ? ' info-popover-rich' : ''}`} role="tooltip">
              {info ? (
                <>
                  <div className="pop-head">
                    <span className="pop-head-title">
                      <Info size={16} strokeWidth={2} className="pop-head-icon" />
                      <span>{info.title}</span>
                    </span>
                    {info.badge && <span className="pop-badge">{info.badge}</span>}
                  </div>

                  {info.visual?.kind === 'gradient' && (
                    <div className="pop-gradient-wrap">
                      <div
                        className="pop-gradient-bar"
                        style={{
                          background: `linear-gradient(90deg, ${info.visual.colors.join(', ')})`,
                        }}
                      />
                      <div className="pop-gradient-labels">
                        <span>{info.visual.minLabel}</span>
                        <span>{info.visual.maxLabel}</span>
                      </div>
                    </div>
                  )}

                  {info.visual?.kind === 'legend' && (
                    <div className="pop-legend-row">
                      {info.visual.items.map((item) => (
                        <span key={item.label} className="pop-legend-item">
                          {item.dashed ? (
                            <span className="pop-legend-dash" style={{ borderColor: item.color }} />
                          ) : (
                            <span className="pop-legend-swatch" style={{ background: item.color }} />
                          )}
                          <span>{item.label}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="pop-summary">{info.summary}</p>

                  <ul className="pop-steps">
                    {info.steps.map((st) => {
                      const StepIcon = st.icon;
                      return (
                        <li key={st.title} className="pop-step">
                          <span className="pop-step-icon" aria-hidden="true">
                            <StepIcon size={16} strokeWidth={1.9} />
                          </span>
                          <div className="pop-step-body">
                            <strong>{st.title}:</strong> {st.text}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {info.formula && (
                    <div className="pop-formula">
                      <span className="pop-formula-lbl">
                        <Sigma size={12} strokeWidth={2.2} />
                        <span>{info.formula.label}</span>
                      </span>
                      <code className="pop-formula-expr">{info.formula.expr}</code>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <strong>{resolvedTitle}</strong>
                  {infoText}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className={`panel-head${extraTools ? ' has-extra-tools' : ''}`}>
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

export function PageLoading({ label }: { label?: string }) {
  const { censusMeta } = useCensusYear();
  return (
    <div className="state-banner">
      <span className="spinner" aria-hidden="true" />
      <span>{label || `Cargando datos oficiales del ${censusMeta.shortLabel}...`}</span>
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
