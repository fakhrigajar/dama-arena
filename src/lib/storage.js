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
const emptyRow = () => ({ w: 0, d: 0, l: 0 });
export const emptyStats = () => ({
  ai: { easy: emptyRow(), medium: emptyRow(), hard: emptyRow() },
  local: { white: 0, black: 0, draw: 0 },
});

// key — hər hesabın öz statistikası olur (məs. 'stats:<id>')
export function loadStats(key = 'stats') {
  const s = key ? load(key, null) : null;
  const base = emptyStats();
  if (!s) return base;
  return {
    ai: { ...base.ai, ...(s.ai || {}) },
    local: { ...base.local, ...(s.local || {}) },
  };
}

export function recordResult(game, key = 'stats') {
  const stats = loadStats(key);
  const { winner } = game.result;
  if (game.setup.mode === 'ai') {
    const row = stats.ai[game.setup.level] || emptyRow();
    if (winner === 0) row.d++;
    else if (winner === game.humanSide) row.w++;
    else row.l++;
    stats.ai[game.setup.level] = row;
  } else if (winner === 0) stats.local.draw++;
  else if (winner === 1) stats.local.white++;
  else stats.local.black++;
  if (key) save(key, stats);
  return stats;
}
