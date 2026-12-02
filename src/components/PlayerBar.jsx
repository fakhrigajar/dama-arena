import { Disc } from './Board.jsx';

export function formatTime(ms) {
  if (ms == null) return null;
  const t = Math.max(0, ms);
  const m = Math.floor(t / 60000);
  const s = Math.floor((t % 60000) / 1000);
  if (t < 10000) return `0:0${s}.${Math.floor((t % 1000) / 100)}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function PlayerBar({ side, name, sub, active, thinking, captured, time, winner, className = '' }) {
  const low = time != null && time < 20000;
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition sm:px-4 ${
        active ? 'border-nar/60 bg-wine/80 shadow-[0_0_0_1px_rgba(224,48,74,.25),0_10px_30px_-12px_rgba(224,48,74,.5)]' : 'border-white/[0.06] bg-wine-deep/60'
      } ${className}`}
    >
      <div className="relative h-10 w-10 shrink-0">
        <Disc p={side} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-extrabold">{name}</span>
          {winner && (
            <span className="rounded-full bg-[#ffcf73] px-2 py-0.5 text-[12px] font-extrabold text-ebony">Qalib</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[13px] text-maple/70">
          {thinking ? (
            <span className="inline-flex items-center gap-1 text-nar-light">
              Düşünür
              <span className="inline-flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1 w-1 animate-bounce rounded-full bg-nar-light"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </span>
            </span>
          ) : (
            <span className="truncate">{sub}</span>
          )}
        </div>
      </div>
      <div className="hidden items-center gap-1.5 sm:flex" title="Vurduğu daşlar">
        <div className="flex -space-x-3">
          {Array.from({ length: Math.min(captured, 6) }).map((_, i) => (
            <div key={i} className="relative h-5 w-5">
              <Disc p={-side} className="!inset-0" />
            </div>
          ))}
        </div>
        {captured > 0 && <span className="text-[13px] font-semibold text-maple/80">×{captured}</span>}
      </div>
      <span className="text-[13px] font-semibold text-maple/80 sm:hidden">{captured > 0 ? `×${captured}` : ''}</span>
      {time != null && (
        <div
          className={`min-w-[78px] rounded-xl px-3 py-1.5 text-right font-display text-[17px] font-medium tabular-nums ${
            active ? (low ? 'bg-nar text-white' : 'bg-ivory text-ebony') : 'bg-black/30 text-ivory/70'
          }`}
        >
          {formatTime(time)}
        </div>
      )}
    </div>
  );
}
