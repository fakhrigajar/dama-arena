import { useCallback, useMemo, useState } from 'react';
import { playSound } from '../lib/sound.js';

const EMPTY = new Set();
const NO_VIEW = { movable: EMPTY, prefix: null, cands: [], hops: EMPTY, finals: EMPTY };

/**
 * Daşın seçilməsi və gedişin qurulması (həm yerli, həm onlayn oyun üçün).
 * legal — qanuni gedişlər, enabled — oyunçunun növbəsidir,
 * commit(move, startAt) — gediş seçildi (startAt: daş sürüklənib buraxılıbsa, animasiyanın başladığı addım).
 */
export function useSelection({ legal, enabled, commit }) {
  const [sel, setSel] = useState(null);

  const view = useMemo(() => {
    if (!enabled || !legal) return NO_VIEW;
    const movable = new Set(legal.map((m) => m.from));
    const prefix = sel || (movable.size === 1 ? [[...movable][0]] : null);
    const cands = prefix ? legal.filter((m) => prefix.every((s, i) => m.path[i] === s)) : [];
    const hops = new Set(cands.filter((m) => m.path.length > prefix.length).map((m) => m.path[prefix.length]));
    const finals = new Set(cands.map((m) => m.to));
    return { movable, prefix, cands, hops, finals };
  }, [enabled, legal, sel]);

  const clickSquare = useCallback(
    (s, { dropped = false } = {}) => {
      if (!enabled) return;
      const { movable, prefix, cands, hops } = view;
      const midCapture = sel && sel.length > 1;

      if (!midCapture && movable.has(s)) {
        if (sel && sel[0] === s) setSel(null);
        else {
          setSel([s]);
          playSound('select');
        }
        return;
      }
      if (prefix) {
        if (hops.has(s)) {
          const next = cands.filter((m) => m.path[prefix.length] === s);
          if (next.length === 1) {
            setSel(null);
            return commit(next[0], dropped ? prefix.length : 0);
          }
          setSel([...prefix, s]);
          playSound('select');
          return;
        }
        const byFinal = cands.filter((m) => m.to === s);
        if (byFinal.length === 1) {
          setSel(null);
          return commit(byFinal[0], dropped ? byFinal[0].path.length - 1 : 0);
        }
        if (byFinal.length > 1) {
          // Eyni xanaya bir neçə yol var — ortaq hissəni seçib, qalanını oyunçuya saxlayırıq
          let common = byFinal[0].path;
          for (const m of byFinal) {
            let k = 0;
            while (k < common.length && m.path[k] === common[k]) k++;
            common = common.slice(0, k);
          }
          if (common.length > prefix.length) setSel(common);
          return;
        }
      }
      if (!midCapture) setSel(null);
    },
    [enabled, view, sel, commit],
  );

  return { view, clickSquare, clearSelection: useCallback(() => setSel(null), []) };
}
