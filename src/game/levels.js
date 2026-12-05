// Botun 10 səviyyəsi. Reytinqlər chess.com-dakı kompüter səviyyələri kimi Elo şkalasındadır:
// qonşu səviyyələr arasındakı fərq bir-birinə qarşı oyunlarla yoxlanılıb (scripts/levels.js).
//
// depth — axtarışın maksimum dərinliyi (yarımgediş)
// ext   — dərinlik bitəndən sonra məcburi vurma zəncirini neçə yarımgediş izləyir
// noise — mövqeni qiymətləndirmə xətası (1 daş = 100): zəif bot gedişləri səhv qiymətləndirir
// time  — düşünmə vaxtı (ms)
export const BOT_LEVELS = [
  { level: 1, elo: 250, depth: 1, ext: 1, noise: 245, time: 150 },
  { level: 2, elo: 400, depth: 1, ext: 2, noise: 185, time: 150 },
  { level: 3, elo: 550, depth: 2, ext: 2, noise: 155, time: 200 },
  { level: 4, elo: 700, depth: 2, ext: 6, noise: 100, time: 250 },
  { level: 5, elo: 850, depth: 3, ext: 10, noise: 85, time: 300 },
  { level: 6, elo: 1000, depth: 3, ext: 10, noise: 38, time: 350 },
  { level: 7, elo: 1200, depth: 4, ext: 10, noise: 22, time: 400 },
  { level: 8, elo: 1500, depth: 7, ext: 10, noise: 16, time: 600 },
  { level: 9, elo: 1800, depth: 11, ext: 10, noise: 4, time: 1000 },
  { level: 10, elo: 2200, depth: 40, ext: 12, noise: 0, time: 1600 },
];

export const MIN_LEVEL = 1;
export const MAX_LEVEL = BOT_LEVELS.length;
export const DEFAULT_LEVEL = 5;

const TIERS = [
  { upTo: 2, label: 'Yeni başlayan' },
  { upTo: 4, label: 'Həvəskar' },
  { upTo: 6, label: 'Orta' },
  { upTo: 8, label: 'Güclü' },
  { upTo: 10, label: 'Usta' },
];

// Köhnə versiyanın səviyyə adları (yadda saxlanmış ayarlar üçün)
const LEGACY = { easy: 2, medium: 5, hard: 9 };

export function normalizeLevel(level) {
  const n = Number(level);
  if (Number.isInteger(n) && n >= MIN_LEVEL && n <= MAX_LEVEL) return n;
  return LEGACY[level] || DEFAULT_LEVEL;
}

export const botLevel = (level) => BOT_LEVELS[normalizeLevel(level) - 1];
export const tierOf = (level) => TIERS.find((t) => normalizeLevel(level) <= t.upTo).label;
export const botName = (level) => `Bot ${botLevel(level).elo}`;
