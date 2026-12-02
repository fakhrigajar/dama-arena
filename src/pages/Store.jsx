import { useState } from 'react';
import { Icon, Modal } from '../components/ui.jsx';
import { Coin, formatTokens as fmt, signed } from '../components/Coin.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { STAKE } from '../lib/accounts.js';
import { BEST_VALUE, DEMO_PAYMENTS, PACKS, bonusPercent, formatUsd, purchasePack } from '../lib/store.js';

// Paket böyüdükcə sikkə yığını da böyüyür
const STACKS = [
  [[50, 52, 56]],
  [[38, 56, 48], [62, 46, 52]],
  [[30, 60, 44], [70, 60, 44], [50, 40, 52]],
  [[26, 64, 40], [74, 64, 40], [40, 40, 46], [62, 36, 48]],
  [[22, 66, 38], [78, 66, 38], [50, 66, 42], [36, 40, 44], [64, 38, 46]],
  [[20, 68, 36], [80, 68, 36], [50, 70, 40], [34, 44, 42], [66, 42, 44], [50, 22, 48]],
];
function CoinStack({ level }) {
  return (
    <div className="relative h-24 w-32" aria-hidden="true">
      {STACKS[level].map(([x, y, size], i) => (
        <span
          key={i}
          className="absolute"
          style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, transform: 'translate(-50%, -50%)' }}
        >
          <Coin className="h-full w-full" />
        </span>
      ))}
    </div>
  );
}

