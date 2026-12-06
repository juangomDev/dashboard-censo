import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useOutsideClick } from '../../../hooks/useOutsideClick';
import { EXTRA_METRIC_GROUPS, EXTRA_METRIC_SET, METRICS_MAP, PRIMARY_METRICS, type MetricKey } from '../logic/metricsConfig';

interface MetricSelectorProps {
  metric: MetricKey;
  onChange: (next: MetricKey) => void;
}

export const MetricSelector = memo(function MetricSelector({ metric, onChange }: MetricSelectorProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrapRef], []);
  const handleClose = useCallback(() => setOpen(false), []);

  useOutsideClick(open, refs, handleClose);

  const isExtraActive = EXTRA_METRIC_SET.has(metric);

  return (
    <div className="segmented-wrap" ref={wrapRef}>
      <div className="segmented">
        {PRIMARY_METRICS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={metric === item.key ? 'active' : ''}
            onClick={() => {
              onChange(item.key);
              setOpen(false);
            }}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className={`seg-more-btn${isExtraActive ? ' active' : ''}`}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span>{isExtraActive ? METRICS_MAP[metric].short : 'Más'}</span>
          <ChevronDown size={12} strokeWidth={2.3} />
        </button>
      </div>
      {open && (
        <div className="seg-more-menu" role="menu" aria-label="Más variables del mapa">
          {EXTRA_METRIC_GROUPS.map((grp) => (
            <div key={grp.group} className="seg-more-group">
              <div className="seg-more-group-lbl">{grp.group}</div>
              {grp.items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  className={`seg-more-item${metric === item.key ? ' active' : ''}`}
                  onClick={() => {
                    onChange(item.key);
                    setOpen(false);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
