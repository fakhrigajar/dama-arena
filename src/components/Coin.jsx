// Jeton nişanı — qızılı sikkə (stil: index.css → .coin)
export function Coin({ className = 'h-4 w-4' }) {
  return <span aria-hidden="true" className={`coin inline-block shrink-0 rounded-full ${className}`} />;
}

// Jeton sayı: minliklər nazik boşluqla (5 600) — brauzerin dil ayarından asılı olmadan
export const formatTokens = (n) => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

// "+20" / "−10" kimi işarəli say
export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
