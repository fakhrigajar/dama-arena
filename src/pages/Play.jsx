import { useMemo, useState } from 'react';
import Board, { Disc } from '../components/Board.jsx';
import ClockColumn from '../components/ClockColumn.jsx';
import { MobileClock } from '../components/Clock.jsx';
import MoveList from '../components/MoveList.jsx';
import ResultModal from '../components/ResultModal.jsx';
import LobbyCard from '../components/LobbyCard.jsx';
import { Controls, Notices } from '../components/GameControls.jsx';
import { Icon, Modal } from '../components/ui.jsx';
import { Coin } from '../components/Coin.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { VARIANTS, countPieces } from '../game/engine.js';
import { CLOCKS } from '../game/game.js';
import { botName } from '../game/levels.js';
import { GIFT, STAKE } from '../lib/economy.js';

const NONE = new Set();

// Dəvət linki ilə gələn, amma hələ hesaba daxil olmayan oyunçu
function InviteGate({ onDecline }) {
  const { openAuth } = useAuth();
  return (
    <main className="mx-auto flex w-full max-w-[1240px] flex-1 items-center justify-center px-4 py-16">
      <div className="card w-full max-w-[480px] p-6 text-center sm:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-nar/15 text-nar-light">
          <Icon name="users" className="h-8 w-8" />
        </span>
        <h1 className="mt-4 text-[28px] font-medium sm:text-[34px]">Səni oyuna dəvət ediblər</h1>
        <p className="mt-2 text-[16px] text-maple/75">
          Qoşulmaq üçün hesabına daxil ol. Hər oyunçu ortaya {STAKE} jeton qoyur, qalib hamısını alır. Yeni hesaba{' '}
          <b className="text-[#ffcf73]">{GIFT} jeton</b> hədiyyə.
        </p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button className="btn-primary" onClick={() => openAuth('register')}>
            Hesab yarat
          </button>
          <button className="btn-ghost" onClick={() => openAuth('login')}>
            Daxil ol
          </button>
        </div>
        <button className="mt-5 text-[14px] font-bold text-maple/60 hover:text-ivory" onClick={onDecline}>
          Dəvətsiz davam et — botla oyna
        </button>
      </div>
    </main>
  );
}

// Onlayn oyun başlayana qədər: rəqib axtarışı, dəvət linki, qoşulma
function LobbyStage({ lobby, connected, error, onClearError, onCancel }) {
  return (
    <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col items-center justify-center gap-3 px-4 py-10 sm:py-16">
      <h1 className="sr-only">Onlayn oyun</h1>
      <Notices error={error} onClearError={onClearError} className="w-full max-w-[420px]" />
      <LobbyCard key={lobby.status} lobby={lobby} connected={connected} onCancel={onCancel} />
    </main>
  );
}

export default function Play({ stage, g, lobby, connected, error, onClearError, onCancelLobby, onDeclineInvite, ...rest }) {
  if (stage === 'invite') return <InviteGate onDecline={onDeclineInvite} />;
  if (stage === 'lobby') {
    return <LobbyStage lobby={lobby} connected={connected} error={error} onClearError={onClearError} onCancel={onCancelLobby} />;
  }
  // Yeni oyunda lövhənin vəziyyəti (çevrilmə, menyu) sıfırlanır
  const key = g.kind === 'online' ? g.game.id : `local-${g.game.startedAt}`;
  return <Game key={key} g={g} error={error} onClearError={onClearError} {...rest} />;
}

