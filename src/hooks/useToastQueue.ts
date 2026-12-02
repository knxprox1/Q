import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  FeedbackToastItem,
  FeedbackToastTone,
} from '../components/FeedbackToastHost';

export function useToastQueue() {
  const [toasts, setToasts] = useState<FeedbackToastItem[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const toastCounterRef = useRef<number>(0);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (options: {
      message: string;
      tone: FeedbackToastTone;
      durationMs?: number | null;
      dedupeKey?: string;
      actionLabel?: string;
      onAction?: () => void;
    }) => {
      const id = options.dedupeKey ?? `toast-${++toastCounterRef.current}`;
      const existingTimer = toastTimersRef.current.get(id);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
        toastTimersRef.current.delete(id);
      }

      const nextItem: FeedbackToastItem = {
        id,
        tone: options.tone,
        message: options.message,
        durationMs: options.durationMs,
        actionLabel: options.actionLabel,
        onAction: options.onAction,
      };

      setToasts((prev) => {
        const filtered = prev.filter((item) => item.id !== id);
        const combined = [...filtered, nextItem];
        if (combined.length > 2) {
          const evicted = combined.slice(0, combined.length - 2);
          for (const item of evicted) {
            const evictedTimer = toastTimersRef.current.get(item.id);
            if (evictedTimer !== undefined) {
              window.clearTimeout(evictedTimer);
              toastTimersRef.current.delete(item.id);
            }
          }
          return combined.slice(combined.length - 2);
        }
        return combined;
      });

      const resolvedDuration =
        options.durationMs === undefined
          ? options.tone === 'error' || options.tone === 'warning'
            ? 5500
            : 3000
          : options.durationMs;

      if (resolvedDuration !== null && resolvedDuration > 0 && typeof window !== 'undefined') {
        const timer = window.setTimeout(() => {
          toastTimersRef.current.delete(id);
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, resolvedDuration);
        toastTimersRef.current.set(id, timer);
      }
    },
    []
  );

  useEffect(() => {
    const timersMap = toastTimersRef.current;
    return () => {
      for (const timer of timersMap.values()) {
        window.clearTimeout(timer);
      }
      timersMap.clear();
    };
  }, []);

  return {
    toasts,
    pushToast,
    dismissToast,
  };
}
