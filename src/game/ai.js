// Dama arena — kompüter rəqib (alfa-beta kəsimli negamax, iterativ dərinləşmə)
import { VARIANTS, generateMoves, makeMove, unmakeMove, WHITE } from './engine.js';

export const LEVELS = {
  easy: { label: 'Asan', depth: 2, time: 200, randomness: 0.3, margin: 90 },
  medium: { label: 'Orta', depth: 5, time: 500, randomness: 0, margin: 15 },
  hard: { label: 'Çətin', depth: 16, time: 1400, randomness: 0, margin: 0 },
  hint: { label: 'İpucu', depth: 9, time: 700, randomness: 0, margin: 0 },
  demo: { label: 'Nümayiş', depth: 3, time: 40, randomness: 0.1, margin: 30 },
};

const WIN = 100000;
const INF = 1e9;
const ABORT = { abort: true };

// Sadə daşın irəliləmə bonusu (başlanğıcdan neçə sıra irəlidədir)
const ADVANCE = [0, 2, 4, 7, 10, 14, 20, 0];
const CENTER_COL = [-3, 0, 3, 5, 5, 3, 0, -3];

// Dama üçün mövqe bonusları
const KING_BONUS_FLYING = new Array(64).fill(0);
const KING_BONUS_SHORT = new Array(64).fill(0);
for (let i = 0; i < 64; i++) {
  const r = i >> 3;
  const c = i & 7;
  if (r + c === 7) KING_BONUS_FLYING[i] += 16; // böyük diaqonal (a1–h8)
  if (Math.abs(r - c) === 1) KING_BONUS_FLYING[i] += 6; // "qoşa" diaqonallar (g1–a7, h2–b8)
  const dist = Math.abs(3.5 - r) + Math.abs(3.5 - c);
  KING_BONUS_SHORT[i] = Math.round(12 - dist * 2);
}

export function evaluate(b, side, v) {
  let s = 0;
  let whiteMat = 0;
  let blackMat = 0;
  const kingTable = v.flyingKings ? KING_BONUS_FLYING : KING_BONUS_SHORT;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const r = i >> 3;
    const c = i & 7;
    if (p === 1) {
      whiteMat += 100;
      s += 100 + ADVANCE[7 - r] + CENTER_COL[c] + (r === 7 ? 6 : 0);
    } else if (p === -1) {
      blackMat += 100;
      s -= 100 + ADVANCE[r] + CENTER_COL[c] + (r === 0 ? 6 : 0);
    } else if (p === 2) {
      whiteMat += v.kingValue;
      s += v.kingValue + kingTable[i];
    } else {
      blackMat += v.kingValue;
      s -= v.kingValue + kingTable[i];
    }
  }
  // Üstün tərəf daş dəyişməyə həvəsləndirilir
  const total = whiteMat + blackMat;
  if (whiteMat !== blackMat) s += ((whiteMat - blackMat) * (2400 - total)) / 6000;
  return side === WHITE ? s : -s;
}

function orderMoves(moves, hist) {
  return moves
    .map((m) => ({
      m,
      k: m.captures.length * 1000 + (m.promotes ? 500 : 0) + hist[m.from * 64 + m.to],
    }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.m);
}

export function findBestMove(boardIn, side, variantId, levelId = 'medium') {
  const v = VARIANTS[variantId] || VARIANTS.russian;
  const cfg = LEVELS[levelId] || LEVELS.medium;
  const board = boardIn.slice();
  const rootMoves = generateMoves(board, side, v);
  if (!rootMoves.length) return null;
  if (rootMoves.length === 1) return rootMoves[0];
  if (cfg.randomness && Math.random() < cfg.randomness) {
    return rootMoves[Math.floor(Math.random() * rootMoves.length)];
  }

  const deadline = Date.now() + cfg.time;
  const hist = new Int32Array(4096);
  let nodes = 0;

  const negamax = (depth, alpha, beta, s, ply, ext) => {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) throw ABORT;
    const moves = generateMoves(board, s, v);
    if (!moves.length) return -WIN + ply;
    const forced = moves[0].captures.length > 0;
    if (depth <= 0 && (!forced || ext >= 10)) return evaluate(board, s, v);

    const ordered = moves.length > 1 ? orderMoves(moves, hist) : moves;
    let best = -INF;
    for (const m of ordered) {
      const u = makeMove(board, m);
      const score = -negamax(depth - 1, -beta, -alpha, -s, ply + 1, depth <= 0 ? ext + 1 : ext);
      unmakeMove(board, m, u);
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        hist[m.from * 64 + m.to] += depth * depth + 1;
        break;
      }
    }
    return best;
  };

  let scored = rootMoves.map((m) => ({ m, score: 0 }));
  for (let depth = 1; depth <= cfg.depth; depth++) {
    try {
      const results = [];
      let alpha = -INF;
      for (const { m } of scored) {
        const u = makeMove(board, m);
        // Kənar fərqi (margin) üçün yaxın nəticəli gedişlərin dəqiq qiymətini saxlayırıq
        const lower = alpha === -INF ? -INF : alpha - cfg.margin - 1;
        const score = -negamax(depth - 1, -INF, -lower, -side, 1, 0);
        unmakeMove(board, m, u);
        results.push({ m, score });
        if (score > alpha) alpha = score;
      }
      results.sort((a, b) => b.score - a.score);
      scored = results;
      if (Math.abs(scored[0].score) > WIN - 200) break; // məcburi qələbə/məğlubiyyət tapıldı
    } catch (e) {
      if (e !== ABORT) throw e;
      break;
    }
  }

  const bestScore = scored[0].score;
  const pool = scored.filter((x) => x.score >= bestScore - cfg.margin);
  return pool[Math.floor(Math.random() * pool.length)].m;
}
