import DemoStage from "../components/DemoStage.jsx";
import { Icon } from "../components/ui.jsx";

const LEVEL_CARDS = [
  {
    id: "easy",
    label: "Asan",
    text: "Yeni başlayanlar üçün. Bəzən səhv edir, hücuma açıqdır.",
  },
  {
    id: "medium",
    label: "Orta",
    text: "Bir neçə gediş qabağı hesablayır, pulsuz daş vermir.",
  },
  {
    id: "hard",
    label: "Çətin",
    text: "Dərin hesablayır və kombinasiya qurur. Səhvi bağışlamır.",
  },
];

const FEATURES = [
  {
    icon: "rules",
    title: "İki qayda dəsti",
    text: "Rus daması — uçan dama və geriyə vurma ilə. Klassik ingilis daması — sakit, mövqe oyunu.",
  },
  {
    icon: "clock",
    title: "Turnir saatı",
    text: "3+2, 5+3 və 10+5 vaxt nəzarəti. Hər gedişdən sonra saata əlavə saniyələr gəlir.",
  },
  {
    icon: "history",
    title: "Tarixçə və geri alma",
    text: "Bütün gedişlər notasiya ilə yazılır. Saatsız oyunda səhv gedişi geri ala bilərsən.",
  },
  {
    icon: "bulb",
    title: "İpucu",
    text: "Çətin mövqedə kompüterdən ən yaxşı gedişi soruş — lövhədə ox ilə göstərəcək.",
  },
];

