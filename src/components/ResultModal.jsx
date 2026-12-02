import { Modal } from './ui.jsx';
import { Disc } from './Board.jsx';
import { REASONS } from '../game/game.js';
import { LEVELS } from '../game/ai.js';
import { Coin } from './Coin.jsx';

const sideName = (s) => (s === 1 ? 'Ağlar' : 'Qaralar');

export default function ResultModal({ open, game, stats, names = {}, onClose, onRematch, onSetup }) {
  if (!game?.result) return null;
  const { winner, reason } = game.result;
  const ai = game.setup.mode === 'ai';

  let title;
  let tone;
  if (winner === 0) {
    title = 'Heç-heçə';
    tone = 'draw';
  } else if (ai) {
    const won = winner === game.humanSide;
    title = won ? 'Qələbə!' : 'Məğlubiyyət';
    tone = won ? 'win' : 'lose';
  } else {
    title = `${names[winner] || sideName(winner)} qalib gəldi`;
    tone = 'win';
  }

  let reasonText = REASONS[reason] || '';
  if (reason === 'resign') {
    reasonText = ai && winner !== game.humanSide ? 'Sən təslim oldun' : `${names[-winner] || sideName(-winner)} təslim oldu`;
  } else if (reason === 'time') {
    reasonText = `${names[-winner] || sideName(-winner)} vaxtı bitirdi`;
  } else if (ai && winner !== 0 && winner !== game.humanSide) {
    reasonText = reason === 'noPieces' ? 'Bütün daşların vuruldu' : 'Gediş etməyə yerin qalmadı';
  }

  const row = ai ? stats.ai[game.setup.level] : null;

  // Jetonlar: kim nə qədər aldı / itirdi
  const st = game.stake;
  let tokens = null;
  if (st) {
    if (winner === 0)
      tokens = { amount: `+${st.each}`, text: ai ? 'qoyduğun jeton qaytarıldı' : `hər iki oyunçuya ${st.each} jeton qaytarıldı`, gain: true };
    else if (ai && winner === game.humanSide) tokens = { amount: `+${st.pot}`, text: 'ortadakı jetonlar sənindir', gain: true };
    else if (ai) tokens = { amount: `−${st.each}`, text: 'ortadakı jetonlar banka keçdi', gain: false };
    else tokens = { amount: `+${st.pot}`, text: `${names[winner] || sideName(winner)} ortadakı jetonları aldı`, gain: true };
  }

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
        <h2
          id="result-title"
          className={`text-[34px] font-medium sm:text-[42px] ${tone === 'lose' ? 'text-maple' : tone === 'win' ? 'text-ivory' : 'text-maple'}`}
        >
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
        <p className="mt-1 text-[14px] text-maple/55">
          {game.moves.length} gediş · {ai ? `Kompüter: ${LEVELS[game.setup.level].label}` : 'Dostla oyun'}
        </p>

        {row && (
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
      </div>
    </Modal>
  );
}
