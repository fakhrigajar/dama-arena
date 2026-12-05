import { BOT_LEVELS, botLevel, tierOf } from '../game/levels.js';

// Botun 10 səviyyəsi — hər birinin Elo reytinqi ilə
export default function LevelPicker({ value, onChange, name = 'level' }) {
  const cur = botLevel(value);
  return (
    <fieldset>
      <legend className="label mb-2">Botun gücü · Elo</legend>
      <div className="grid grid-cols-5 gap-1.5 rounded-xl bg-black/25 p-1.5">
        {BOT_LEVELS.map((l) => {
          const on = l.level === cur.level;
          return (
            <label
              key={l.level}
              className={`flex min-h-[52px] cursor-pointer flex-col items-center justify-center rounded-lg px-1 py-1.5 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-nar-light ${
                on ? 'bg-ivory text-ebony shadow' : 'text-ivory/80 hover:bg-white/[0.06]'
              }`}
            >
              <input
                type="radio"
                className="sr-only"
                name={name}
                value={l.level}
                checked={on}
                onChange={() => onChange(l.level)}
                aria-label={`Səviyyə ${l.level}: ${l.elo} Elo`}
              />
              <span className="font-display text-[15px] font-medium leading-tight tabular-nums">{l.elo}</span>
              <span className={`text-[11px] font-semibold leading-tight ${on ? 'text-ebony/55' : 'text-maple/45'}`}>{l.level}</span>
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-maple/70">
        Səviyyə {cur.level} · <b className="font-semibold text-ivory/90">{tierOf(cur.level)}</b> · {cur.elo} Elo
      </p>
    </fieldset>
  );
}
