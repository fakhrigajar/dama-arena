import { useEffect, useRef, useState } from "react";
import Board, { Disc } from "../components/Board.jsx";
import { Icon } from "../components/ui.jsx";
import { playSound } from "../lib/sound.js";

const THEMES = [
  { id: "qoz", label: "Qoz", light: "#edd5a8", dark: "#8d5a35" },
  { id: "nar", label: "Nar", light: "#f5dcd2", dark: "#9b2839" },
  { id: "mermer", label: "Mərmər", light: "#ece8e1", dark: "#5d646e" },
];

// Daş mövzuları — rənglər index.css-də [data-pieces] altındadır
const PIECES = [
  { id: "klassik", label: "Klassik" },
  { id: "kehreba", label: "Kəhrəba" },
  { id: "nar", label: "Nar" },
  { id: "zumrud", label: "Zümrüd" },
  { id: "gumus", label: "Gümüş" },
];

// ‹ › ilə seçilən ayarlar
const CHOICES = { theme: THEMES, pieces: PIECES };

const ITEMS = [
  {
    id: "theme",
    icon: "board",
    label: "Lövhə rəngi",
    hint: "Xanaların və çərçivənin rəngi",
  },
  {
    id: "pieces",
    icon: "disc",
    label: "Daş rəngi",
    hint: "Ağ və qara daşların görünüşü",
  },
  {
    id: "showMoves",
    icon: "target",
    label: "Mümkün gedişlər",
    hint: "Seçilmiş daşın gedə biləcəyi xanalar",
  },
  {
    id: "coords",
    icon: "hash",
    label: "Koordinatlar",
    hint: "Lövhənin kənarında a–h və 1–8",
  },
  {
    id: "sound",
    icon: "sound",
    label: "Səs effektləri",
    hint: "Gediş, vurma və nəticə səsləri",
  },
];
const KEYS = ITEMS.map((it) => it.id);
const pick = (prefs) => Object.fromEntries(KEYS.map((k) => [k, prefs[k]]));

// Önizləmə mövqeyi: hər iki tərəfin sadə daşları və damaları; ağ daş c3-də seçilib (b4 və d4-ə gedə bilər)
const sq = (n) => (8 - Number(n[1])) * 8 + "abcdefgh".indexOf(n[0]);
const SHOWCASE = (() => {
  const board = new Array(64).fill(0);
  ["a1", "c1", "e1", "b2", "f2", "c3", "g3"].forEach((n) => (board[sq(n)] = 1));
  ["b8", "f8", "h8", "a7", "e7", "b6", "h6"].forEach(
    (n) => (board[sq(n)] = -1),
  );
  board[sq("f4")] = 2;
  board[sq("h4")] = -2;
  return board;
})();
const HOPS = new Set([sq("b4"), sq("d4")]);
const NONE = new Set();

const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const ROW = 76; // sətrin hündürlüyü (px)
const GAP = 8; // sətirlər arası
const EASE = "cubic-bezier(.3,.7,.25,1)";

// Kiçik nümunələr: lövhə üçün 2×2 xana, daşlar üçün yan-yana ağ və qara daş
function Swatch({ kind, opt, size = "h-4 w-4" }) {
  if (kind === "pieces") {
    return (
      <span data-pieces={opt.id} className="inline-flex shrink-0 items-center">
        <span className={`relative ${size}`}>
          <Disc p={1} className="!inset-0" />
        </span>
        <span className={`relative -ml-[30%] ${size}`}>
          <Disc p={-1} className="!inset-0" />
        </span>
      </span>
    );
  }
  return (
    <span
      className={`grid shrink-0 grid-cols-2 overflow-hidden rounded-[3px] ${size}`}
    >
      <span style={{ background: opt.light }} />
      <span style={{ background: opt.dark }} />
      <span style={{ background: opt.dark }} />
      <span style={{ background: opt.light }} />
    </span>
  );
}

