import { Modal } from './ui.jsx';
import { Disc } from './Board.jsx';
import { Coin } from './Coin.jsx';
import { REASONS, CLOCKS } from '../game/game.js';
import { botName, tierOf } from '../game/levels.js';
import { STORE } from '../config.js';

/**
 * Oyunun nəticəsi. g — oyun (useDamaGame və ya useOnlineGame), names — tərəflərin adları,
 * stats — oyunçunun statistikası, balance — onlayn revanş üçün jeton yoxlaması.
 */
export default function ResultModal({ open, g, names, stats, balance = 0, onClose, onRematch, onSetup, onSeekAgain }) {
  const { game } = g;
  if (!game?.result) return null;
  const { winner, reason } = game.result;
  const online = g.kind === 'online';
  const ai = game.setup.mode === 'ai';
  const me = game.humanSide;
  const personal = online || ai; // nəticə «sənin» baxımından
  const aborted = reason === 'abort';

  let title;
  let tone = 'draw';
  if (aborted) title = 'Oyun ləğv olundu';
  else if (winner === 0) title = 'Heç-heçə';
  else if (personal) {
    const won = winner === me;
    title = won ? 'Qələbə!' : 'Məğlubiyyət';
    tone = won ? 'win' : 'lose';
  } else {
    title = `${names[winner]} qalib gəldi`;
    tone = 'win';
  }

  const lost = personal && winner !== 0 && winner !== me;
  let reasonText = REASONS[reason] || '';
  if (reason === 'resign') reasonText = lost ? 'Sən təslim oldun' : `${names[-winner]} təslim oldu`;
  else if (reason === 'time') reasonText = lost ? 'Vaxtın bitdi' : `${names[-winner]} vaxtı bitirdi`;
  else if (reason === 'abandon') reasonText = lost ? 'Bağlantın uzun müddət kəsik qaldı' : 'Rəqib oyunu tərk etdi';
  else if (aborted) reasonText = 'Oyun ilk gedişlərdən əvvəl bitdi — nəticə sayılmır.';
  else if (lost) reasonText = reason === 'noPieces' ? 'Bütün daşların vuruldu' : 'Gediş etməyə yerin qalmadı';
  else if (!personal && (reason === 'noPieces' || reason === 'blocked')) {
    reasonText = reason === 'noPieces' ? `${names[-winner]}: bütün daşlar vuruldu` : `${names[-winner]}: gediş etməyə yer qalmadı`;
  }

  // Onlayn oyunda jetonlar (hesablar bağlı olanda oyun jetonsuzdur: stake 0)
  let tokens = null;
  if (online && g.stake > 0) {
    if (winner === 0) tokens = { amount: `+${g.stake}`, text: 'qoyduğun jeton qaytarıldı', gain: true };
    else if (winner === me) tokens = { amount: `+${g.pot}`, text: 'ortadakı jetonlar sənindir', gain: true };
    else tokens = { amount: `−${g.stake}`, text: 'ortadakı jetonlar rəqibə keçdi', gain: false };
  }

  const about = online
    ? `Onlayn · ${CLOCKS[game.setup.clock]?.label || ''}`
    : ai
      ? `${botName(game.setup.level)} · ${tierOf(game.setup.level)}`
      : 'Dostla oyun';
  const row = online ? stats?.online : ai ? stats?.ai[game.setup.level] : null;

  const poor = online && g.stake > 0 && balance < g.stake;
  const r = g.rematchState;

  return (
    <Modal open={open} onClose={onClose} labelledBy="result-title">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center">
          {winner === 0 ? (
            <div className="relative h-20 w-20">
              <div className="absolute left-0 top-2 h-14 w-14">
                <Disc p={1} />
              </div>
              <div className="absolute right-0 top-4 h-14 w-14">
                <Disc p={-1} />
              </div>
            </div>
          ) : (
            <div className="relative h-20 w-20">
              <Disc p={winner * 2} />
            </div>
          )}
        </div>
        <h2 id="result-title" className={`text-[34px] font-medium sm:text-[42px] ${tone === 'win' ? 'text-ivory' : 'text-maple'}`}>
          {title}
        </h2>
        <p className="mt-2 text-[16px] text-maple/80">{reasonText}</p>
        {tokens && (
          <div
            className={`mx-auto mt-4 flex w-fit items-center gap-3 rounded-2xl border px-4 py-2.5 ${
              tokens.gain ? 'border-[#ffcf73]/35 bg-[#ffcf73]/[0.08]' : 'border-white/10 bg-black/20'
            }`}
          >
            <Coin className="h-8 w-8" />
            <span className={`font-display text-[26px] font-bold tabular-nums ${tokens.gain ? 'text-[#ffcf73]' : 'text-maple/70'}`}>
              {tokens.amount}
            </span>
            <span className="text-left text-[14px] text-maple/75">{tokens.text}</span>
          </div>
        )}
        <p className="mt-2 text-[14px] text-maple/55">
          {game.moves.length} gediş · {about}
        </p>

        {row && !aborted && (
          <div className="mx-auto mt-5 grid max-w-[340px] grid-cols-3 gap-2 rounded-xl bg-black/25 p-3">
            {[
              ['Qələbə', row.w],
              ['Heç-heçə', row.d],
              ['Məğlubiyyət', row.l],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="font-display text-[22px] font-medium tabular-nums">{v}</div>
                <div className="text-[13px] text-maple/60">{k}</div>
              </div>
            ))}
          </div>
        )}

        {online ? (
          <>
            {r === 'received' && <p className="mt-5 text-[15px] font-semibold text-[#ffcf73]">Rəqib revanş istəyir.</p>}
            {r === 'left' && <p className="mt-5 text-[14px] text-maple/60">Rəqib başqa oyuna keçdi.</p>}
            {poor && (
              <p className="mt-5 text-[14px] text-maple/70">
                Yeni onlayn oyun üçün {g.stake} jeton lazımdır.{' '}
                {STORE && (
                  <a href="#magaza" onClick={onClose} className="font-extrabold text-[#ffcf73] hover:text-ivory">
                    Jeton al →
                  </a>
                )}
              </p>
            )}
            <div className="mx-auto mt-6 grid max-w-[400px] grid-cols-1 gap-2 min-[420px]:grid-cols-2">
              {r === 'received' ? (
                <>
                  <button className="btn-primary" onClick={g.rematch} disabled={poor || !g.connected}>
                    Qəbul et
                  </button>
                  <button className="btn-ghost" onClick={g.declineRematch}>
                    İmtina
                  </button>
                </>
              ) : (
                <button
                  className="btn-primary min-[420px]:col-span-2"
                  onClick={g.rematch}
                  disabled={poor || !g.connected || r === 'sent' || r === 'left'}
                >
                  {r === 'sent' ? 'Revanş təklif olundu…' : 'Revanş'}
                </button>
              )}
              <button className="btn-ghost" onClick={onSeekAgain} disabled={poor || !g.connected}>
                Yeni rəqib
              </button>
              <button className="btn-ghost" onClick={onClose}>
                Lövhəyə bax
              </button>
            </div>
          </>
        ) : (
          <div className="mx-auto mt-6 grid max-w-[400px] grid-cols-1 gap-2 min-[420px]:grid-cols-2">
            <button className="btn-primary min-[420px]:col-span-2" onClick={onRematch}>
              Yenidən oyna
            </button>
            <button className="btn-ghost" onClick={onSetup}>
              Parametrləri dəyiş
            </button>
            <button className="btn-ghost" onClick={onClose}>
              Lövhəyə bax
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
