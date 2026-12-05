import { useEffect, useState } from 'react';
import { Icon } from './ui.jsx';
import { Coin } from './Coin.jsx';
import { VARIANTS } from '../game/engine.js';
import { CLOCKS } from '../game/game.js';
import { STAKE } from '../lib/economy.js';
import { ACCOUNTS } from '../config.js';

const elapsed = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const inviteLink = (code) => `${window.location.origin}${window.location.pathname}#oyna/${code}`;

function Dots() {
  return (
    <span className="inline-flex gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-nar-light" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

// Dəvət linki: kopyala və ya telefonun paylaşma menyusu ilə göndər
function InviteLink({ code }) {
  const link = inviteLink(code);
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      document.getElementById('invite-link')?.select();
    }
  };

  return (
    <div className="mt-4 text-left">
      <label htmlFor="invite-link" className="label">
        Dəvət linki
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="invite-link"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
          className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-[14px] text-ivory/90 outline-none focus:border-nar/70"
        />
        <button type="button" className="btn-ghost shrink-0 px-3" onClick={copy}>
          <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Kopyalandı' : 'Kopyala'}
        </button>
      </div>
      {canShare && (
        <button
          type="button"
          className="btn-primary mt-2 w-full"
          onClick={() => navigator.share({ title: 'Dama arena', text: 'Gəl, dama oynayaq!', url: link }).catch(() => {})}
        >
          <Icon name="share" /> Linki göndər
        </button>
      )}
      <p className="mt-3 text-center text-[13px] text-maple/60">
        Kod: <b className="font-display tracking-[0.2em] text-ivory">{code}</b> · link 30 dəqiqə keçərlidir
      </p>
    </div>
  );
}

/**
 * Onlayn oyunun gözləmə kartı: rəqib axtarılır, dost dəvət olunub və ya dəvətlə oyuna qoşulur.
 * lobby: { status: 'seeking' | 'inviting' | 'joining', variant, clock, code, since }
 */
export default function LobbyCard({ lobby, connected, onCancel }) {
  // Vaxt brauzerin öz saatı ilə sayılır (serverin saatı fərqli ola bilər); kart axtarış başlayanda açılır
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  const params =
    lobby.variant && CLOCKS[lobby.clock] ? `${VARIANTS[lobby.variant].name} · ${CLOCKS[lobby.clock].label}` : null;

  return (
    <div className="card w-full max-w-[420px] border-white/10 bg-wine-deep/95 p-5 text-center sm:p-6" aria-live="polite">
      {lobby.status === 'seeking' && (
        <>
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-nar/15 text-nar-light">
            <Icon name="globe" className="h-8 w-8" />
          </span>
          <h2 className="mt-3 flex items-center justify-center gap-2.5 text-[22px] font-medium">
            Rəqib axtarılır <Dots />
          </h2>
          <p className="mt-1.5 text-[15px] text-maple/75">{params}</p>
          <p className="mt-1 font-display text-[26px] font-medium tabular-nums text-ivory/90">{elapsed(now - start)}</p>
          {ACCOUNTS && (
            <p className="mt-2 flex items-center justify-center gap-1.5 text-[13px] text-maple/60">
              <Coin className="h-4 w-4" /> Oyun başlayanda ortaya {STAKE} jeton qoyulur
            </p>
          )}
        </>
      )}
      {lobby.status === 'inviting' && (
        <>
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-ivory/10 text-ivory">
            <Icon name="users" className="h-8 w-8" />
          </span>
          <h2 className="mt-3 text-[22px] font-medium">Dostunu dəvət et</h2>
          <p className="mt-1.5 text-[15px] text-maple/75">
            {ACCOUNTS
              ? 'Linki dostuna göndər: o, linki açıb hesabına daxil olan kimi oyun başlayacaq.'
              : 'Linki dostuna göndər: o, linki açan kimi oyun başlayacaq.'}
          </p>
          {params && (
            <p className="mt-1 text-[13px] text-maple/60">
              {params}
              {ACCOUNTS && ` · hər oyunçu ${STAKE} jeton qoyur`}
            </p>
          )}
          <InviteLink code={lobby.code} />
        </>
      )}
      {lobby.status === 'joining' && (
        <>
          <h2 className="flex items-center justify-center gap-2.5 text-[22px] font-medium">
            Oyuna qoşulursan <Dots />
          </h2>
          <p className="mt-1.5 text-[15px] text-maple/75">Dəvət kodu: {lobby.code}</p>
        </>
      )}

      {!connected && <p className="mt-3 text-[13px] font-semibold text-nar-light">Serverlə bağlantı bərpa olunur…</p>}

      {lobby.status !== 'joining' && (
        <button type="button" className="btn-ghost mt-4 w-full" onClick={onCancel}>
          Ləğv et
        </button>
      )}
    </div>
  );
}