function Checkout({ pack, user, onClose, onPaid }) {
  const [state, setState] = useState('confirm'); // confirm | processing | done
  const busy = state === 'processing';

  const pay = async () => {
    setState('processing');
    const r = await purchasePack(pack);
    if (r.ok) {
      onPaid(pack, r.orderId);
      setState('done');
    } else setState('confirm');
  };

  return (
    <Modal open onClose={busy ? undefined : onClose} labelledBy="checkout-title">
      {state === 'done' ? (
        <div className="text-center">
          <div className="mx-auto flex justify-center">
            <CoinStack level={Math.min(5, PACKS.indexOf(pack))} />
          </div>
          <h2 id="checkout-title" className="mt-4 text-[28px] font-medium">
            Alış tamamlandı
          </h2>
          <p className="mt-2 font-display text-[40px] font-bold leading-none text-[#ffcf73]">+{fmt(pack.tokens)}</p>
          <p className="mt-2 text-[15px] text-maple/70">
            Yeni balans: <b className="text-ivory">{fmt(user.balance)} jeton</b>
          </p>
          <div className="mt-6 grid gap-2 min-[420px]:grid-cols-2">
            <a href="#oyna" className="btn-primary" onClick={onClose}>
              Oynamağa başla
            </a>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Mağazaya qayıt
            </button>
          </div>
        </div>
      ) : (
        <div>
          <h2 id="checkout-title" className="text-[26px] font-medium">
            Alışı təsdiqlə
          </h2>
          <div className="mt-5 flex items-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-4">
            <Coin className="h-12 w-12" />
            <div className="min-w-0 flex-1">
              <div className="font-display text-[24px] font-bold tabular-nums">{fmt(pack.tokens)} jeton</div>
              <div className="text-[14px] text-maple/60">≈ {fmt(Math.floor(pack.tokens / STAKE))} oyun</div>
            </div>
            <div className="font-display text-[22px] font-medium tabular-nums">{formatUsd(pack.price)}</div>
          </div>

          <dl className="mt-4 space-y-1.5 text-[15px]">
            <div className="flex justify-between gap-3">
              <dt className="text-maple/65">Hesab</dt>
              <dd className="font-semibold">{user.username}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-maple/65">İndiki balans</dt>
              <dd className="tabular-nums">{fmt(user.balance)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-maple/65">Alışdan sonra</dt>
              <dd className="font-extrabold tabular-nums text-[#ffcf73]">{fmt(user.balance + pack.tokens)}</dd>
            </div>
          </dl>

          {DEMO_PAYMENTS && (
            <p className="mt-4 rounded-xl border border-[#ffcf73]/30 bg-[#ffcf73]/[0.07] p-3 text-[13px] text-maple/80">
              <b className="text-[#ffcf73]">Demo ödəniş.</b> Real ödəniş sistemi qoşulmayıb: pul çıxılmır, kart məlumatı soruşulmur —
              jetonlar test üçün dərhal hesabına yazılır.
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
              Ləğv et
            </button>
            <button type="button" className="btn-primary sm:min-w-[200px]" onClick={pay} disabled={busy}>
              {busy ? 'Ödəniş emal olunur…' : `${formatUsd(pack.price)} ödə`}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Store() {
  const { user, openAuth, creditPurchase } = useAuth();
  const [checkout, setCheckout] = useState(null);
  const purchases = (user?.ledger || []).filter((e) => e.type === 'purchase').slice(0, 5);

  const buy = (pack) => {
    if (!user) {
      openAuth('login');
      return;
    }
    setCheckout(pack);
  };

  return (
    <main className="px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <div className="mx-auto max-w-[1240px]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-[36px] font-medium sm:text-[52px]">Mağaza</h1>
            <p className="mt-3 max-w-[620px] text-[17px] text-maple/80">
              Jeton al və oyuna qoşul. Hər oyunda iki oyunçu ortaya {STAKE} jeton qoyur — qalib ortadakı {STAKE * 2} jetonu alır.
            </p>
          </div>

          {user ? (
            <div className="card flex items-center gap-4 px-5 py-4 lg:min-w-[300px]">
              <Coin className="h-11 w-11" />
              <div>
                <div className="text-[13px] font-semibold text-maple/60">{user.username} · balans</div>
                <div className="font-display text-[30px] font-medium leading-tight tabular-nums">{fmt(user.balance)}</div>
                <div className="text-[13px] text-maple/50">≈ {fmt(Math.floor(user.balance / STAKE))} oyun</div>
              </div>
            </div>
          ) : (
            <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center lg:max-w-[440px]">
              <p className="flex-1 text-[14px] text-maple/75">Jeton almaq üçün hesabına daxil ol. Yeni hesaba 100 jeton hədiyyə.</p>
              <button type="button" className="btn-primary shrink-0" onClick={() => openAuth('login')}>
                Daxil ol
              </button>
            </div>
          )}
        </div>

        {DEMO_PAYMENTS && (
          <p className="mt-6 flex items-start gap-2.5 rounded-xl border border-[#ffcf73]/25 bg-[#ffcf73]/[0.06] px-4 py-3 text-[14px] text-maple/80">
            <Icon name="bulb" className="mt-0.5 h-5 w-5 shrink-0 text-[#ffcf73]" />
            <span>
              <b className="text-ivory">Demo rejim.</b> Real ödəniş sistemi hələ qoşulmayıb — alış simulyasiya olunur, pul çıxılmır,
              kart məlumatı soruşulmur.
            </span>
          </p>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PACKS.map((p, i) => {
            const best = p.id === BEST_VALUE;
            const bonus = bonusPercent(p);
            return (
              <article
                key={p.id}
                className={`card relative flex flex-col items-center p-5 text-center transition hover:-translate-y-0.5 sm:p-6 ${
                  best ? 'border-[#ffcf73]/50 shadow-[0_0_0_1px_rgba(255,207,115,.25),0_20px_40px_-20px_rgba(255,207,115,.35)]' : 'hover:border-white/15'
                }`}
              >
                {best && (
                  <span className="absolute -top-3 rounded-full bg-[#ffcf73] px-3 py-1 text-[12px] font-extrabold text-ebony">Ən sərfəli</span>
                )}
                <CoinStack level={i} />
                <h2 className="mt-3 font-display text-[36px] font-bold leading-none tabular-nums">{fmt(p.tokens)}</h2>
                <p className="mt-1 text-[14px] text-maple/60">jeton · ≈ {fmt(Math.floor(p.tokens / STAKE))} oyun</p>
                <p className={`mt-3 h-6 text-[13px] font-extrabold ${bonus > 0 ? 'text-[#ffcf73]' : 'text-transparent'}`}>
                  {bonus > 0 ? `+${bonus}% daha çox jeton` : '—'}
                </p>
                <button type="button" className={`${best ? 'btn-primary' : 'btn-ghost'} mt-4 w-full text-[16px]`} onClick={() => buy(p)}>
                  {formatUsd(p.price)}
                </button>
              </article>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] text-maple/45">
          «Daha çox jeton» — ən kiçik paketlə müqayisədə 1 dollara düşən jeton. Jetonlar yalnız bu brauzerdəki hesabda saxlanılır.
        </p>

        {purchases.length > 0 && (
          <section className="card mt-8 p-5 sm:p-6" aria-labelledby="purchases-title">
            <h2 id="purchases-title" className="text-[20px] font-medium">
              Son alışların
            </h2>
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {purchases.map((e, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
                  <span className="flex items-center gap-2.5">
                    <Coin className="h-5 w-5" /> {e.label}
                  </span>
                  <span className="text-right">
                    <span className="block font-extrabold tabular-nums text-[#ffcf73]">{signed(e.delta)}</span>
                    <span className="text-[12px] text-maple/45">{new Date(e.t).toLocaleDateString('az-AZ')}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {checkout && user && (
        <Checkout
          pack={checkout}
          user={user}
          onClose={() => setCheckout(null)}
          onPaid={(pack, orderId) => creditPurchase(user.id, pack, orderId)}
        />
      )}
    </main>
  );
}
