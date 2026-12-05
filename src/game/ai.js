// Dama arena — bot: alfa-beta kəsimli negamax, iterativ dərinləşmə, transpozisiya cədvəli
import { VARIANTS, generateMoves, makeMove, unmakeMove, sideOf, WHITE } from './engine.js';
import { botLevel } from './levels.js';

// Səviyyədən başqa rejimlər: ipucu (ən yaxşı gediş) və ana səhifədəki nümayiş oyunu
const PRESETS = {
  hint: { depth: 14, ext: 10, noise: 0, time: 700 },
  demo: { depth: 3, ext: 10, noise: 30, time: 40 },
};

const configFor = (level) => (typeof level === 'object' && level ? level : PRESETS[level] || botLevel(level));

const WIN = 100000;
const MATE = WIN - 1000; // bundan böyük qiymət — məcburi qələbə/məğlubiyyət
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

// ——— Mövqenin açarı (Zobrist): hər xana və daş növü üçün iki 32-bitlik təsadüfi say ———
// Toxum sabitdir — açarlar həm Worker-də, həm əsas axında eyni olur.
const ZA = new Int32Array(256);
const ZB = new Int32Array(256);
let seed = 0x2545f491;
const next32 = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed | 0;
};
for (let i = 0; i < 256; i++) {
  ZA[i] = next32();
  ZB[i] = next32();
}
const SIDE_A = next32();
const SIDE_B = next32();
const ENGLISH_A = next32();
const ENGLISH_B = next32();
const zIndex = (sq, p) => sq * 4 + (p === 1 ? 0 : p === 2 ? 1 : p === -1 ? 2 : 3);

function rootHash(board, side, english) {
  let a = english ? ENGLISH_A : 0;
  let b = english ? ENGLISH_B : 0;
  for (let i = 0; i < 64; i++) {
    if (board[i]) {
      a ^= ZA[zIndex(i, board[i])];
      b ^= ZB[zIndex(i, board[i])];
    }
  }
  if (side !== WHITE) {
    a ^= SIDE_A;
    b ^= SIDE_B;
  }
  return [a, b];
}

// Gedişdən sonrakı mövqenin açarı (gediş edilməmişdən əvvəl hesablanır) — HA, HB-yə yazılır
let HA = 0;
let HB = 0;
function childHash(board, m, ha, hb) {
  const p = board[m.from];
  const from = zIndex(m.from, p);
  const to = zIndex(m.to, m.promotes ? sideOf(p) * 2 : p);
  HA = ha ^ ZA[from] ^ ZA[to] ^ SIDE_A;
  HB = hb ^ ZB[from] ^ ZB[to] ^ SIDE_B;
  for (const c of m.captures) {
    const k = zIndex(c, board[c]);
    HA ^= ZA[k];
    HB ^= ZB[k];
  }
}

// ——— Transpozisiya cədvəli: artıq hesablanmış mövqelərin nəticəsi ———
const TT_SIZE = 1 << 18;
const TT_MASK = TT_SIZE - 1;
const EXACT = 1;
const LOWER = 2;
const UPPER = 3;
let tt = null; // lazım olanda yaradılır (~3.5 MB)
let ttGen = 0;
let ttKey = '';
const table = () =>
  (tt ||= {
    lock: new Int32Array(TT_SIZE),
    gen: new Int32Array(TT_SIZE),
    score: new Int32Array(TT_SIZE),
    depth: new Int8Array(TT_SIZE),
    flag: new Uint8Array(TT_SIZE),
    move: new Int16Array(TT_SIZE),
  });

// Gedişlərin sırası: cədvəldəki ən yaxşı gediş, vurmalar, dama olmaq, sonra «tarixçə»
function orderMoves(moves, hist, ttBest) {
  const keys = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    keys[i] = {
      i,
      k: (i === ttBest ? 1e12 : 0) + m.captures.length * 1000 + (m.promotes ? 500 : 0) + hist[m.from * 64 + m.to],
    };
  }
  return keys.sort((a, b) => b.k - a.k);
}

