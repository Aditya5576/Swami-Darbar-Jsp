import { useEffect, useId, useRef, type RefObject } from 'react';
import { useBackLayer } from '../utils/navigationStack';

export interface UseDialogA11yOptions {
  /** Set true only when another dialog temporarily covers this one and holds its own Back layer. */
  skipBackLayer?: boolean;
  /** Optional stable ID for navigation debugging/testing. */
  backLayerId?: string;
}

/**
 * Shared accessible dialog behavior:
 * - Escape key closes the dialog
 * - Browser / Android system Back closes the active dialog before its parent view
 * - Locks document body scroll while open
 * - Captures previously focused element and restores focus on close
 * - Moves focus into the dialog container or specified initialFocusRef on open
 */
export function useDialogA11y(
  isOpen: boolean,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
  options?: UseDialogA11yOptions
): RefObject<HTMLDivElement | null> {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const generatedId = useId();
  onCloseRef.current = onClose;

  useBackLayer(
    isOpen && !options?.skipBackLayer,
    options?.backLayerId ?? `dialog-${generatedId}`,
    'dialog',
    () => onCloseRef.current()
  );

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    const scrollContainer = document.getElementById('app-scroll-container');
    const prevContainerOverflowY = scrollContainer ? scrollContainer.style.overflowY : '';
    document.body.style.overflow = 'hidden';
    if (scrollContainer) {
      scrollContainer.style.overflowY = 'hidden';
    }

    const focusTimer = window.setTimeout(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus({ preventScroll: true });
      } else if (containerRef.current) {
        containerRef.current.focus({ preventScroll: true });
      }
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (scrollContainer) {
        scrollContainer.style.overflowY = prevContainerOverflowY;
      }
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [isOpen, initialFocusRef]);

  return containerRef;
}