function Game({ g, user, prefs, stats, error, onClearError, onNewGame, onRematch, onSeekAgain }) {
  const { game, anim, thinking, humanTurn, view, hint } = g;
  const online = g.kind === 'online';
  const ai = game.setup.mode === 'ai';
  const [manualFlip, setManualFlip] = useState(false);
  const [menu, setMenu] = useState(false);

  const variant = VARIANTS[game.setup.variant];
  const clock = CLOCKS[game.setup.clock];
  const flipped = ((ai || online) && game.humanSide === -1) !== manualFlip;
  const bottomSide = flipped ? -1 : 1;
  const forced = humanTurn && game.legal[0]?.captures.length > 0;
  const midCapture = view.prefix && view.prefix.length > 1;

  const marks = useMemo(() => {
    const lastMove = game.moves[game.moves.length - 1];
    return {
      last: lastMove && !anim ? new Set([lastMove.path[0], lastMove.path[lastMove.path.length - 1]]) : NONE,
      selected: view.prefix ? view.prefix[0] : null,
      path: view.prefix ? new Set(view.prefix.slice(1)) : NONE,
      hops: prefs.showMoves ? view.hops : NONE,
      finals: prefs.showMoves ? view.finals : NONE,
      movable: view.movable,
      forced,
      hint: hint ? new Set([hint[0], hint[hint.length - 1]]) : NONE,
    };
  }, [game.moves, anim, view, prefs.showMoves, forced, hint]);

  const nameOf = (side) => {
    // Qonaq öz təsadüfi adını tanımır — onun tərəfi «Sən» kimi göstərilir
    if (online) return side === game.humanSide && !user ? 'Sən' : g.players?.[side]?.username || '—';
    if (ai) return side === game.humanSide ? user?.username || 'Sən' : botName(game.setup.level);
    return side === 1 ? 'Ağlar' : 'Qaralar';
  };
  const names = { 1: nameOf(1), [-1]: nameOf(-1) };

  const info = (side) => ({
    side,
    name: names[side],
    ai: ai && side !== game.humanSide,
    pieces: countPieces(game.board, side),
    captured: game.captured[side === 1 ? 0 : 1],
    active: !game.result && game.turn === side,
    thinking: thinking && game.turn === side,
    time: g.timeOf(side),
    winner: game.result?.winner === side,
    offline: online && side !== game.humanSide && !g.opponentOnline,
  });
  const top = info(-bottomSide);
  const bottom = info(bottomSide);

  // Vəziyyət sətri (geniş ekranda paneldə, telefonda menyuda)
  const personal = ai || online;
  let status;
  let statusSub = null;
  if (game.result) {
    const w = game.result.winner;
    if (game.result.reason === 'abort') status = 'Oyun ləğv olundu';
    else if (w === 0) status = 'Heç-heçə';
    else if (personal) status = w === game.humanSide ? 'Qələbə!' : 'Məğlubiyyət';
    else status = `${names[w]} qalib gəldi`;
    statusSub = 'Oyun bitdi.';
  } else {
    if (thinking) status = 'Bot düşünür…';
    else if (personal) status = game.turn === game.humanSide ? 'Sənin növbən' : online ? 'Rəqibin növbəsi' : 'Botun növbəsi';
    else status = `${game.turn === 1 ? 'Ağların' : 'Qaraların'} növbəsi`;
    if (midCapture) statusSub = 'Vurmağa davam et — növbəti xananı seç.';
    else if (forced) statusSub = 'Vurmaq məcburidir: işarələnmiş daşla vur.';
    else if (humanTurn && !view.prefix) statusSub = 'Daşı seç, sonra gedəcəyi xananı.';
  }

  const statusBox = (
    <div aria-live="polite">
      <p className="text-[16px] font-extrabold">{status}</p>
      {statusSub && <p className="mt-0.5 text-[14px] text-maple/70">{statusSub}</p>}
    </div>
  );
  const controls = (
    <Controls
      g={g}
      balance={user?.balance ?? 0}
      onFlip={() => setManualFlip((f) => !f)}
      onNewGame={() => {
        setMenu(false);
        onNewGame();
      }}
      onSeekAgain={() => {
        setMenu(false);
        onSeekAgain();
      }}
    />
  );
  const pot = online ? g.pot : null;

  return (
    <main className="play-shell mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center px-3 py-3 sm:px-6 sm:py-6 lg:block lg:flex-none lg:py-5">
      <h1 className="sr-only">Oyna</h1>
      <div className="play-grid grid gap-5">
        {/* Geniş ekranda lövhənin solunda: rəqib, iki saat, sən */}
        <ClockColumn top={top} bottom={bottom} base={clock?.base} pot={pot} settled={!!game.result} className="hidden self-center lg:flex" />

        {/* Telefonda yalnız saatlar və lövhə; saatsız oyunda — yalnız lövhə */}
        <section aria-label="Oyun lövhəsi" className="play-stage mx-auto w-full">
          {clock && (
            <div className="mb-2 flex justify-end lg:hidden">
              <MobileClock time={top.time} active={top.active} label={`${top.name} — qalan vaxt`} />
            </div>
          )}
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
              arrows={hint ? [{ path: hint, tone: 'hint' }] : []}
            />
            <Notices
              g={g}
              error={error}
              onClearError={onClearError}
              showRematch={!g.showResult}
              compact
              className="pointer-events-none absolute inset-x-2 top-2 z-30 lg:hidden"
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMenu(true)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-ivory/75 transition hover:text-ivory"
              aria-label="Oyun menyusu"
              aria-haspopup="dialog"
            >
              <Icon name="menu" />
            </button>
            {clock && <MobileClock time={bottom.time} active={bottom.active} label={`${bottom.name} — qalan vaxt`} />}
          </div>
        </section>

        {/* Geniş ekranda panel lövhənin hündürlüyünə bərabərdir */}
        <div className="relative hidden lg:block">
          <aside className="absolute inset-0 flex flex-col gap-3 overflow-y-auto" aria-label="Oyun paneli">
            <Notices g={g} error={error} onClearError={onClearError} showRematch={!g.showResult} />
            <MoveList moves={game.moves} firstSide={variant.firstPlayer} className="min-h-[96px] flex-1" />
            <div className="card p-3">
              <div className="px-1 pb-3">{statusBox}</div>
              {controls}
            </div>
          </aside>
        </div>
      </div>

      {/* Telefonda oyunun menyusu: vəziyyət, idarəetmə, gedişlər */}
      <Modal open={menu} onClose={() => setMenu(false)} labelledBy="game-menu-title">
        <h2 id="game-menu-title" className="sr-only">
          Oyun menyusu
        </h2>
        <div className="flex items-start justify-between gap-3">
          {statusBox}
          <button
            type="button"
            onClick={() => setMenu(false)}
            className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-maple/70 hover:bg-white/10 hover:text-ivory"
            aria-label="Bağla"
          >
            <Icon name="close" />
          </button>
        </div>
        <ul className="mt-4 space-y-1.5 text-[15px]">
          {[top, bottom].map((p) => (
            <li key={p.side} className="flex items-center gap-2.5">
              <span className="relative h-5 w-5 shrink-0">
                <Disc p={p.side} className="!inset-0" />
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
              <span className="text-[13px] text-maple/60">
                {p.offline ? 'bağlantı kəsilib' : `${p.pieces} daş`}
              </span>
            </li>
          ))}
        </ul>
        {pot && (
          <p className="mt-3 flex items-center gap-2 text-[14px] font-semibold text-maple/70">
            <Coin className="h-4 w-4" /> Ortada {pot} jeton{game.result ? ' · ödənildi' : ' · qalib hamısını alır'}
          </p>
        )}
        <div className="mt-4">{controls}</div>
        <MoveList moves={game.moves} firstSide={variant.firstPlayer} className="mt-4" />
      </Modal>

      <ResultModal
        open={g.showResult}
        g={g}
        names={names}
        stats={stats}
        balance={user?.balance ?? 0}
        onClose={() => g.setShowResult(false)}
        onRematch={() => {
          g.setShowResult(false);
          onRematch();
        }}
        onSetup={() => {
          g.setShowResult(false);
          onNewGame();
        }}
        onSeekAgain={() => {
          g.setShowResult(false);
          onSeekAgain();
        }}
      />
    </main>
  );
}
