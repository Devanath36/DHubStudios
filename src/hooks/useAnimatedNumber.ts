import { useEffect, useRef, useState } from 'react';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Smoothly animates a numeric value from 0 on mount (or from the previous
 * displayed value on subsequent updates) using an ease-out cubic curve.
 * Automatically snaps to the target when the user prefers reduced motion.
 */
export function useAnimatedNumber(target: number, durationMs = 700): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReducedMotion() ? safeTarget : 0
  );
  const currentRef = useRef<number>(prefersReducedMotion() ? safeTarget : 0);

  useEffect(() => {
    if (prefersReducedMotion() || durationMs <= 0) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const from = currentRef.current;
    const delta = safeTarget - from;
    if (delta === 0) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Ease-out cubic for a brisk start and gentle settle
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress >= 1 ? safeTarget : Math.round(from + delta * eased);

      if (next !== currentRef.current) {
        currentRef.current = next;
        setDisplayValue(next);
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = safeTarget;
        setDisplayValue(safeTarget);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs]);

  return displayValue;
}