function Switch({ on }) {
  return (
    <span
      aria-hidden="true"
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-nar" : "bg-white/15"}`}
    >
      <span
        className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-ivory shadow transition ${on ? "translate-x-5" : ""}`}
      />
    </span>
  );
}

/**
 * Ayarlar: dəyişikliklər əvvəlcə qaralama (draft) kimi saxlanılır və sağdakı lövhədə dərhal görünür.
 * «Yadda saxla» basılanda tətbiq olunur — oyunda və bütün saytda (ana səhifənin səhnəsi istisna).
 */
export default function Settings({ prefs, setPref, hasGame }) {
  const [draft, setDraft] = useState(() => pick(prefs));
  const [active, setActive] = useState(null); // klaviatura/kliklə seçilmiş sətir (hover seçmir)
  const [justSaved, setJustSaved] = useState(false);
  const focusRefs = useRef([]);

  const dirty = KEYS.some((k) => draft[k] !== prefs[k]);
  const current = (key) =>
    CHOICES[key].find((o) => o.id === draft[key]) || CHOICES[key][0];

  const change = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setJustSaved(false);
  };

  const cycle = (key, dir) => {
    const list = CHOICES[key];
    const idx = Math.max(
      0,
      list.findIndex((o) => o.id === draft[key]),
    );
    change(key, list[(idx + dir + list.length) % list.length].id);
    playSound("select");
  };

  const toggle = (key) => {
    const v = !draft[key];
    change(key, v);
    // Səs açılanda nümunə eşidilsin — hələ yadda saxlanmasa da
    if (key === "sound") {
      if (v) playSound("move", { force: true });
    } else playSound("select");
  };

  const save = () => {
    if (!dirty) return;
    KEYS.forEach((k) => setPref(k, draft[k]));
    setJustSaved(true);
  };
  const revert = () => {
    setDraft(pick(prefs));
    setJustSaved(false);
  };

  useEffect(() => {
    if (!justSaved) return undefined;
    const t = setTimeout(() => setJustSaved(false), 2500);
    return () => clearTimeout(t);
  }, [justSaved]);

  // Ctrl/⌘ + S — yadda saxla
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Oyun menyusu kimi: ↑/↓ sətirlər arasında, ←/→ dəyəri dəyişir
  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const from = active ?? -1;
      const next = Math.max(
        0,
        Math.min(ITEMS.length - 1, from + (e.key === "ArrowDown" ? 1 : -1)),
      );
      if (next !== active) playSound("select");
      focusRefs.current[next]?.focus();
      setActive(next);
    } else if (
      (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
      active !== null
    ) {
      e.preventDefault();
      const id = ITEMS[active].id;
      if (CHOICES[id]) cycle(id, e.key === "ArrowRight" ? 1 : -1);
      else toggle(id);
    }
  };

  return (
    <main className="px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <div className="mx-auto grid max-w-[1240px] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:items-start lg:gap-10">
        {/* ——— Sol: başlıq və ayarlar menyusu (mobildə: başlıq → lövhə → menyu) ——— */}
        <div className="contents lg:block lg:max-w-[560px]">
          <div className="order-1">
            <h1 className="text-[36px] font-medium sm:text-[52px]">Ayarlar</h1>
            <p className="mt-3 text-[17px] text-maple/80">
              Dəyişikliklər lövhədə dərhal görünür. Oyuna tətbiq olunması üçün
              «Yadda saxla» düyməsini bas.
            </p>
          </div>

          <div className="order-3 lg:mt-8">
            <div className="relative">
              {/* Seçilmiş sətrin çərçivəsi — sətirlər arasında yuxarı-aşağı sürüşür */}
              <span
                aria-hidden="true"
                className="settings-motion pointer-events-none absolute inset-x-0 top-0 z-10 rounded-2xl border border-nar/60 bg-nar/[0.12] shadow-[0_0_0_1px_rgba(224,48,74,.2),0_14px_34px_-14px_rgba(224,48,74,.6)]"
                style={{
                  height: ROW,
                  opacity: active === null ? 0 : 1,
                  transform: `translateY(${(active ?? 0) * (ROW + GAP)}px)`,
                  transition: `transform .35s ${EASE}, opacity .2s ease`,
                }}
              >
                <span className="absolute left-0 top-1/2 h-9 w-1 -translate-y-1/2 rounded-r-full bg-nar" />
              </span>

              <ul
                style={{ display: "grid", gap: GAP }}
                onKeyDown={onKeyDown}
                aria-label="Ayarlar"
              >
                {ITEMS.map((it, i) => {
                  const on = active === i;
                  const changed = draft[it.id] !== prefs[it.id];
                  const iconBox = (
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition sm:h-11 sm:w-11 ${
                        on
                          ? "bg-nar/20 text-nar-light"
                          : "bg-white/[0.05] text-maple/55"
                      }`}
                    >
                      <Icon
                        name={
                          it.id === "sound" && !draft.sound ? "mute" : it.icon
                        }
                        className="h-6 w-6"
                      />
                    </span>
                  );
                  const text = (
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span
                          className={`truncate text-[16px] font-extrabold transition ${on ? "text-ivory" : "text-ivory/80"}`}
                        >
                          {it.label}
                        </span>
                        {changed && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ffcf73]"
                            title="Yadda saxlanmayıb"
                            aria-label="dəyişib"
                          />
                        )}
                      </span>
                      <span className="block truncate text-[13px] text-maple/55">
                        {it.hint}
                      </span>
                    </span>
                  );

                  return (
                    <li
                      key={it.id}
                      className="relative rounded-2xl border border-white/[0.06] bg-wine-deep/60"
                      style={{ height: ROW }}
                    >
                      {CHOICES[it.id] ? (
                        <div
                          className="flex h-full items-center gap-3 pl-4 pr-2 sm:gap-4 sm:pl-5 sm:pr-3"
                          onClick={() => setActive(i)}
                        >
                          {iconBox}
                          {text}
                          <div className="flex shrink-0 items-center">
                            <button
                              type="button"
                              tabIndex={-1}
                              aria-label="Əvvəlki"
                              onClick={() => cycle(it.id, -1)}
                              className="grid h-9 w-8 place-items-center rounded-lg text-maple/70 transition hover:bg-white/10 hover:text-ivory sm:w-9"
                            >
                              <Icon name="chevLeft" />
                            </button>
                            <button
                              type="button"
                              ref={(el) => (focusRefs.current[i] = el)}
                              onFocus={() => setActive(i)}
                              onClick={() => cycle(it.id, 1)}
                              aria-label={`${it.label}: ${current(it.id).label}. Dəyişmək üçün sol və sağ ox düymələri`}
                              className="flex w-[104px] items-center justify-center gap-2 rounded-lg py-1.5 text-[15px] font-extrabold outline-none focus-visible:ring-2 focus-visible:ring-nar-light sm:w-[116px]"
                            >
                              <Swatch kind={it.id} opt={current(it.id)} />
                              {current(it.id).label}
                            </button>
                            <button
                              type="button"
                              tabIndex={-1}
                              aria-label="Növbəti"
                              onClick={() => cycle(it.id, 1)}
                              className="grid h-9 w-8 place-items-center rounded-lg text-maple/70 transition hover:bg-white/10 hover:text-ivory sm:w-9"
                            >
                              <Icon name="chevRight" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={!!draft[it.id]}
                          ref={(el) => (focusRefs.current[i] = el)}
                          onFocus={() => setActive(i)}
                          onClick={() => {
                            setActive(i);
                            toggle(it.id);
                          }}
                          className="flex h-full w-full items-center gap-3 rounded-2xl px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-nar-light sm:gap-4 sm:px-5"
                        >
                          {iconBox}
                          {text}
                          <span
                            className={`w-11 text-right text-[13px] font-bold ${draft[it.id] ? "text-ivory" : "text-maple/45"}`}
                          >
                            {draft[it.id] ? "Açıq" : "Bağlı"}
                          </span>
                          <Switch on={!!draft[it.id]} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="mt-4 hidden items-center gap-3 text-[13px] text-maple/50 lg:flex">
              <span className="inline-flex gap-1">
                <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 font-sans">
                  ↑
                </kbd>
                <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 font-sans">
                  ↓
                </kbd>
              </span>
              seç
              <span className="inline-flex gap-1">
                <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 font-sans">
                  ←
                </kbd>
                <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 font-sans">
                  →
                </kbd>
              </span>
              dəyiş
              <kbd className="ml-1 rounded-md border border-white/15 px-1.5 py-0.5 font-sans">
                {IS_MAC ? "⌘ S" : "Ctrl S"}
              </kbd>
              yadda saxla
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              {/* Yadda saxlanandan sonra təsdiq bir neçə saniyə solğun yox, aydın görünsün */}
              <button
                type="button"
                className="btn-primary flex-1"
                onClick={save}
                disabled={!dirty && !justSaved}
              >
                {justSaved ? (
                  <>
                    <Icon name="check" /> Yadda saxlanıldı
                  </>
                ) : (
                  <>
                    <Icon name="save" /> Yadda saxla
                  </>
                )}
              </button>
              {dirty ? (
                <button
                  type="button"
                  className="btn-ghost sm:w-[150px]"
                  onClick={revert}
                >
                  Ləğv et
                </button>
              ) : (
                <a href="#oyna" className="btn-ghost sm:w-[150px]">
                  {hasGame ? "Oyuna qayıt" : "Oyna"}
                </a>
              )}
            </div>
            <p className="mt-3 text-[13px] text-maple/55" aria-live="polite">
              {dirty ? (
                <span className="text-[#ffcf73]">
                  Yadda saxlanmamış dəyişikliklər var — səhifədən çıxsan,
                  itəcək.
                </span>
              ) : justSaved ? (
                "Ayarlar oyuna tətbiq olundu."
              ) : (
                "Bütün ayarlar yadda saxlanılıb."
              )}
            </p>
          </div>
        </div>

        {/* ——— Sağ: tək lövhə — qaralama ayarlarla dərhal yenilənir ——— */}
        <div className="order-2 lg:sticky lg:top-24 lg:order-none">
          <div
            className="settings-board mx-auto w-full"
            data-pieces={draft.pieces}
          >
            <Board
              board={SHOWCASE}
              theme={draft.theme}
              coords={draft.coords}
              marks={{
                selected: sq("c3"),
                hops: draft.showMoves ? HOPS : NONE,
              }}
              ariaLabel="Ayarların önizləməsi"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
