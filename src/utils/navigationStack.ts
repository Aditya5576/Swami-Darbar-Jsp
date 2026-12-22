import { useEffect, useRef } from 'react';

export type BackLayerKind = 'dialog' | 'subview' | 'tab';

export interface BackLayerEntry {
  id: string;
  kind: BackLayerKind;
  onDismiss: () => void;
}

interface HistoryMarkerState {
  swamiNav: true;
  id: string;
  depth: number;
}

function isBrowserHistoryAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.history !== 'undefined' &&
    typeof window.history.pushState === 'function' &&
    typeof window.history.back === 'function'
  );
}

/**
 * Lightweight, dependency-free LIFO Back/History controller.
 * - Dialogs always dismiss before nested sub-views, which dismiss before secondary main tabs.
 * - When the stack is empty (Calendar home with no open dialogs), browser Back exits normally.
 * - Deduplicates identical active IDs and guards synthetic history.back() calls so rapid taps,
 *   React StrictMode double-mounts, and direct view switches never cause loops or blank screens.
 */
export function createBackNavigationController() {
  const stack: BackLayerEntry[] = [];
  let listenerAttached = false;
  let suppressPopstateCount = 0;
  let suppressResetTimer: number | null = null;
  let pendingBackTimer: number | null = null;
  let initializedBaseState = false;
  let seq = 0;

  const clearPendingBack = () => {
    if (pendingBackTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(pendingBackTimer);
      pendingBackTimer = null;
    }
  };

  const ensureBaseState = () => {
    if (initializedBaseState || !isBrowserHistoryAvailable()) return;
    initializedBaseState = true;
    const current = window.history.state as Partial<HistoryMarkerState> | null;
    if (!current || current.swamiNav !== true) {
      try {
        window.history.replaceState({ swamiNav: true, id: '__root__', depth: 0 }, '');
      } catch {
        // History API may throw in opaque sandboxed iframes — stack still works in memory
      }
    }
  };

  const handlePopState = () => {
    if (suppressPopstateCount > 0) {
      suppressPopstateCount -= 1;
      if (suppressPopstateCount === 0 && suppressResetTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(suppressResetTimer);
        suppressResetTimer = null;
      }
      return;
    }
    if (stack.length === 0) {
      return; // Legitimate browser exit when no internal layer is open
    }
    const top = stack.pop();
    if (top) {
      try {
        top.onDismiss();
      } catch {
        // Never allow a closing handler error to break navigation
      }
    }
  };

  const attachListener = () => {
    if (listenerAttached || typeof window === 'undefined') return;
    listenerAttached = true;
    window.addEventListener('popstate', handlePopState);
  };

  const scheduleHistoryBackIfMatching = (layerId: string) => {
    if (!isBrowserHistoryAvailable()) return;
    clearPendingBack();
    pendingBackTimer = window.setTimeout(() => {
      pendingBackTimer = null;
      const state = window.history.state as Partial<HistoryMarkerState> | null;
      if (state?.swamiNav === true && state.id === layerId) {
        suppressPopstateCount += 1;
        if (suppressResetTimer !== null) window.clearTimeout(suppressResetTimer);
        suppressResetTimer = window.setTimeout(() => {
          suppressPopstateCount = 0;
          suppressResetTimer = null;
        }, 400);
        try {
          window.history.back();
        } catch {
          suppressPopstateCount = Math.max(0, suppressPopstateCount - 1);
        }
      }
    }, 0);
  };

  const register = (id: string, kind: BackLayerKind, onDismiss: () => void): void => {
    attachListener();
    ensureBaseState();
    clearPendingBack();

    const existingIdx = stack.findIndex(entry => entry.id === id);
    if (existingIdx !== -1) {
      // Update callback in place without duplicating browser history entries
      stack[existingIdx] = { id, kind, onDismiss };
      return;
    }

    stack.push({ id, kind, onDismiss });
    if (isBrowserHistoryAvailable()) {
      try {
        window.history.pushState(
          { swamiNav: true, id, depth: stack.length } satisfies HistoryMarkerState,
          ''
        );
      } catch {
        // Safe fallback in restricted iframe history environments
      }
    }
  };

  const unregister = (id: string, syncHistory = true): void => {
    const idx = stack.findIndex(entry => entry.id === id);
    if (idx === -1) {
      // Already popped by popstate or never registered — do NOT call history.back()
      return;
    }
    const wasTop = idx === stack.length - 1;
    stack.splice(idx, 1);
    if (syncHistory && wasTop) {
      scheduleHistoryBackIfMatching(id);
    }
  };

  /** Pop and dismiss the topmost active layer programmatically (used by tests & custom handlers). */
  const dismissTop = (): boolean => {
    const top = stack.pop();
    if (!top) return false;
    top.onDismiss();
    scheduleHistoryBackIfMatching(top.id);
    return true;
  };

  const nextId = (prefix: string): string => {
    seq += 1;
    return `${prefix}-${seq}`;
  };

  const getStackSnapshot = (): ReadonlyArray<{ id: string; kind: BackLayerKind }> =>
    stack.map(entry => ({ id: entry.id, kind: entry.kind }));

  const resetForTests = () => {
    clearPendingBack();
    if (suppressResetTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(suppressResetTimer);
      suppressResetTimer = null;
    }
    stack.length = 0;
    suppressPopstateCount = 0;
    initializedBaseState = false;
  };

  const dispose = () => {
    clearPendingBack();
    if (listenerAttached && typeof window !== 'undefined') {
      window.removeEventListener('popstate', handlePopState);
      listenerAttached = false;
    }
  };

  return {
    register,
    unregister,
    dismissTop,
    nextId,
    getStackSnapshot,
    resetForTests,
    dispose,
  };
}

export const appBackController = createBackNavigationController();

/**
 * Registers an active dialog, nested sub-view, or secondary tab with the app Back/History stack.
 * Handles Android system Back, browser Back/Forward, rapid taps, and StrictMode safely.
 */
export function useBackLayer(
  active: boolean,
  layerId: string,
  kind: BackLayerKind,
  onDismiss: () => void
): void {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!active) return;
    appBackController.register(layerId, kind, () => onDismissRef.current());
    return () => {
      appBackController.unregister(layerId, true);
    };
  }, [active, layerId, kind]);
}
