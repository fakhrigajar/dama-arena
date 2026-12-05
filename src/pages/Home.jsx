import DemoStage from '../components/DemoStage.jsx';
import { Icon } from '../components/ui.jsx';
import { BOT_LEVELS, botName, tierOf } from '../game/levels.js';
import { POT, STAKE } from '../lib/economy.js';
import { ACCOUNTS } from '../config.js';

const FEATURES = [
  {
    icon: 'rules',
    title: 'İki qayda dəsti',
    text: 'Rus daması — uçan dama və geriyə vurma ilə. Klassik ingilis daması — sakit, mövqe oyunu.',
  },
  {
    icon: 'clock',
    title: 'Turnir saatı',
    text: '3+2, 5+3 və 10+5 vaxt nəzarəti. Hər gedişdən sonra saata əlavə saniyələr gəlir.',
  },
  {
    icon: 'history',
    title: 'Tarixçə və geri alma',
    text: 'Bütün gedişlər notasiya ilə yazılır. Botla saatsız oyunda səhv gedişi geri ala bilərsən.',
  },
  {
    icon: 'bulb',
    title: 'İpucu',
    text: 'Botla oyunda çətin mövqedə ən yaxşı gedişi soruş — lövhədə ox ilə göstəriləcək.',
  },
];

const total = (r) => r.w + r.d + r.l;

