export const LOW_TIME = 20000; // 20 saniyədən az qalanda saat qırmızı olur

export function formatTime(ms) {
  if (ms == null) return null;
  const t = Math.max(0, ms);
  const m = Math.floor(t / 60000);
  const s = Math.floor((t % 60000) / 1000);
  if (t < 10000) return `0:0${s}.${Math.floor((t % 1000) / 100)}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Telefonda lövhənin üstündə (rəqib) və altında (sən) göstərilən saat
export function MobileClock({ time, active, label, className = '' }) {
  const low = time < LOW_TIME;
  return (
    <div
      role="timer"
      aria-label={`${label}: ${formatTime(time)}`}
      className={`grid h-11 min-w-[112px] place-items-center rounded-xl px-3 font-display text-[22px] font-medium tabular-nums transition-colors ${
        active
          ? low
            ? 'bg-nar text-white shadow-[0_10px_24px_-12px_rgba(224,48,74,.9)]'
            : 'bg-ivory text-ebony shadow-[0_10px_24px_-12px_rgba(0,0,0,.8)]'
          : 'bg-[#2c141b] text-ivory/50'
      } ${className}`}
    >
      {formatTime(time)}
    </div>
  );
}
