import { useEffect } from 'react';

/**
 * J1 — one shared way to close any menu / dropdown / panel.
 * Closes when the user taps or clicks OUTSIDE the element (works for mouse AND
 * phone touch via `pointerdown`), presses Escape, or (optionally) scrolls the page.
 *
 * Wrap the trigger button AND the panel in one element and give it `ref`, so that
 * tapping the trigger counts as "inside" (its own onClick does the toggle) and does
 * not immediately re-close.
 */
export function useDismiss(
  ref: React.RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
  closeOnScroll: boolean = false,
): void {
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: Event) => {
      const t = e.target as Node;
      if (ref.current && !ref.current.contains(t)) onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const onScroll = () => onClose();
    // Bind on the next tick so the click that opened the menu doesn't close it.
    const id = window.setTimeout(() => {
      document.addEventListener('pointerdown', onPointer, true);
      document.addEventListener('keydown', onKey, true);
      if (closeOnScroll) window.addEventListener('scroll', onScroll, true);
    }, 0);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, onClose, ref, closeOnScroll]);
}
