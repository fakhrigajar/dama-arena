import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui.jsx';
import { Coin, formatTokens, signed } from './Coin.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { STORE } from '../config.js';

const pad = (n) => String(n).padStart(2, '0');
function when(t) {
  const d = new Date(t);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.toDateString() === new Date().toDateString() ? time : `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${time}`;
}

export const initial = (name) => (name ? name[0].toLocaleUpperCase('az') : '?');

// Başlıqda: girişdən əvvəl «Daxil ol», sonra jeton balansı və hesab menyusu
export default function AccountMenu() {
  const { user, ready, openAuth, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Saxlanmış sessiya hələ yoxlanılır — «Daxil ol» düyməsi bir anlıq görünməsin
  if (!ready) return <span className="h-10 w-10 shrink-0" aria-hidden="true" />;
  if (!user) {
    return (
      <button
        type="button"
        onClick={() => openAuth('login')}
        className="inline-flex h-10 min-w-[40px] shrink-0 items-center justify-center gap-2 rounded-xl bg-nar px-2.5 text-[14px] font-extrabold text-white transition hover:bg-nar-light sm:px-4"
      >
        <Icon name="user" className="h-5 w-5 sm:hidden" />
        <span className="sr-only sm:not-sr-only">Daxil ol</span>
      </button>
    );
  }

  const ledger = user.ledger || [];

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-10 items-center gap-2 rounded-xl border pl-2.5 pr-2.5 transition sm:pr-1.5 ${
          open ? 'border-white/25 bg-white/[0.08]' : 'border-white/10 bg-white/[0.04] hover:border-white/25'
        }`}
      >
        <Coin className="h-5 w-5" />
        <span className="font-display text-[15px] font-medium tabular-nums">{formatTokens(user.balance)}</span>
        <span className="sr-only">jeton · {user.username} hesabı</span>
        <span className="hidden h-7 w-7 place-items-center rounded-lg bg-nar/20 text-[13px] font-extrabold text-nar-light sm:grid" aria-hidden="true">
          {initial(user.username)}
        </span>
      </button>

      {open && (
        <div className="card absolute right-0 top-12 z-50 w-[300px] max-w-[calc(100vw-24px)] animate-rise border-white/10 bg-wine-deep p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-nar/20 text-[18px] font-extrabold text-nar-light">
              {initial(user.username)}
            </span>
            <div className="min-w-0">
              <div className="truncate text-[16px] font-extrabold">{user.username}</div>
              <div className="text-[13px] text-maple/55">
                Onlayn: {user.stats?.online?.w ?? 0} qələbə · {user.stats?.online?.l ?? 0} məğlubiyyət
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl bg-black/25 px-3 py-2.5">
            <span className="text-[13px] font-semibold text-maple/65">Balans</span>
            <span className="flex items-center gap-2 font-display text-[22px] font-medium tabular-nums">
              <Coin className="h-6 w-6" /> {formatTokens(user.balance)}
            </span>
          </div>

          {STORE && (
            <a href="#magaza" className="btn-primary mt-3 w-full" onClick={() => setOpen(false)}>
              <Icon name="bag" /> Jeton al
            </a>
          )}

          <h3 className="mt-4 font-sans text-[13px] font-semibold text-maple/60">Son əməliyyatlar</h3>
          {ledger.length === 0 ? (
            <p className="mt-1.5 text-[13px] text-maple/45">Hələ əməliyyat yoxdur.</p>
          ) : (
            <ul className="mt-1.5 max-h-[220px] space-y-0.5 overflow-y-auto">
              {ledger.slice(0, 12).map((e, i) => (
                <li key={i} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] odd:bg-white/[0.03]">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ivory/85">{e.label}</span>
                    <span className="text-[12px] text-maple/45">{when(e.t)}</span>
                  </span>
                  <span className={`shrink-0 font-extrabold tabular-nums ${e.delta > 0 ? 'text-[#ffcf73]' : 'text-maple/60'}`}>
                    {signed(e.delta)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            className="btn-ghost mt-4 w-full"
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <Icon name="logout" /> Çıxış
          </button>
        </div>
      )}
    </div>
  );
}
