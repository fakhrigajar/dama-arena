import { useEffect, useRef, useState } from "react";
import Board from "./Board.jsx";
import { useAnimator } from "../hooks/useAnimator.js";
import { createGame, playMove } from "../game/game.js";
import { findBestMove } from "../game/ai.js";
import { countPieces, samePath } from "../game/engine.js";

const NONE = new Set();

// Ana səhifənin səhnəsi: arxa qatda kompüter özü ilə oynayır, üst qatda başlıq və düymələr (children).
// İstifadəçinin ayarlarından asılı deyil — həmişə layihənin standart lövhəsi (Qoz) və daşları (Klassik).
const HERO_THEME = "qoz";
const HERO_PIECES = "klassik";

export default function DemoStage({ children }) {
  const [game, setGame] = useState(() =>
    createGame({ mode: "local", variant: "russian" }),
  );
  const [tick, setTick] = useState(0);
  const { anim, animate } = useAnimator();
  const gameRef = useRef(game);
  gameRef.current = game;

  useEffect(() => {
    if (anim) return undefined;
    const delay = game.result || game.moves.length >= 140 ? 3000 : 1000;
    const t = setTimeout(() => {
      if (document.hidden) {
        setTick((x) => x + 1);
        return;
      }
      const g = gameRef.current;
      if (g.result || g.moves.length >= 140) {
        setGame(createGame({ mode: "local", variant: "russian" }));
        return;
      }
      const best = findBestMove(g.board, g.turn, "russian", "demo");
      const move = g.legal.find((m) => samePath(m.path, best.path));
      animate(g, move, { onDone: () => setGame(playMove(g, move)) });
    }, delay);
    return () => clearTimeout(t);
  }, [game, anim, tick, animate]);

  const lastMove = game.moves[game.moves.length - 1];
  const marks = {
    last:
      lastMove && !anim
        ? new Set([lastMove.path[0], lastMove.path[lastMove.path.length - 1]])
        : NONE,
  };

  return (
    <section className="hero relative isolate overflow-hidden">
      {/* Arxa qat: perspektivdə uzanan lövhə */}
      <div className="hero-backdrop" aria-hidden="true" data-pieces={HERO_PIECES}>
        <div className="hero-board">
          <Board
            board={game.board}
            ids={game.ids}
            theme={HERO_THEME}
            coords={false}
            marks={marks}
            anim={anim}
          />
        </div>
      </div>
      <div className="hero-scrim" aria-hidden="true" />

      {/* Üst qat: yazılar */}
      <div className="relative z-10 mx-auto flex min-h-[inherit] max-w-[1240px] flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        {children}
      </div>
    </section>
  );
}