export default function Home({ stats, onStart }) {
  const rows = [
    ["Asan", stats.ai.easy],
    ["Orta", stats.ai.medium],
    ["Çətin", stats.ai.hard],
  ];
  const aiGames = rows.reduce((n, [, r]) => n + r.w + r.d + r.l, 0);
  const localGames = stats.local.white + stats.local.black + stats.local.draw;

  return (
    <main>
      <DemoStage>
        <h1 className="hero-text font-display text-[44px] font-bold leading-[1.02] tracking-tight sm:text-[64px] lg:text-[84px]">
          Dama <span className="text-nar">arena</span>
        </h1>
        <p className="hero-text mx-auto mt-4 max-w-[600px] text-[17px] text-ivory/85 sm:text-[18px]">
          Brauzerdə dama: kompüterə qarşı üç səviyyədə və ya dostunla eyni
          ekranda. Rus və klassik qaydalar, saat və gediş tarixçəsi ilə.
        </p>
        <div className="mt-7 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
          <button
            className="btn-primary h-12 px-7 text-[16px]"
            onClick={() => onStart({ mode: "ai" })}
          >
            <Icon name="cpu" /> Kompüterə qarşı oyna
          </button>
          <button
            className="btn-ghost h-12 bg-night/50 px-7 text-[16px] backdrop-blur-sm"
            onClick={() => onStart({ mode: "local" })}
          >
            <Icon name="users" /> Dostla oyna
          </button>
        </div>
      </DemoStage>

      {/* ——— Rəqib seçimi ——— */}
      <section className="border-y border-white/[0.06] bg-wine-deep/60 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-[1240px]">
          <h2 className="text-[30px] font-medium sm:text-[40px]">
            Rəqibini seç
          </h2>
          <p className="mt-2 max-w-[620px] text-maple/70">
            Səviyyəyə toxun — oyun dərhal başlayır. Hər oyun 10 jetondur:
            qalib ortadakı 20 jetonu alır, heç-heçədə jeton qaytarılır.
          </p>
          <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="card p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-nar/15 text-nar-light">
                  <Icon name="cpu" className="h-6 w-6" />
                </span>
                <h3 className="text-[20px] font-medium">Kompüterə qarşı</h3>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {LEVEL_CARDS.map((l, i) => (
                  <button
                    key={l.id}
                    onClick={() => onStart({ mode: "ai", level: l.id })}
                    className="group flex flex-col rounded-xl border border-white/[0.08] bg-black/20 p-4 text-left transition hover:-translate-y-0.5 hover:border-nar/60 hover:bg-nar/10"
                  >
                    <span
                      className="flex items-center gap-1"
                      aria-hidden="true"
                    >
                      {[0, 1, 2].map((k) => (
                        <span
                          key={k}
                          className={`h-2 w-6 rounded-full ${k <= i ? "bg-nar" : "bg-white/10"}`}
                        />
                      ))}
                    </span>
                    <span className="mt-3 font-display text-[20px] font-medium">
                      {l.label}
                    </span>
                    <span className="mt-1 text-[14px] text-maple/70">
                      {l.text}
                    </span>
                    <span className="mt-4 text-[14px] font-extrabold text-nar-light group-hover:text-ivory">
                      Başla →
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="card flex flex-col p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ivory/10 text-ivory">
                  <Icon name="users" className="h-6 w-6" />
                </span>
                <h3 className="text-[20px] font-medium">Dostla bir ekranda</h3>
              </div>
              <p className="mt-4 flex-1 text-[15px] text-maple/75">
                Növbə ilə eyni cihazda oynayın. Dostun da öz hesabı ilə təsdiq
                edir və ortaya 10 jeton qoyur — qalib 20 jetonu alır.
              </p>
              <button
                className="btn-ghost mt-5 w-full"
                onClick={() => onStart({ mode: "local" })}
              >
                Oyuna başla
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ——— İmkanlar ——— */}
      <section className="px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-[1240px]">
          <h2 className="text-[30px] font-medium sm:text-[40px]">
            Arenada nələr var
          </h2>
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
            <h2 className="text-[24px] font-medium sm:text-[28px]">
              Sənin nəticələrin
            </h2>
            {aiGames === 0 && localGames === 0 ? (
              <p className="mt-3 text-maple/70">
                Hələ oyun oynamamısan. İlk oyundan sonra qələbə, heç-heçə və
                məğlubiyyətlərin burada görünəcək.
              </p>
            ) : (
              <>
                <table className="mt-4 w-full text-[15px]">
                  <thead>
                    <tr className="text-left text-[13px] text-maple/60">
                      <th className="pb-2 font-semibold">Kompüter</th>
                      <th className="pb-2 text-right font-semibold">Qələbə</th>
                      <th className="pb-2 text-right font-semibold">
                        Heç-heçə
                      </th>
                      <th className="pb-2 text-right font-semibold">
                        Məğlubiyyət
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([name, r]) => (
                      <tr key={name} className="border-t border-white/[0.06]">
                        <td className="py-2.5 font-semibold">{name}</td>
                        <td className="py-2.5 text-right tabular-nums">
                          {r.w}
                        </td>
                        <td className="py-2.5 text-right tabular-nums">
                          {r.d}
                        </td>
                        <td className="py-2.5 text-right tabular-nums">
                          {r.l}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {localGames > 0 && (
                  <p className="mt-3 text-[14px] text-maple/60">
                    Dostla: {localGames} oyun — ağlar {stats.local.white},
                    qaralar {stats.local.black}, heç-heçə {stats.local.draw}.
                  </p>
                )}
              </>
            )}
            <p className="mt-3 text-[13px] text-maple/45">
              Nəticələr yalnız bu brauzerdə saxlanılır.
            </p>
          </div>
          <a
            href="#qaydalar"
            className="card group flex flex-col justify-between gap-6 p-5 transition hover:border-nar/50 sm:p-6"
          >
            <div>
              <h2 className="text-[24px] font-medium sm:text-[28px]">
                Qaydaları bilmirsən?
              </h2>
              <p className="mt-2 text-maple/70">
                Gediş, vurma, dama olmaq və heç-heçə — diaqramlarla, bir neçə
                dəqiqəyə.
              </p>
            </div>
            <span className="font-extrabold text-nar-light group-hover:text-ivory">
              Qaydalara bax →
            </span>
          </a>
        </div>
      </section>
    </main>
  );
}
