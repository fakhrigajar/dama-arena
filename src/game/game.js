// Oyun vəziyyəti: lövhə + daş identifikatorları (animasiya üçün), növbə, saat, tarixçə, nəticə
import {
  VARIANTS,
  initialBoard,
  generateMoves,
  applyMove,
  moveNotation,
  positionKey,
  countPieces,
  samePath,
  isKing,
  WHITE,
} from './engine.js';
import { DEFAULT_LEVEL, normalizeLevel } from './levels.js';

export const CLOCKS = {
  none: null,
  blitz: { label: '3+2', base: 3 * 60000, inc: 2000 },
  rapid: { label: '5+3', base: 5 * 60000, inc: 3000 },
  classic: { label: '10+5', base: 10 * 60000, inc: 5000 },
};

export const DEFAULT_SETUP = {
  mode: 'ai', // 'ai' (bot) | 'local' (dostla bir ekranda) | 'online'
  variant: 'russian', // 'russian' | 'english'
  side: 'white', // 'white' | 'black' | 'random' — botla oyunda
  level: DEFAULT_LEVEL, // 1…10 (bax: levels.js)
  clock: 'none', // CLOCKS açarı — botla və dostla oyunda
  onlineClock: 'blitz', // onlayn oyun həmişə saatlıdır
};

const MODES = ['ai', 'local', 'online'];
const SIDES = ['white', 'black', 'random'];

// Yadda saxlanmış (bəlkə köhnə versiyadan qalmış) parametrləri qaydaya salır
export function normalizeSetup(setup = {}) {
  const s = { ...DEFAULT_SETUP, ...setup };
  return {
    ...s,
    mode: MODES.includes(s.mode) ? s.mode : DEFAULT_SETUP.mode,
    variant: VARIANTS[s.variant] ? s.variant : DEFAULT_SETUP.variant,
    side: SIDES.includes(s.side) ? s.side : DEFAULT_SETUP.side,
    level: normalizeLevel(s.level),
    clock: s.clock in CLOCKS ? s.clock : DEFAULT_SETUP.clock,
    onlineClock: CLOCKS[s.onlineClock] ? s.onlineClock : DEFAULT_SETUP.onlineClock,
  };
}

// İndekslər: 0 — ağ, 1 — qara
export const si = (side) => (side === WHITE ? 0 : 1);

export function createGame(setupIn, now = Date.now()) {
  const setup = normalizeSetup(setupIn);
  const humanSide =
    setup.side === 'random' ? (Math.random() < 0.5 ? 1 : -1) : setup.side === 'black' ? -1 : 1;
  const v = VARIANTS[setup.variant];
  const board = initialBoard();
  const ids = board.map((p, i) => (p ? i + 1 : 0));
  const turn = v.firstPlayer;
  const clock = CLOCKS[setup.clock];
  return {
    setup,
    humanSide,
    board,
    ids,
    turn,
    legal: generateMoves(board, turn, v),
    moves: [],
    quietPlies: 0,
    reps: { [positionKey(board, turn)]: 1 },
    result: null,
    clocks: clock ? [clock.base, clock.base] : null,
    turnStartedAt: now,
    captured: [0, 0], // hər tərəfin vurduğu daş sayı
    startedAt: now,
  };
}

export function playMove(game, move, now = Date.now()) {
  const v = VARIANTS[game.setup.variant];
  const board = applyMove(game.board, move);
  const ids = game.ids.slice();
  const id = ids[move.from];
  ids[move.from] = 0;
  for (const c of move.captures) ids[c] = 0;
  ids[move.to] = id;

  const k = si(game.turn);
  let clocks = game.clocks;
  let flagged = false;
  if (clocks) {
    const clock = CLOCKS[game.setup.clock];
    clocks = clocks.slice();
    clocks[k] -= now - game.turnStartedAt;
    if (clocks[k] <= 0) flagged = true;
    else clocks[k] += clock.inc;
  }

  const wasMan = !isKing(game.board[move.from]);
  const irreversible = move.captures.length > 0 || wasMan;
  const quietPlies = irreversible ? 0 : game.quietPlies + 1;
  const turn = -game.turn;
  const legal = generateMoves(board, turn, v);
  const key = positionKey(board, turn);
  const reps = irreversible ? {} : { ...game.reps };
  reps[key] = (reps[key] || 0) + 1;

  const captured = game.captured.slice();
  captured[k] += move.captures.length;

  let result = null;
  if (flagged) result = { winner: -game.turn, reason: 'time' };
  else if (!legal.length)
    result = { winner: game.turn, reason: countPieces(board, turn) === 0 ? 'noPieces' : 'blocked' };
  else if (reps[key] >= 3) result = { winner: 0, reason: 'repetition' };
  else if (quietPlies >= v.drawPlies) result = { winner: 0, reason: 'quiet' };

  const record = {
    path: move.path,
    captures: move.captures,
    side: game.turn,
    notation: moveNotation(move),
    promotes: move.promotes,
  };

  return {
    ...game,
    board,
    ids,
    turn,
    legal,
    moves: [...game.moves, record],
    quietPlies,
    reps,
    result,
    clocks,
    turnStartedAt: now,
    captured,
  };
}

export const isAiTurn = (game) => game.setup.mode === 'ai' && !game.result && game.turn !== game.humanSide;

export function remainingTime(game, side, now) {
  if (!game.clocks) return null;
  const base = game.clocks[si(side)];
  if (game.result || side !== game.turn) return base;
  return base - (now - game.turnStartedAt);
}

// Yadda saxlama / bərpa (səhifə yenilənəndə oyun davam etsin)
export function serialize(game, now = Date.now()) {
  let clocks = game.clocks;
  if (clocks && !game.result) {
    clocks = clocks.slice();
    clocks[si(game.turn)] -= now - game.turnStartedAt;
  }
  return {
    v: 1,
    setup: game.setup,
    humanSide: game.humanSide,
    paths: game.moves.map((m) => m.path),
    clocks,
    result: game.result,
  };
}

export function deserialize(data, now = Date.now()) {
  if (!data || data.v !== 1 || !VARIANTS[data.setup?.variant]) return null;
  let g = createGame(data.setup, now);
  g = { ...g, humanSide: data.humanSide === -1 ? -1 : 1 };
  for (const path of data.paths || []) {
    const m = g.legal.find((x) => samePath(x.path, path));
    if (!m) return null;
    g = playMove({ ...g, clocks: null }, m, now);
  }
  return {
    ...g,
    clocks: data.clocks ? data.clocks.slice() : g.clocks,
    turnStartedAt: now,
    result: data.result || g.result,
  };
}

export const REASONS = {
  noPieces: 'Rəqibin bütün daşları vuruldu',
  blocked: 'Rəqibin gediş etməyə yeri qalmadı',
  time: 'Vaxt bitdi',
  resign: 'Rəqib təslim oldu',
  repetition: 'Eyni mövqe üç dəfə təkrarlandı',
  quiet: 'Uzun müddət nə vurma, nə də sadə daş gedişi oldu',
  agreement: 'Razılaşma ilə',
  abandon: 'Rəqib oyunu tərk etdi',
  abort: 'İlk gedişlər edilmədi — oyun ləğv olundu',
};