export default function Home({ stats, signedIn, onSetup, onStartBot }) {
  const botRows = Object.entries(stats.ai)
    .map(([level, r]) => [Number(level), r])
    .filter(([, r]) => total(r) > 0)
    .sort((a, b) => a[0] - b[0]);
  const rows = [
    ...(signedIn || total(stats.online) > 0 ? [['Onlayn', stats.online, 'online']] : []),
    ...botRows.map(([level, r]) => [`${botName(level)} · ${tierOf(level)}`, r, level]),
  ];
  const localGames = stats.local.white + stats.local.black + stats.local.draw;
  const played = rows.some(([, r]) => total(r) > 0) || localGames > 0;

  return (
    <main>
      <DemoStage>
        <h1 className="hero-text font-display text-[44px] font-bold leading-[1.02] tracking-tight sm:text-[64px] lg:text-[84px]">
          Dama <span className="text-nar">arena</span>
        </h1>
        <p className="hero-text mx-auto mt-4 max-w-[620px] text-[17px] text-ivory/85 sm:text-[18px]">
          Onlayn rəqiblərlə, on səviyyəli botla və ya dostunla bir ekranda dama oyna. Rus və klassik qaydalar, saat və gediş
          tarixçəsi ilə.
        </p>
        <div className="mt-7 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
          <button className="btn-primary h-12 px-7 text-[16px]" onClick={() => onSetup({ mode: 'online' })}>
            <Icon name="globe" /> Onlayn oyna
          </button>
          <button className="btn-ghost h-12 bg-night/50 px-7 text-[16px] backdrop-blur-sm" onClick={() => onSetup({ mode: 'ai' })}>
            <Icon name="cpu" /> Botla oyna
          </button>
          <button className="btn-ghost h-12 bg-night/50 px-7 text-[16px] backdrop-blur-sm" onClick={() => onSetup({ mode: 'local' })}>
            <Icon name="users" /> Dostla oyna
          </button>
        </div>
      </DemoStage>

      {/* ——— Rəqib seçimi ——— */}
      <section className="border-y border-white/[0.06] bg-wine-deep/60 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-[1240px]">
          <h2 className="text-[30px] font-medium sm:text-[40px]">Rəqibini seç</h2>
          <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="card p-5 sm:p-6 lg:row-span-2">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-maple/10 text-maple">
                  <Icon name="cpu" className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-[20px] font-medium">Botla</h3>
                  <p className="text-[14px] text-maple/60">{ACCOUNTS && 'Jetonsuz · '}10 səviyyə, Elo reytinqi ilə</p>
                </div>
              </div>
              <p className="mt-4 max-w-[560px] text-[15px] text-maple/75">
                Səviyyəyə toxun — oyun dərhal başlayır. Zəif botlar insan kimi səhv edir, ən güclüsü dərin hesablayır və
                səhvi bağışlamır.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {BOT_LEVELS.map((l) => (
                  <button
                    key={l.level}
                    onClick={() => onStartBot(l.level)}
                    className="group flex flex-col items-start rounded-xl border border-white/[0.08] bg-black/20 px-3.5 py-3 text-left transition hover:-translate-y-0.5 hover:border-nar/60 hover:bg-nar/10"
                    aria-label={`Səviyyə ${l.level}: ${l.elo} Elo, ${tierOf(l.level)} — oyuna başla`}
                  >
                    <span className="text-[12px] font-semibold text-maple/50">Səviyyə {l.level}</span>
                    <span className="mt-0.5 font-display text-[22px] font-medium tabular-nums">{l.elo}</span>
                    <span className="text-[12px] text-maple/60 group-hover:text-ivory/80">{tierOf(l.level)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card flex flex-col p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-nar/15 text-nar-light">
                  <Icon name="globe" className="h-6 w-6" />
                </span>
                <h3 className="text-[20px] font-medium">Onlayn</h3>
              </div>
              <p className="mt-4 flex-1 text-[15px] text-maple/75">
                {ACCOUNTS
                  ? `Real rəqiblə saatlı oyun. Hər oyunçu ortaya ${STAKE} jeton qoyur — qalib ${POT} jetonu alır, heç-heçədə jetonlar qaytarılır. Dostunu linklə də dəvət edə bilərsən.`
                  : 'Real rəqiblə saatlı oyun: eyni qaydaları və saatı seçən oyunçu ilə cütləşirsən. Dostunu linklə də dəvət edə bilərsən.'}
              </p>
              <button className="btn-primary mt-5 w-full" onClick={() => onSetup({ mode: 'online' })}>
                Rəqib tap
              </button>
            </div>

            <div className="card flex flex-col p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ivory/10 text-ivory">
                  <Icon name="users" className="h-6 w-6" />
                </span>
                <h3 className="text-[20px] font-medium">Dostla bir ekranda</h3>
              </div>
              <p className="mt-4 flex-1 text-[15px] text-maple/75">
                Növbə ilə eyni cihazda oynayın.{ACCOUNTS && ' Jeton tələb olunmur.'}
              </p>
              <button className="btn-ghost mt-5 w-full" onClick={() => onSetup({ mode: 'local' })}>
                Oyuna başla
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ——— İmkanlar ——— */}
      <section className="px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-[1240px]">
          <h2 className="text-[30px] font-medium sm:text-[40px]">Arenada nələr var</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="card p-5">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-maple/10 text-maple">
                  <Icon name={f.icon} className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-[17px] font-medium">{f.title}</h3>
                <p className="mt-2 text-[15px] text-maple/70">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ——— Nəticələr ——— */}
      <section className="px-4 pb-16 sm:px-6">
        <div className="mx-auto grid max-w-[1240px] gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="card p-5 sm:p-6">
            <h2 className="text-[24px] font-medium sm:text-[28px]">Sənin nəticələrin</h2>
            {!played ? (
              <p className="mt-3 text-maple/70">
                Hələ oyun oynamamısan. İlk oyundan sonra qələbə, heç-heçə və məğlubiyyətlərin burada görünəcək.
              </p>
            ) : (
              <>
                {rows.length > 0 && (
                  <table className="mt-4 w-full text-[15px]">
                    <thead>
                      <tr className="text-left text-[13px] text-maple/60">
                        <th className="pb-2 font-semibold">Rəqib</th>
                        <th className="pb-2 text-right font-semibold">Qələbə</th>
                        <th className="pb-2 text-right font-semibold">Heç-heçə</th>
                        <th className="pb-2 text-right font-semibold">Məğlubiyyət</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(([name, r, key]) => (
                        <tr key={key} className="border-t border-white/[0.06]">
                          <td className="py-2.5 font-semibold">{name}</td>
                          <td className="py-2.5 text-right tabular-nums">{r.w}</td>
                          <td className="py-2.5 text-right tabular-nums">{r.d}</td>
                          <td className="py-2.5 text-right tabular-nums">{r.l}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {localGames > 0 && (
                  <p className="mt-3 text-[14px] text-maple/60">
                    Dostla: {localGames} oyun — ağlar {stats.local.white}, qaralar {stats.local.black}, heç-heçə{' '}
                    {stats.local.draw}.
                  </p>
                )}
              </>
            )}
          </div>
          <a
            href="#qaydalar"
            className="card group flex flex-col justify-between gap-6 p-5 transition hover:border-nar/50 sm:p-6"
          >
            <div>
              <h2 className="text-[24px] font-medium sm:text-[28px]">Qaydaları bilmirsən?</h2>
              <p className="mt-2 text-maple/70">Gediş, vurma, dama olmaq və heç-heçə — diaqramlarla, bir neçə dəqiqəyə.</p>
            </div>
            <span className="font-extrabold text-nar-light group-hover:text-ivory">Qaydalara bax →</span>
          </a>
        </div>
      </section>
    </main>
  );
}
