import { useEffect, useState } from 'react';
import { Icon } from './ui.jsx';
import { STORE } from '../config.js';

const secs = (ms) => Math.ceil(ms / 1000);

// Oyunun idarəsi. Onlayn oyunda geri alma və ipucu yoxdur, əvəzində heç-heçə və revanş var.
export function Controls({ g, balance, onFlip, onNewGame, onSeekAgain }) {
  const [confirmResign, setConfirmResign] = useState(false);
  useEffect(() => {
    if (!confirmResign) return undefined;
    const t = setTimeout(() => setConfirmResign(false), 3500);
    return () => clearTimeout(t);
  }, [confirmResign]);

  const { game } = g;
  const over = !!game.result;
  const online = g.kind === 'online';
  const early = online && game.moves.length < 2; // ilk iki gedişdən əvvəl oyun ləğv olunur, təslim sayılmır

  const resign = (
    <button
      className={`btn-ghost px-3 ${confirmResign ? '!border-nar !bg-nar/20 text-ivory' : ''}`}
      disabled={over || (online && !g.connected)}
      onClick={() => {
        if (confirmResign) {
          setConfirmResign(false);
          g.resign();
        } else setConfirmResign(true);
      }}
    >
      <Icon name="flag" /> {confirmResign ? 'Əminsən?' : early ? 'Ləğv et' : 'Təslim ol'}
    </button>
  );
  const flip = (
    <button className="btn-ghost px-3" onClick={onFlip}>
      <Icon name="flip" /> Çevir
    </button>
  );

  if (online && !over) {
    return (
      <div className="grid grid-cols-2 gap-2">
        <button
          className="btn-ghost px-3"
          onClick={g.offerDraw}
          disabled={early || g.drawState === 'sent' || !g.connected}
        >
          <Icon name="handshake" />
          {g.drawState === 'received' ? 'Qəbul et' : g.drawState === 'sent' ? 'Təklif olundu' : 'Heç-heçə'}
        </button>
        {resign}
        <div className="col-span-2 grid">{flip}</div>
      </div>
    );
  }

  if (online) {
    const poor = g.stake > 0 && balance < g.stake; // jetonsuz oyunda (hesablar bağlı) yoxlanmır
    const r = g.rematchState;
    return (
      <div className="grid grid-cols-2 gap-2">
        <button
          className="btn-primary col-span-2"
          onClick={g.rematch}
          disabled={!g.connected || r === 'sent' || r === 'left' || poor}
        >
          {r === 'received' ? 'Revanşı qəbul et' : r === 'sent' ? 'Revanş təklif olundu…' : r === 'left' ? 'Rəqib ayrıldı' : 'Revanş'}
        </button>
        <button className="btn-ghost px-3" onClick={onSeekAgain} disabled={!g.connected || poor}>
          <Icon name="globe" /> Yeni rəqib
        </button>
        <button className="btn-ghost px-3" onClick={onNewGame}>
          <Icon name="plus" /> Yeni oyun
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        className="btn-ghost px-3"
        onClick={g.undo}
        disabled={!g.canUndo}
        title={game.setup.clock !== 'none' ? 'Saatlı oyunda geri almaq olmur' : ''}
      >
        <Icon name="undo" /> Geri al
      </button>
      <button className="btn-ghost px-3" onClick={g.askHint} disabled={!g.humanTurn || g.hintLoading}>
        <Icon name="bulb" /> {g.hintLoading ? 'Baxıram…' : 'İpucu'}
      </button>
      {flip}
      {resign}
      <button className="btn-primary col-span-2" onClick={onNewGame}>
        <Icon name="plus" /> Yeni oyun
      </button>
    </div>
  );
}

function Notice({ tone = 'info', children, actions, onClose }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3.5 py-2.5 text-[14px] shadow-[0_14px_30px_-14px_rgba(0,0,0,.9)] backdrop-blur-md ${
        tone === 'error'
          ? 'border-nar/50 bg-[#3a0f19]/95 text-ivory'
          : tone === 'urgent'
            ? 'border-[#ffcf73]/45 bg-[#2a1a10]/95 text-ivory'
            : 'border-white/10 bg-wine-deep/95 text-ivory/90'
      }`}
    >
      <span className="min-w-0 flex-1 font-semibold">{children}</span>
      {actions}
      {onClose && (
        <button type="button" onClick={onClose} className="-mr-1 grid h-8 w-8 place-items-center rounded-lg text-maple/70 hover:bg-white/10 hover:text-ivory" aria-label="Bağla">
          <Icon name="close" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const small = 'inline-flex min-h-[34px] items-center rounded-lg px-3 text-[13px] font-extrabold transition';
const yes = `${small} bg-nar text-white hover:bg-nar-light`;
const no = `${small} border border-ivory/20 text-ivory hover:bg-white/10`;

/**
 * Oyun zamanı qısa bildirişlər: xəta, bağlantı, ilk gediş vaxtı, rəqibin çıxması, təkliflər.
 * showRematch — nəticə pəncərəsi bağlıdırsa, revanş təklifi burada göstərilir;
 * compact — telefonda (lövhənin üstündə) yalnız cavab tələb edən bildirişlər.
 */
export function Notices({ g, error, onClearError, showRematch, compact = false, className = '' }) {
  const items = [];
  if (error) {
    items.push(
      <Notice
        key="error"
        tone="error"
        onClose={onClearError}
        actions={
          STORE && /jeton/.test(error) ? (
            <a href="#magaza" className={yes}>
              Jeton al
            </a>
          ) : null
        }
      >
        {error}
      </Notice>,
    );
  }

  if (g?.kind === 'online') {
    const over = !!g.game.result;
    const early = g.game.moves.length < 2;
    if (!g.connected) items.push(<Notice key="conn">Bağlantı kəsildi — yenidən qoşulur…</Notice>);
    if (!over && g.firstMove && g.firstMove.mine) {
      items.push(
        <Notice key="first" tone="urgent">
          İlk gedişini et: {secs(g.firstMove.ms)} san. — yoxsa oyun ləğv olunacaq.
        </Notice>,
      );
    }
    if (!over && g.opponentAway != null) {
      items.push(
        <Notice key="away" tone="urgent">
          Rəqibin bağlantısı kəsildi. {secs(g.opponentAway)} san. ərzində qayıtmasa,{' '}
          {early ? 'oyun ləğv olunacaq.' : 'qalib sən olacaqsan.'}
        </Notice>,
      );
    }
    if (!over && g.drawState === 'received') {
      items.push(
        <Notice
          key="draw"
          tone="urgent"
          actions={
            <span className="flex gap-2">
              <button type="button" className={yes} onClick={g.offerDraw}>
                Qəbul et
              </button>
              <button type="button" className={no} onClick={g.declineDraw}>
                İmtina
              </button>
            </span>
          }
        >
          Rəqib heç-heçə təklif edir.
        </Notice>,
      );
    }
    if (!over && !compact && g.drawState === 'sent') items.push(<Notice key="drawSent">Heç-heçə təklif etdin — rəqibin cavabı gözlənilir.</Notice>);
    if (over && showRematch && g.rematchState === 'received') {
      items.push(
        <Notice
          key="rematch"
          tone="urgent"
          actions={
            <span className="flex gap-2">
              <button type="button" className={yes} onClick={g.rematch}>
                Qəbul et
              </button>
              <button type="button" className={no} onClick={g.declineRematch}>
                İmtina
              </button>
            </span>
          }
        >
          Rəqib revanş istəyir.
        </Notice>,
      );
    }
  }

  if (!items.length) return null;
  return <div className={`flex flex-col gap-2 ${className}`}>{items}</div>;
}
