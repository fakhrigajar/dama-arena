import { useCallback, useEffect, useRef, useState } from 'react';
import { between } from '../game/engine.js';

export const HOP_MS = 190;

const prefersReducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

// Daşı yol boyunca xana-xana hərəkət etdirir, vurulan daşları yolda "söndürür"
export function useAnimator() {
  const [anim, setAnim] = useState(null);
  const timer = useRef(null);

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    setAnim(null);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  /**
   * startAt — daşın artıq durduğu yol indeksi (daş sürüklənib həmin xanaya buraxılıbsa).
   * Onda animasiya oradan davam edir, ondan əvvəl vurulan daşlar dərhal söndürülür.
   */
  const animate = useCallback((base, move, { onHop, onDone, startAt = 0 } = {}) => {
    clearTimeout(timer.current);
    const id = base.ids[move.from];
    const startedAt = Date.now();
    const victimsOf = (step) =>
      between(move.path[step - 1], move.path[step])
        .filter((s) => move.captures.includes(s))
        .map((s) => base.ids[s]);

    if (prefersReducedMotion()) {
      onHop?.(move.captures.length > 0);
      onDone?.();
      return;
    }

    const start = Math.max(0, Math.min(startAt, move.path.length - 1));
    const removed = [];
    for (let k = 1; k <= start; k++) removed.push(...victimsOf(k));
    setAnim({ id, sq: move.path[start], removed, startedAt });
    if (start > 0) onHop?.(removed.length > 0);

    let step = start;
    const hop = () => {
      step += 1;
      if (step < move.path.length) {
        const victims = victimsOf(step);
        setAnim((a) => a && { ...a, sq: move.path[step], removed: [...a.removed, ...victims] });
        onHop?.(victims.length > 0);
        timer.current = setTimeout(hop, HOP_MS);
      } else {
        setAnim(null);
        onDone?.();
      }
    };
    // Buraxılmış daş xanaya oturana qədər bir addım gözləyirik
    timer.current = setTimeout(hop, start > 0 ? HOP_MS : 16);
  }, []);

  return { anim, animate, cancel };
}
