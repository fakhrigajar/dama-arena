import { useCallback, useEffect, useRef, useState } from 'react';
import { samePath } from '../game/engine.js';
import { createGame, playMove, si } from '../game/game.js';
import { useAnimator } from './useAnimator.js';
import { useSelection } from './useSelection.js';
import { playSound } from '../lib/sound.js';

// Serverin göndərdiyi vəziyyətdən lövhəni qurur: gedişlər yerli mühərriklə təkrarlanır
function build(srv) {
  let g = createGame({ mode: 'online', variant: srv.variant, clock: srv.clock });
  g = { ...g, clocks: null }; // onlayn oyunun saatı serverdədir
  for (const path of srv.paths) {
    const m = g.legal.find((x) => samePath(x.path, path));
    if (!m) break;
    g = playMove(g, m);
  }
  return { ...g, id: srv.id, humanSide: srv.you, srv, result: srv.result };
}

/**
 * Onlayn oyunun lövhəsi. Öz gedişimiz dərhal göstərilir və serverə göndərilir;
 * rəqibin gedişi serverdən gələndə animasiya ilə oynanılır. Nəticə və saat — serverindir.
 * Qaytardığı obyekt useDamaGame ilə eyni quruluşdadır (Play səhifəsi ikisini də göstərir).
 */
export function useOnlineGame(net, { active }) {
  const srv = net.game;
  const [game, setGame] = useState(() => (srv ? build(srv) : null));
  const [showResult, setShowResult] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const { anim, animate } = useAnimator();
  const gameRef = useRef(game);
  gameRef.current = game;
  const pending = useRef(false); // öz gedişimiz serverin təsdiqini gözləyir
  const seen = useRef({ id: null, result: false, drawOffer: null, rematch: null });

  // ——— Serverin vəziyyəti ilə uzlaşdırma ———
  useEffect(() => {
    if (anim) return; // animasiya bitəndən sonra
    const cur = gameRef.current;
    if (!srv) {
      pending.current = false;
      if (cur) setGame(null);
      return;
    }
    if (!cur || cur.id !== srv.id || srv.rejected) {
      pending.current = false;
      setGame(build(srv));
      return;
    }
    const local = cur.moves;
    const remote = srv.paths;
    const samePrefix = (n) => {
      for (let i = 0; i < n; i++) if (!samePath(local[i].path, remote[i])) return false;
      return true;
    };
    if (remote.length === local.length && samePrefix(remote.length)) {
      pending.current = false;
      setGame((g) => ({ ...g, srv, result: srv.result }));
      return;
    }
    if (remote.length === local.length + 1 && samePrefix(local.length)) {
      // Rəqibin (və ya başqa vərəqdən öz) yeni gedişi
      const move = cur.legal.find((m) => samePath(m.path, remote[local.length]));
      if (move) {
        const next = playMove(cur, move);
        animate(cur, move, {
          onHop: (captured) => playSound(captured ? 'capture' : 'move'),
          onDone: () => {
            setGame({ ...next, srv, result: srv.result });
            if (move.promotes) playSound('king');
          },
        });
        return;
      }
    }
    if (pending.current && !srv.result && local.length === remote.length + 1 && samePrefix(remote.length)) {
      setGame((g) => ({ ...g, srv }));
      return;
    }
    pending.current = false;
    setGame(build(srv));
  }, [srv, anim, animate]);

  // ——— Bildirişlər: oyun tapıldı, təkliflər, nəticə ———
  useEffect(() => {
    if (!srv) return;
    const s = seen.current;
    const you = srv.you;
    if (s.id !== srv.id) {
      // Səhifə yenilənəndə artıq bitmiş oyun üçün səs çalınmır
      seen.current = { id: srv.id, result: !!srv.result, drawOffer: srv.drawOffer, rematch: srv.rematch };
      if (!srv.result && srv.paths.length === 0) playSound('start');
      return;
    }
    if (srv.drawOffer === -you && s.drawOffer !== -you) playSound('notify');
    if (srv.rematch === -you && s.rematch !== -you) playSound('notify');
    if (srv.result && !s.result) {
      const w = srv.result.winner;
      playSound(w === 0 ? 'draw' : w === you ? 'win' : 'lose');
    }
    seen.current = { id: srv.id, result: !!srv.result, drawOffer: srv.drawOffer, rematch: srv.rematch };
  }, [srv]);

  const resultKey = game?.result ? game.id : null;
  useEffect(() => {
    if (!resultKey) {
      setShowResult(false);
      return undefined;
    }
    const t = setTimeout(() => setShowResult(true), 600);
    return () => clearTimeout(t);
  }, [resultKey]);

  // ——— Saat və geri sayımlar ———
  const ticking = !!srv && !srv.result;
  useEffect(() => {
    if (!ticking) return undefined;
    setNow(Date.now());
    const iv = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(iv);
  }, [ticking]);
  const since = srv ? Math.max(0, now - srv.at) : 0;
  const countdown = (ms) => (ms == null ? null : Math.max(0, ms - since));

  // ——— Gedişlər ———
  const { move: sendMove } = net;
  const commit = useCallback(
    (move, startAt = 0) => {
      const base = gameRef.current;
      if (!base || base.result) return;
      const next = playMove(base, move);
      pending.current = true;
      sendMove(base.id, base.moves.length, move.path);
      animate(base, move, {
        startAt,
        onHop: (captured) => playSound(captured ? 'capture' : 'move'),
        onDone: () => {
          setGame((g) => (g && g.id === base.id ? { ...next, srv: g.srv } : g));
          if (move.promotes) playSound('king');
        },
      });
    },
    [animate, sendMove],
  );

  const humanTurn =
    active && net.conn === 'open' && !!game && !game.result && !anim && game.turn === game.humanSide;
  const { view, clickSquare } = useSelection({ legal: game?.legal, enabled: humanTurn, commit });

  const you = game?.humanSide ?? 1;
  const id = game?.id;
  return {
    kind: 'online',
    game,
    anim,
    thinking: false,
    humanTurn,
    view,
    hint: null,
    timeOf: (side) => {
      if (!srv?.clocks) return null;
      const t = srv.clocks[si(side)];
      return srv.result || srv.running !== side ? t : Math.max(0, t - since);
    },
    showResult,
    setShowResult,
    clickSquare,
    resign: () => id && net.resign(id),
    // Onlayn oyuna xas
    players: srv?.players || null,
    stake: srv?.stake ?? 0, // hesablar bağlı olanda 0 — oyun jetonsuzdur
    pot: srv?.pot ?? null,
    connected: net.conn === 'open',
    firstMove: srv?.firstMove ? { mine: srv.firstMove.side === you, ms: countdown(srv.firstMove.ms) } : null,
    opponentAway: countdown(srv?.opponentAway),
    opponentOnline: srv ? srv.players[-you].online : true,
    drawState: !srv?.drawOffer ? null : srv.drawOffer === you ? 'sent' : 'received',
    offerDraw: () => id && net.draw(id),
    declineDraw: () => id && net.drawDecline(id),
    rematchState: srv?.opponentLeft ? 'left' : !srv?.rematch ? null : srv.rematch === you ? 'sent' : 'received',
    rematch: () => id && net.rematch(id),
    declineRematch: () => id && net.rematchDecline(id),
  };
}
