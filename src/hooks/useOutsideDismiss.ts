import { useEffect, type RefObject } from 'react';

/**
 * Dismisses transient, non-destructive popovers/panels (e.g., reader font/theme menus,
 * quick-jump index drawers) when the user taps/clicks outside the provided container ref(s)
 * or presses Escape.
 *
 * Intentionally NOT used for destructive confirmations, backup restore confirmations,
 * payment workflows, or unsaved-form dialogs.
 */
export function useOutsideDismiss(
  isOpen: boolean,
  refs: ReadonlyArray<RefObject<HTMLElement | null>>,
  onDismiss: () => void
): void {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const handlePointerDown = (event: PointerEvent | MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;

      for (const ref of refs) {
        const el = ref.current;
        if (el && el.contains(target)) {
          return;
        }
      }
      onDismiss();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onDismiss();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, refs, onDismiss]);
}
