import { useEffect, useMemo, useState } from "react";
import Board from "../components/Board.jsx";
import PlayerBar from "../components/PlayerBar.jsx";
import ClockColumn from "../components/ClockColumn.jsx";
import MoveList from "../components/MoveList.jsx";
import ResultModal from "../components/ResultModal.jsx";
import { Icon } from "../components/ui.jsx";
import { Coin } from "../components/Coin.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { GIFT, HOUSE } from "../lib/accounts.js";
import { VARIANTS, countPieces } from "../game/engine.js";
import { CLOCKS, remainingTime } from "../game/game.js";
import { LEVELS } from "../game/ai.js";

const NONE = new Set();

// Daxil olmayan istifadəçi üçün: oynamaq jeton tələb edir, ona görə hesab lazımdır
function LoginGate() {
  const { openAuth } = useAuth();
  return (
    <main className="mx-auto flex w-full max-w-[1240px] flex-1 items-center justify-center px-4 py-16">
      <div className="card w-full max-w-[480px] p-6 text-center sm:p-8">
        <Coin className="mx-auto h-14 w-14" />
        <h1 className="mt-4 text-[28px] font-medium sm:text-[34px]">Oynamaq üçün daxil ol</h1>
        <p className="mt-2 text-[16px] text-maple/75">
          Hər oyunda iki oyunçu ortaya 10 jeton qoyur, qalib hamısını alır. Yeni hesaba ilk girişdə{" "}
          <b className="text-[#ffcf73]">{GIFT} jeton</b> hədiyyə.
        </p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button className="btn-primary" onClick={() => openAuth("register")}>
            Hesab yarat
          </button>
          <button className="btn-ghost" onClick={() => openAuth("login")}>
            Daxil ol
          </button>
        </div>
      </div>
    </main>
  );
}

export default function Play({ g, user, ...rest }) {
  if (!user) return <LoginGate />;
  return <Game g={g} user={user} {...rest} />;
}

