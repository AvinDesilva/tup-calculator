import { useRef, useCallback, useEffect } from "react";
import type { MouseEvent, PointerEvent } from "react";

/** Button handlers that run `callback` on press and repeat it while held. */
export function useHoldRepeat(callback: () => void, delay = 400, interval = 80) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iv    = useRef<ReturnType<typeof setInterval> | null>(null);
  const cbRef = useRef(callback);
  useEffect(() => { cbRef.current = callback; });

  const stop = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (iv.current)    { clearInterval(iv.current);   iv.current = null; }
  }, []);
  useEffect(() => stop, [stop]);

  const start = useCallback((e: PointerEvent) => {
    if (e.button !== 0) return;
    stop();
    cbRef.current();
    timer.current = setTimeout(() => {
      iv.current = setInterval(() => cbRef.current(), interval);
    }, delay);
  }, [delay, interval, stop]);

  // Keyboards and screen readers click without a pointer press (detail 0).
  // Mouse and touch clicks were already counted on press.
  const onClick = useCallback((e: MouseEvent) => {
    if (e.detail === 0) cbRef.current();
  }, []);

  return { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onClick };
}
