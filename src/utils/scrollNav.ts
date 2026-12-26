/**
 * Shared scroll navigation helpers for instant chapter/section/page transitions
 * while preserving intentional smooth scrolling and respecting reduced motion.
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scroll behavior for intentional in-page jumps (continue reading, search hit,
 * editorial note jump, or re-tapping the active tab to scroll up).
 */
export function getIntentionalScrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}

/**
 * Immediately positions the app scroll container (or window) at `top` with zero
 * animation delay, overriding any inherited CSS smooth-scroll behavior.
 */
export function scrollContainerInstant(top = 0, explicitContainer?: HTMLElement | null): void {
  if (typeof document === 'undefined' && typeof window === 'undefined') return;
  const targetTop = Math.max(0, Math.round(top));
  const container =
    explicitContainer ??
    (typeof document !== 'undefined' ? document.getElementById('app-scroll-container') : null);

  if (container) {
    try {
      container.scrollTo({ top: targetTop, behavior: 'instant' as ScrollBehavior });
    } catch {
      container.scrollTop = targetTop;
    }
    if (container.scrollTop !== targetTop && targetTop === 0) {
      container.scrollTop = 0;
    }
    return;
  }

  if (typeof window !== 'undefined') {
    try {
      window.scrollTo({ top: targetTop, behavior: 'instant' as ScrollBehavior });
    } catch {
      window.scrollTo(0, targetTop);
    }
  }
}

/**
 * Immediately scrolls an element to the top edge of its scroll viewport without animation.
 */
export function scrollElementToStartInstant(el: HTMLElement | null | undefined): void {
  if (!el) return;
  try {
    el.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
  } catch {
    el.scrollIntoView({ block: 'start' });
  }
}

/**
 * True when an editable text field currently holds focus (prevents viewport
 * reset guards from fighting iOS Safari / standalone PWA keyboard panning).
 */
export function isEditableElementFocused(): boolean {
  if (typeof document === 'undefined') return false;
  const active = document.activeElement as HTMLElement | null;
  if (!active) return false;
  const tag = active.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (active.isContentEditable) return true;
  if (tag === 'INPUT') {
    const type = (active as HTMLInputElement).type?.toLowerCase() ?? 'text';
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'hidden'].includes(type);
  }
  return false;
}

/**
 * Heuristic check for an open mobile virtual keyboard via visualViewport height delta.
 */
export function isVirtualKeyboardLikelyOpen(): boolean {
  if (typeof window === 'undefined' || !window.visualViewport) return false;
  const innerH = window.innerHeight || 0;
  const vvH = window.visualViewport.height || 0;
  if (innerH <= 0 || vvH <= 0) return false;
  return innerH - vvH > 120;
}