function Game({ g, prefs, user, accounts, onNewGame, onRematch }) {
  const { game, anim, thinking, humanTurn, view, hint, now } = g;
  const [manualFlip, setManualFlip] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);

  useEffect(() => {
    if (!confirmResign) return undefined;
    const t = setTimeout(() => setConfirmResign(false), 3500);
    return () => clearTimeout(t);
  }, [confirmResign]);

  const ai = game.setup.mode === "ai";
  const variant = VARIANTS[game.setup.variant];
  const flipped = (ai && game.humanSide === -1) !== manualFlip;
  const bottomSide = flipped ? -1 : 1;
  const forced = humanTurn && game.legal[0]?.captures.length > 0;
  const midCapture = view.prefix && view.prefix.length > 1;

  const marks = useMemo(() => {
    const lastMove = game.moves[game.moves.length - 1];
    return {
      last:
        lastMove && !anim
          ? new Set([lastMove.path[0], lastMove.path[lastMove.path.length - 1]])
          : NONE,
      selected: view.prefix ? view.prefix[0] : null,
      path: view.prefix ? new Set(view.prefix.slice(1)) : NONE,
      hops: prefs.showMoves ? view.hops : NONE,
      finals: prefs.showMoves ? view.finals : NONE,
      movable: view.movable,
      forced,
      hint: hint ? new Set([hint[0], hint[hint.length - 1]]) : NONE,
    };
  }, [game.moves, anim, view, prefs.showMoves, forced, hint]);

  // Oyunçuların hesab adları (jetonlu oyunda tərəflər hesablara bağlıdır)
  const accountName = (side) => {
    const id = game.stake?.players[side];
    return id && id !== HOUSE ? accounts[id]?.username : null;
  };
  const names = { 1: accountName(1), [-1]: accountName(-1) };

  const playerInfo = (side) => {
    const pieces = countPieces(game.board, side);
    const colour = side === 1 ? "Ağ" : "Qara";
    let name;
    if (ai)
      name =
        side === game.humanSide
          ? names[side] || user.username
          : `Kompüter · ${LEVELS[game.setup.level].label}`;
    else name = names[side] || (side === 1 ? "Ağlar" : "Qaralar");
    return {
      side,
      name,
      ai: ai && side !== game.humanSide,
      pieces,
      sub: `${colour} daşlar · lövhədə ${pieces}`,
      active: !game.result && game.turn === side,
      thinking: thinking && game.turn === side,
      captured: game.captured[side === 1 ? 0 : 1],
      time: remainingTime(game, side, now),
      winner: game.result?.winner === side,
    };
  };

  let status;
  let statusSub = null;
  if (game.result) {
    const w = game.result.winner;
    status =
      w === 0
        ? "Heç-heçə"
        : ai
          ? w === game.humanSide
            ? "Qələbə!"
            : "Məğlubiyyət"
          : `${w === 1 ? "Ağlar" : "Qaralar"} qalib gəldi`;
    statusSub = "Oyun bitdi.";
  } else if (thinking) {
    status = "Kompüter düşünür…";
  } else {
    status = ai
      ? game.turn === game.humanSide
        ? "Sənin növbən"
        : "Kompüterin növbəsi"
      : `${game.turn === 1 ? "Ağların" : "Qaraların"} növbəsi`;
    if (midCapture) statusSub = "Vurmağa davam et — növbəti xananı seç.";
    else if (forced) statusSub = "Vurmaq məcburidir: işarələnmiş daşla vur.";
    else if (humanTurn && !view.prefix)
      statusSub = "Daşı seç, sonra gedəcəyi xananı.";
  }

  const clock = CLOCKS[game.setup.clock];

  return (
    <main className="play-shell mx-auto w-full max-w-[1240px] px-3 py-4 sm:px-6 sm:py-6 lg:py-5">
      <h1 className="sr-only">Oyna</h1>
      <div className="play-grid grid gap-5">
        {/* Geniş ekranda lövhənin solunda, ortada: rəqib, iki saat, sən */}
        <ClockColumn
          top={playerInfo(-bottomSide)}
          bottom={playerInfo(bottomSide)}
          base={clock?.base}
          pot={game.stake?.pot}
          settled={!!game.result}
          className="hidden self-center lg:flex"
        />

        <section
          aria-label="Oyun lövhəsi"
          className="play-stage mx-auto w-full space-y-2.5 lg:space-y-0"
        >
          <PlayerBar {...playerInfo(-bottomSide)} className="lg:hidden" />
          <div className="relative">
          <Board
            board={game.board}
            ids={game.ids}
            flipped={flipped}
            theme={prefs.theme}
            coords={prefs.coords}
            interactive={humanTurn}
            onSquare={g.clickSquare}
            marks={marks}
            anim={anim}
            arrows={hint ? [{ path: hint, tone: "hint" }] : []}
          />
          {/* Stavka qoyulana qədər oyun başlamır */}
          {!g.live && (
            <div className="absolute inset-0 z-20 grid place-items-center rounded-[18px] bg-night/55 p-4 backdrop-blur-[2px]">
              <div className="card max-w-[360px] p-5 text-center sm:p-6">
                <Coin className="mx-auto h-12 w-12" />
                <h2 className="mt-3 text-[22px] font-medium">Oyuna hazırsan?</h2>
                <p className="mt-1.5 text-[15px] text-maple/75">
                  Hər oyunçu ortaya 10 jeton qoyur, qalib 20 jetonu alır. Balansın:{" "}
                  <b className="text-[#ffcf73]">{user.balance}</b>
                </p>
                {user.balance < 10 ? (
                  <a href="#magaza" className="btn-primary mt-4 w-full">
                    <Icon name="bag" /> Mağazadan jeton al
                  </a>
                ) : (
                  <button className="btn-primary mt-4 w-full" onClick={onNewGame}>
                    <Icon name="plus" /> Yeni oyun · 10 jeton
                  </button>
                )}
              </div>
            </div>
          )}
          </div>
          <PlayerBar {...playerInfo(bottomSide)} className="lg:hidden" />
          {game.stake && (
            <p className="flex items-center justify-center gap-2 text-[14px] font-semibold text-maple/70 lg:hidden">
              <Coin className="h-4 w-4" /> Ortada {game.stake.pot} jeton
              {game.result ? " · ödənildi" : " · qalib hamısını alır"}
            </p>
          )}
        </section>

        {/* Geniş ekranda panel lövhənin hündürlüyünə bərabərdir */}
        <div className="relative">
          <aside
            className="flex flex-col gap-4 lg:absolute lg:inset-0 lg:gap-3 lg:overflow-y-auto"
            aria-label="Oyun paneli"
          >
            <MoveList
              moves={game.moves}
              firstSide={variant.firstPlayer}
              className="lg:min-h-[96px] lg:flex-1"
            />
            <div className="card grid grid-cols-2 gap-2 p-3">
              <button
                className="btn-ghost px-3"
                onClick={g.undo}
                disabled={!g.canUndo}
                title={clock ? "Saatlı oyunda geri almaq olmur" : ""}
              >
                <Icon name="undo" /> Geri al
              </button>
              <button
                className="btn-ghost px-3"
                onClick={g.askHint}
                disabled={!humanTurn || g.hintLoading}
              >
                <Icon name="bulb" /> {g.hintLoading ? "Baxıram…" : "İpucu"}
              </button>
              <button
                className="btn-ghost px-3"
                onClick={() => setManualFlip((f) => !f)}
              >
                <Icon name="flip" /> Çevir
              </button>
              <button
                className={`btn-ghost px-3 ${confirmResign ? "!border-nar !bg-nar/20 text-ivory" : ""}`}
                disabled={!!game.result || !g.live}
                onClick={() => {
                  if (confirmResign) {
                    setConfirmResign(false);
                    g.resign();
                  } else setConfirmResign(true);
                }}
              >
                <Icon name="flag" /> {confirmResign ? "Əminsən?" : "Təslim ol"}
              </button>
              <button
                className="btn-primary col-span-2"
                onClick={() => {
                  setManualFlip(false);
                  onNewGame();
                }}
              >
                <Icon name="plus" /> Yeni oyun
              </button>
            </div>
          </aside>
        </div>
      </div>

      <ResultModal
        open={g.showResult}
        game={game}
        stats={g.stats}
        names={names}
        onClose={() => g.setShowResult(false)}
        onRematch={() => {
          g.setShowResult(false);
          setManualFlip(false);
          onRematch();
        }}
        onSetup={() => {
          g.setShowResult(false);
          onNewGame();
        }}
      />
    </main>
  );
}
