import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useOutsideClick } from '../../hooks/useOutsideClick';

interface EduPopoverProps {
  title: string;
  ariaLabel?: string;
  placement?: 'down' | 'up';
  children: ReactNode;
}

export function EduPopover({
  title,
  ariaLabel,
  placement = 'down',
  children,
}: EduPopoverProps) {
  const [pinned, setPinned] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [anchorRef], []);
  const close = useCallback(() => setPinned(false), []);
  useOutsideClick(pinned, refs, close);

  return (
    <div className={`edu-pop-anchor${pinned ? ' is-pinned' : ''}`} ref={anchorRef}>
      <button
        type="button"
        className={`tool-icon-btn edu-pop-trigger${pinned ? ' active' : ''}`}
        aria-label={ariaLabel || title}
        aria-expanded={pinned}
        title={title}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((v) => !v);
        }}
      >
        <BookOpen size={13} strokeWidth={2.2} />
      </button>
      <div className={`edu-popover${placement === 'up' ? ' pos-up' : ''}`} role="tooltip">
        <div className="edu-pop-header">
          <div className="edu-pop-title">
            <BookOpen size={15} strokeWidth={2.2} />
            <span>{title}</span>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
