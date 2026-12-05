// localStorage üçün təhlükəsiz köməkçilər (brauzer icazə verməsə, sadəcə yaddaşda işləyir)
const PREFIX = 'dama-arena:';

export function load(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* yaddaş əlçatan deyil */
  }
}

export function remove(key) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* yaddaş əlçatan deyil */
  }
}

// ——— Statistika ———
// ai: bot səviyyəsi (1…10) → { w, d, l }; local: dostla oyunlar; online: onlayn oyunlar.
// Hesaba daxil olmuş oyunçunun statistikası serverdə, qonağınkı bu brauzerdə saxlanılır.
export const emptyStats = () => ({
  ai: {},
  local: { white: 0, black: 0, draw: 0 },
  online: { w: 0, d: 0, l: 0 },
});

export function normalizeStats(s) {
  const base = emptyStats();
  if (!s) return base;
  const ai = {};
  for (const [level, row] of Object.entries(s.ai || {})) {
    if (/^\d+$/.test(level)) ai[level] = { w: 0, d: 0, l: 0, ...row };
  }
  return { ai, local: { ...base.local, ...(s.local || {}) }, online: { ...base.online, ...(s.online || {}) } };
}

// Bitmiş oyunun statistika yazısı (onlayn oyunu hesabda server özü yazır, qonaqda — onlineEntry)
export function statsEntry(game) {
  if (!game.result) return null;
  const { winner } = game.result;
  const id = `${game.setup.mode}-${game.startedAt}`;
  if (game.setup.mode === 'ai') {
    return { id, mode: 'ai', level: game.setup.level, outcome: winner === 0 ? 'd' : winner === game.humanSide ? 'w' : 'l' };
  }
  if (game.setup.mode === 'local') return { id, mode: 'local', winner };
  return null;
}

// Onlayn oyunun nəticəsi: hesablar bağlı olanda brauzer özü yazır. Ləğv olunan oyun sayılmır.
export function onlineEntry(srv) {
  if (!srv?.result || srv.result.reason === 'abort') return null;
  const { winner } = srv.result;
  return { id: `online-${srv.id}`, mode: 'online', outcome: winner === 0 ? 'd' : winner === srv.you ? 'w' : 'l' };
}

export function applyEntry(stats, entry) {
  const s = normalizeStats(stats);
  if (entry.mode === 'ai') {
    const row = (s.ai[entry.level] ||= { w: 0, d: 0, l: 0 });
    row[entry.outcome]++;
  } else if (entry.mode === 'local') {
    s.local[entry.winner === 1 ? 'white' : entry.winner === -1 ? 'black' : 'draw']++;
  } else if (entry.mode === 'online') {
    s.online[entry.outcome]++;
  }
  return s;
}