// Normal paylanma (Box–Muller) — zəif botun qiymətləndirmə xətası üçün
function gauss() {
  let u = 0;
  while (!u) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

/**
 * Ən yaxşı gedişi tapır. level — 1…10 (bax: levels.js), 'hint', 'demo' və ya parametr obyekti.
 * Qaytarır: engine.js-dəki gediş obyekti və ya null (gediş yoxdursa).
 */
export function findBestMove(boardIn, side, variantId, level) {
  const v = VARIANTS[variantId] || VARIANTS.russian;
  const cfg = configFor(level);
  const board = boardIn.slice();
  const rootMoves = generateMoves(board, side, v);
  if (!rootMoves.length) return null;
  if (rootMoves.length === 1) return rootMoves[0];

  const T = table();
  // Eyni qayda və eyni axtarış parametrləri ilə əvvəlki gedişlərin nəticələri yenə yararlıdır
  const key = `${v.id}|${cfg.depth}|${cfg.ext}`;
  if (key !== ttKey) {
    ttKey = key;
    ttGen++;
  }
  const gen = ttGen;
  const maxExt = cfg.ext ?? 10;
  const noise = cfg.noise || 0;
  // Ən yaxşıya bu qədər yaxın gedişlərin qiyməti dəqiq hesablanır (xəta ilə seçim üçün)
  const margin = Math.ceil(noise * 3);
  const deadline = Date.now() + cfg.time;
  const hist = new Int32Array(4096);
  let nodes = 0;

  const bumpHistory = (m, depth) => {
    const k = m.from * 64 + m.to;
    hist[k] += depth > 0 ? depth * depth + 1 : 1;
    if (hist[k] > 1e8) for (let j = 0; j < hist.length; j++) hist[j] >>= 1;
  };

  const negamax = (depth, alpha, beta, s, ply, ext, ha, hb) => {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) throw ABORT;
    const moves = generateMoves(board, s, v);
    if (!moves.length) return -WIN + ply;
    const forced = moves[0].captures.length > 0;
    // Dərinlik bitsə də, məcburi vurma zənciri sona qədər izlənir
    if (depth <= 0 && (!forced || ext >= maxExt)) return evaluate(board, s, v);

    const slot = ha & TT_MASK;
    let ttBest = -1;
    if (depth > 0 && T.gen[slot] === gen && T.lock[slot] === hb) {
      ttBest = T.move[slot] - 1;
      if (T.depth[slot] >= depth) {
        let sc = T.score[slot];
        if (sc > MATE) sc -= ply;
        else if (sc < -MATE) sc += ply;
        const f = T.flag[slot];
        if (f === EXACT || (f === LOWER && sc >= beta) || (f === UPPER && sc <= alpha)) return sc;
      }
    }

    const alpha0 = alpha;
    const order = moves.length > 1 ? orderMoves(moves, hist, ttBest) : null;
    let best = -INF;
    let bestIdx = 0;
    for (let j = 0; j < moves.length; j++) {
      const idx = order ? order[j].i : j;
      const m = moves[idx];
      childHash(board, m, ha, hb);
      const ca = HA;
      const cb = HB;
      const u = makeMove(board, m);
      const score = -negamax(depth - 1, -beta, -alpha, -s, ply + 1, depth <= 0 ? ext + 1 : ext, ca, cb);
      unmakeMove(board, m, u);
      if (score > best) {
        best = score;
        bestIdx = idx;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        bumpHistory(m, depth);
        break;
      }
    }

    if (depth > 0 && (T.gen[slot] !== gen || T.lock[slot] !== hb || depth >= T.depth[slot])) {
      T.gen[slot] = gen;
      T.lock[slot] = hb;
      T.depth[slot] = depth;
      T.move[slot] = bestIdx + 1;
      T.flag[slot] = best <= alpha0 ? UPPER : best >= beta ? LOWER : EXACT;
      T.score[slot] = best > MATE ? best + ply : best < -MATE ? best - ply : best;
    }
    return best;
  };

  const [rootA, rootB] = rootHash(board, side, v.id === 'english');
  let scored = rootMoves.map((m) => ({ m, score: 0 }));
  for (let depth = 1; depth <= cfg.depth; depth++) {
    try {
      const results = [];
      let alpha = -INF;
      for (const { m } of scored) {
        childHash(board, m, rootA, rootB);
        const ca = HA;
        const cb = HB;
        const u = makeMove(board, m);
        const lower = alpha === -INF ? -INF : alpha - margin - 1;
        const score = -negamax(depth - 1, -INF, -lower, -side, 1, 0, ca, cb);
        unmakeMove(board, m, u);
        results.push({ m, score });
        if (score > alpha) alpha = score;
      }
      results.sort((a, b) => b.score - a.score);
      scored = results;
      if (Math.abs(scored[0].score) > MATE) break; // məcburi qələbə/məğlubiyyət tapıldı
    } catch (e) {
      if (e !== ABORT) throw e;
      break; // vaxt bitdi — sonuncu tam başa çatmış dərinliyin nəticəsi qalır
    }
  }

  if (noise > 0) {
    // Hər gedişin qiymətinə təsadüfi xəta əlavə olunur: yaxın gedişlər arasında tez-tez,
    // açıq-aşkar pis gedişə isə nadir hallarda «aldanır»
    let pick = scored[0].m;
    let pickVal = -Infinity;
    for (const x of scored) {
      const val = x.score + noise * gauss();
      if (val > pickVal) {
        pickVal = val;
        pick = x.m;
      }
    }
    return pick;
  }
  const top = scored[0].score;
  const pool = scored.filter((x) => x.score >= top);
  return pool[Math.floor(Math.random() * pool.length)].m;
}
