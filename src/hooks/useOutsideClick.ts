import { useEffect, type RefObject } from 'react';

/**
 * Closes a popover/dropdown when clicking outside any of the given refs or pressing Escape.
 */
export function useOutsideClick(
  active: boolean,
  refs: ReadonlyArray<RefObject<HTMLElement | null>>,
  onClose: () => void
) {
  useEffect(() => {
    if (!active) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const isInside = refs.some((r) => r.current && r.current.contains(target));
      if (!isInside) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [active, refs, onClose]);
}
