import { useCallback, useEffect, useRef, useState } from 'react';
import { samePath } from '../game/engine.js';
import { createGame, playMove, isAiTurn, remainingTime, serialize, deserialize, si } from '../game/game.js';
import { requestAiMove } from '../game/aiClient.js';
import { useAnimator } from './useAnimator.js';
import { useSelection } from './useSelection.js';
import { load, save } from '../lib/storage.js';
import { playSound } from '../lib/sound.js';

function initialGame(defaultSetup, storageKey) {
  const saved = storageKey ? deserialize(load(storageKey, null)) : null;
  if (saved && !saved.result) return saved;
  return createGame(defaultSetup);
}

/**
 * Bu cihazda oynanılan oyun: botla və ya dostla bir ekranda (jetonsuz).
 * active — oyun ekranda görünür: bot yalnız onda gediş edir, saat da yalnız onda işləyir.
 * storageKey — yarımçıq oyun səhifə yenilənəndə davam etsin.
 * onFinish(game) — oyun bitəndə bir dəfə çağırılır (statistika üçün).
 */
export function useDamaGame({ defaultSetup, active, storageKey, onFinish }) {
  const [game, setGame] = useState(() => initialGame(defaultSetup, storageKey));
  const [past, setPast] = useState([]);
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [showResult, setShowResult] = useState(false);
  const { anim, animate, cancel } = useAnimator();

  const gameRef = useRef(game);
  gameRef.current = game;
  const pastRef = useRef(past);
  pastRef.current = past;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const tokenRef = useRef(0);
  const recordedRef = useRef(null);
  const hintTimer = useRef(null);

  // ——— Gedişin icrası (animasiya ilə) ———
  const commit = useCallback(
    (move, startAt = 0) => {
      const base = gameRef.current;
      if (base.result) return;
      const next = playMove(base, move, Date.now());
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

  const humanTurn =
    active && !game.result && !anim && !thinking && (game.setup.mode === 'local' || game.turn === game.humanSide);
  const { view, clickSquare, clearSelection } = useSelection({ legal: game.legal, enabled: humanTurn, commit });

  // ——— Botun növbəsi ———
  useEffect(() => {
    if (!active || anim || !isAiTurn(game)) return undefined;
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

  // ——— Saat: oyun ekranda deyilsə, dayanır ———
  const pausedAt = useRef(null);
  useEffect(() => {
    if (!game.clocks || game.result) return undefined;
    if (!active) {
      pausedAt.current ??= Date.now();
      return undefined;
    }
    if (pausedAt.current !== null) {
      const paused = Date.now() - pausedAt.current;
      pausedAt.current = null;
      setGame((g) => ({ ...g, turnStartedAt: g.turnStartedAt + paused }));
    }
    setNow(Date.now());
    const iv = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(iv);
  }, [game.clocks, game.result, active]);

  useEffect(() => {
    if (!active || !game.clocks || game.result || anim) return;
    if (remainingTime(game, game.turn, now) <= 0) {
      tokenRef.current++;
      setThinking(false);
      setGame((g) => ({
        ...g,
        result: { winner: -g.turn, reason: 'time' },
        clocks: g.clocks.map((c, i) => (i === si(g.turn) ? 0 : c)),
      }));
    }
  }, [now, game, anim, active]);

  // ——— Nəticə: statistika + səs (hər oyun üçün bir dəfə) ———
  useEffect(() => {
    if (!game.result || recordedRef.current === game.startedAt) return;
    recordedRef.current = game.startedAt;
    onFinishRef.current?.(game);
    const { winner } = game.result;
    const humanWon = game.setup.mode === 'local' || winner === game.humanSide;
    playSound(winner === 0 ? 'draw' : humanWon ? 'win' : 'lose');
  }, [game]);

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

  // ——— Əmrlər ———
  const newGame = useCallback(
    (setup) => {
      cancel();
      tokenRef.current++;
      clearTimeout(hintTimer.current);
      pausedAt.current = null;
      setThinking(false);
      setPast([]);
      clearSelection();
      setHint(null);
      setShowResult(false);
      setGame(createGame(setup || gameRef.current.setup));
    },
    [cancel, clearSelection],
  );

  const canUndo = !anim && game.setup.clock === 'none' && past.length > 0;

  const undo = useCallback(() => {
    if (anim || gameRef.current.setup.clock !== 'none') return;
    const stack = [...pastRef.current];
    let target = stack.pop();
    if (!target) return;
    // Botla oyunda öz gedişinə qədər geri qayıdırıq
    while (isAiTurn(target) && stack.length) target = stack.pop();
    tokenRef.current++;
    setThinking(false);
    clearSelection();
    setHint(null);
    setPast(stack);
    setGame({ ...target, turnStartedAt: Date.now() });
  }, [anim, clearSelection]);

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
    kind: 'local',
    game,
    anim,
    thinking,
    humanTurn,
    view,
    hint,
    hintLoading,
    timeOf: (side) => remainingTime(game, side, anim ? anim.startedAt : now),
    showResult,
    setShowResult,
    canUndo,
    clickSquare,
    newGame,
    undo,
    resign,
    askHint,
  };
}
