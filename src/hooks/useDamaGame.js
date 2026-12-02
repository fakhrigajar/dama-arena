import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { samePath } from '../game/engine.js';
import { createGame, playMove, isAiTurn, remainingTime, serialize, deserialize, si } from '../game/game.js';
import { requestAiMove } from '../game/aiClient.js';
import { useAnimator } from './useAnimator.js';
import { load, save, recordResult, loadStats } from '../lib/storage.js';
import { playSound } from '../lib/sound.js';

const EMPTY = new Set();

function initialGame(defaultSetup, storageKey) {
  const saved = storageKey ? deserialize(load(storageKey, null)) : null;
  if (saved && !saved.result) return saved;
  return createGame(defaultSetup);
}

/**
 * Oyunun bütün məntiqi: seçim, gedişlər, kompüter, saat, geri alma, ipucu, statistika.
 * storageKey/statsKey — hər hesabın öz oyunu və statistikası (null: heç nə yadda saxlanmır).
 * onFinish(game) — oyun bitəndə bir dəfə çağırılır (jetonların ödənməsi üçün).
 * needStake — jetonsuz oyun oynanmır: stavka qoyulana qədər lövhə, kompüter və saat dayanır.
 */
export function useDamaGame({ defaultSetup, active, storageKey = 'game', statsKey = 'stats', onFinish, needStake = false }) {
  const [game, setGame] = useState(() => initialGame(defaultSetup, storageKey));
  const live = !needStake || !!game.stake; // oyun həqiqətən başlayıbmı
  const [past, setPast] = useState([]);
  const [sel, setSel] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stats, setStats] = useState(() => loadStats(statsKey));
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const [showResult, setShowResult] = useState(false);
  const { anim, animate, cancel } = useAnimator();

  const gameRef = useRef(game);
  gameRef.current = game;
  const pastRef = useRef(past);
  pastRef.current = past;
  const tokenRef = useRef(0);
  const recordedRef = useRef(null);
  const hintTimer = useRef(null);

  // ——— Gedişin icrası (animasiya ilə) ———
  const commit = useCallback(
    (move, startAt = 0) => {
      const base = gameRef.current;
      if (base.result) return;
      const next = playMove(base, move, Date.now());
      setSel(null);
      setHint(null);
      animate(base, move, {
        startAt,
        onHop: (captured) => playSound(captured ? 'capture' : 'move'),
        onDone: () => {
          setPast((p) => [...p, base]);
          setGame({ ...next, turnStartedAt: Date.now() });
          if (move.promotes) playSound('king');
        },
      });
    },
    [animate],
  );

  // ——— Kompüterin növbəsi ———
  useEffect(() => {
    if (!active || !live || anim || !isAiTurn(game)) return undefined;
    const token = ++tokenRef.current;
    let timer;
    setThinking(true);
    const t0 = Date.now();
    requestAiMove(game.board, game.turn, game.setup.variant, game.setup.level).then((path) => {
      if (token !== tokenRef.current) return;
      timer = setTimeout(() => {
        if (token !== tokenRef.current) return;
        setThinking(false);
        const g = gameRef.current;
        const m = g.legal.find((x) => samePath(x.path, path)) || g.legal[0];
        if (m) commit(m);
      }, Math.max(0, 450 - (Date.now() - t0)));
    });
    return () => {
      tokenRef.current++;
      clearTimeout(timer);
      setThinking(false);
    };
  }, [game, anim, active, commit]);

  // ——— Saat ———
  useEffect(() => {
    if (!game.clocks || game.result || !live) return undefined;
    const iv = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(iv);
  }, [game.clocks, game.result, live]);

  useEffect(() => {
    if (!game.clocks || game.result || anim || !live) return;
    if (remainingTime(game, game.turn, now) <= 0) {
      tokenRef.current++;
      setThinking(false);
      setGame((g) => ({
        ...g,
        result: { winner: -g.turn, reason: 'time' },
        clocks: g.clocks.map((c, i) => (i === si(g.turn) ? 0 : c)),
      }));
    }
  }, [now, game, anim]);

  // ——— Nəticə: statistika + səs (hər oyun üçün bir dəfə) ———
  useEffect(() => {
    if (!game.result || recordedRef.current === game.startedAt) return;
    recordedRef.current = game.startedAt;
    setStats(recordResult(game, statsKey));
    onFinishRef.current?.(game);
    const { winner } = game.result;
    const humanWon = game.setup.mode === 'local' || winner === game.humanSide;
    playSound(winner === 0 ? 'draw' : humanWon ? 'win' : 'lose');
  }, [game, statsKey]);

  useEffect(() => {
    if (!game.result) {
      setShowResult(false);
      return undefined;
    }
    const t = setTimeout(() => setShowResult(true), 600);
    return () => clearTimeout(t);
  }, [game.result]);

  // ——— Yadda saxlama ———
  useEffect(() => {
    if (!anim && storageKey) save(storageKey, serialize(game));
  }, [game, anim, storageKey]);

  // ——— Seçim və mümkün gedişlər ———
  const humanTurn =
    live && !game.result && !anim && !thinking && (game.setup.mode === 'local' || game.turn === game.humanSide);

  const view = useMemo(() => {
    if (!humanTurn) return { movable: EMPTY, prefix: null, cands: [], hops: EMPTY, finals: EMPTY };
    const movable = new Set(game.legal.map((m) => m.from));
    const prefix = sel || (movable.size === 1 ? [[...movable][0]] : null);
    const cands = prefix ? game.legal.filter((m) => prefix.every((s, i) => m.path[i] === s)) : [];
    const hops = new Set(
      cands.filter((m) => m.path.length > prefix.length).map((m) => m.path[prefix.length]),
    );
    const finals = new Set(cands.map((m) => m.to));
    return { movable, prefix, cands, hops, finals };
  }, [humanTurn, game.legal, sel]);

  // dropped: daş sürüklənib bu xanaya buraxılıb — animasiya buradan davam edir
  const clickSquare = useCallback(
    (s, { dropped = false } = {}) => {
      if (!humanTurn) return;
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
          const c2 = cands.filter((m) => m.path[prefix.length] === s);
          if (c2.length === 1) return commit(c2[0], dropped ? prefix.length : 0);
          setSel([...prefix, s]);
          playSound('select');
          return;
        }
        const byFinal = cands.filter((m) => m.to === s);
        if (byFinal.length === 1) return commit(byFinal[0], dropped ? byFinal[0].path.length - 1 : 0);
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
    [humanTurn, view, sel, commit],
  );

  // ——— Əmrlər ———
  // stakeFor(humanSide) — yeni oyunun jeton məlumatı (tərəflər oyun yarananda bəlli olur)
  const newGame = useCallback(
    (setup, stakeFor) => {
      cancel();
      tokenRef.current++;
      clearTimeout(hintTimer.current);
      setThinking(false);
      setPast([]);
      setSel(null);
      setHint(null);
      setShowResult(false);
      const g0 = createGame(setup || gameRef.current.setup);
      setGame({ ...g0, stake: stakeFor ? stakeFor(g0.humanSide) : null });
    },
    [cancel],
  );

  // Yarımçıq buraxılan oyunun nəticəsi statistikaya yazılsın
  const recordAbandoned = useCallback(
    (g, result) => setStats(recordResult({ ...g, result }, statsKey)),
    [statsKey],
  );

  // Jetonlu oyun bitəndən sonra geri almaq olmaz — nəticə artıq ödənib
  const canUndo = !anim && game.setup.clock === 'none' && past.length > 0 && !(game.result && game.stake);

  const undo = useCallback(() => {
    if (anim || gameRef.current.setup.clock !== 'none') return;
    if (gameRef.current.result && gameRef.current.stake) return;
    const stack = [...pastRef.current];
    let target = stack.pop();
    if (!target) return;
    // Kompüterə qarşı oyunda öz gedişinə qədər geri qayıdırıq
    while (isAiTurn(target) && stack.length) target = stack.pop();
    tokenRef.current++;
    setThinking(false);
    setSel(null);
    setHint(null);
    setPast(stack);
    setGame({ ...target, turnStartedAt: Date.now() });
  }, [anim]);

  const resign = useCallback(() => {
    const g = gameRef.current;
    if (g.result) return;
    cancel();
    tokenRef.current++;
    setThinking(false);
    const loser = g.setup.mode === 'ai' ? g.humanSide : g.turn;
    setGame({ ...g, result: { winner: -loser, reason: 'resign' } });
  }, [cancel]);

  const askHint = useCallback(() => {
    const g = gameRef.current;
    if (!humanTurn || hintLoading) return;
    setHintLoading(true);
    requestAiMove(g.board, g.turn, g.setup.variant, 'hint').then((path) => {
      setHintLoading(false);
      if (gameRef.current !== g || !path) return;
      setHint(path);
      clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setHint(null), 4500);
    });
  }, [humanTurn, hintLoading]);

  useEffect(() => () => clearTimeout(hintTimer.current), []);

  return {
    game,
    anim,
    thinking,
    humanTurn,
    view,
    hint,
    hintLoading,
    now: anim ? anim.startedAt : now,
    stats,
    showResult,
    setShowResult,
    canUndo,
    clickSquare,
    live,
    newGame,
    recordAbandoned,
    undo,
    resign,
    askHint,
  };
}
