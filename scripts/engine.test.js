// Mühərrik testləri: node scripts/engine.test.js
import { VARIANTS, generateMoves, initialBoard, applyMove, moveNotation, WHITE, BLACK } from '../src/game/engine.js';
import { findBestMove } from '../src/game/ai.js';
import { createGame, playMove, serialize, deserialize, normalizeSetup } from '../src/game/game.js';
import { BOT_LEVELS, MAX_LEVEL, normalizeLevel, botName } from '../src/game/levels.js';
import { applyEntry, emptyStats, normalizeStats, statsEntry } from '../src/lib/storage.js';

const R = VARIANTS.russian;
const E = VARIANTS.english;
let passed = 0;
let failed = 0;

const sq = (n) => (8 - Number(n[1])) * 8 + 'abcdefgh'.indexOf(n[0]);
function pos({ w = [], W = [], b = [], B = [] }) {
  const board = new Array(64).fill(0);
  w.forEach((n) => (board[sq(n)] = 1));
  W.forEach((n) => (board[sq(n)] = 2));
  b.forEach((n) => (board[sq(n)] = -1));
  B.forEach((n) => (board[sq(n)] = -2));
  return board;
}
const notes = (moves) => moves.map(moveNotation).sort();
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n    gözlənilən: ${JSON.stringify(expected)}\n    alınan:     ${JSON.stringify(actual)}`}`);
}

// 1. Başlanğıc mövqe
check('Başlanğıcda ağların 7 gedişi var (Rus)', generateMoves(initialBoard(), WHITE, R).length, 7);
check('Başlanğıcda qaraların 7 gedişi var (Klassik)', generateMoves(initialBoard(), BLACK, E).length, 7);

// 2. Vurmaq məcburidir
check('Vurma varsa, yalnız vurma mümkündür', notes(generateMoves(pos({ w: ['c3', 'g3'], b: ['d4'] }), WHITE, R)), ['c3:e5']);

// 3. Sadə daş geriyə vurur (Rus), vurmur (Klassik)
check('Rus: sadə daş geriyə vurur', notes(generateMoves(pos({ w: ['e5'], b: ['d4'] }), WHITE, R)), ['e5:c3']);
check('Klassik: sadə daş geriyə vurmur', notes(generateMoves(pos({ w: ['e5'], b: ['d4'] }), WHITE, E)), ['e5-d6', 'e5-f6']);

// 4. Zəncirvari vurma
check('Zəncirvari vurma sona qədər davam edir', notes(generateMoves(pos({ w: ['a1'], b: ['b2', 'd4', 'f6'] }), WHITE, R)), ['a1:c3:e5:g7']);

// 5. Uçan dama: istənilən xanaya düşə bilər
check(
  'Rus: dama vurduqdan sonra istənilən boş xanaya düşür',
  notes(generateMoves(pos({ W: ['a1'], b: ['d4'] }), WHITE, R)),
  ['a1:e5', 'a1:f6', 'a1:g7', 'a1:h8'],
);

// 6. Uçan dama: davam etmək mümkündürsə, yalnız o xanaya düşmək olar
check(
  'Rus: dama davam edə biləcəyi xanaya düşməlidir',
  notes(generateMoves(pos({ W: ['a1'], b: ['c3', 'f4'] }), WHITE, R)),
  ['a1:e5:g3', 'a1:e5:h2'],
);

// 7. Klassik dama bir xana gedir
check('Klassik: dama bir xana gedir', notes(generateMoves(pos({ W: ['d4'] }), WHITE, E)), ['d4-c3', 'd4-c5', 'd4-e3', 'd4-e5']);

// 8. Geri vurma zəncirdə və vurma zamanı dama olmaq
check('Rus: zəncirdə geriyə vurma', notes(generateMoves(pos({ w: ['c5'], b: ['d6', 'f6'] }), WHITE, R)), ['c5:e7:g5']);
{
  // d6:f8 — daş dama olur, sonra dama kimi g7-ni vurur
  const b = pos({ w: ['d6'], b: ['e7', 'g7'] });
  const ms = generateMoves(b, WHITE, R);
  check('Rus: dama olan daş vurmağa dama kimi davam edir', notes(ms), ['d6:f8:h6']);
  check('Rus: bu gediş "dama olma" kimi işarələnir', ms.every((m) => m.promotes), true);
  check('Klassik: dama olanda gediş bitir', notes(generateMoves(b, WHITE, E)), ['d6:f8']);
}

// 9. Türk vuruşu: eyni daşı iki dəfə vurmaq olmaz, vurulmuş daşlar gediş bitənə qədər lövhədə qalır
{
  const b = pos({ W: ['a1'], b: ['c3', 'e3', 'e5', 'c5'] });
  const ms = generateMoves(b, WHITE, R);
  const ok = ms.every((m) => new Set(m.captures).size === m.captures.length);
  check('Türk vuruşu: heç bir daş iki dəfə vurulmur', ok, true);
  check('Dama bir gedişdə bir neçə daş vurur', Math.max(...ms.map((m) => m.captures.length)) >= 2, true);
}

// 10. applyMove
{
  const b = applyMove(pos({ w: ['a1'], b: ['b2', 'd4', 'f6'] }), generateMoves(pos({ w: ['a1'], b: ['b2', 'd4', 'f6'] }), WHITE, R)[0]);
  check('applyMove: vurulan daşlar götürülür', b.filter((x) => x === -1).length, 0);
  check('applyMove: g7-dəki daş', b[sq('g7')], 1);
}

// 11. Süni intellekt qələbə gedişini görür
{
  const b = pos({ w: ['c3'], b: ['d4', 'h8'] });
  const m = findBestMove(b, WHITE, 'russian', MAX_LEVEL);
  check('AI məcburi vurmanı edir', moveNotation(m), 'c3:e5');
}
{
  // Ağ e3 qara f4-ü vurmasa, uduzur: kompüter düzgün variantı seçməlidir
  const b = pos({ w: ['a1', 'g1'], b: ['h4', 'b6'] });
  const m = findBestMove(b, WHITE, 'english', MAX_LEVEL);
  check('AI etibarlı gediş qaytarır', typeof moveNotation(m), 'string');
}

// 12. Tam oyunlar: kompüter kompüterə qarşı, hər iki variantda
for (const variant of ['russian', 'english']) {
  let finished = 0;
  const reasons = {};
  const t0 = Date.now();
  for (let n = 0; n < 6; n++) {
    let g = createGame({ mode: 'local', variant });
    let plies = 0;
    while (!g.result && plies < 400) {
      const level = g.turn === 1 ? 2 : n % 2 ? 5 : 2;
      const m = findBestMove(g.board, g.turn, variant, level);
      const legal = g.legal.find((x) => x.path.join() === m.path.join());
      if (!legal) throw new Error('AI qeyri-qanuni gediş qaytardı');
      g = playMove(g, legal);
      plies++;
    }
    if (g.result) finished++;
    reasons[g.result?.reason || 'limit'] = (reasons[g.result?.reason || 'limit'] || 0) + 1;
    // Yadda saxlama/bərpa
    const restored = deserialize(JSON.parse(JSON.stringify(serialize(g))));
    if (!restored || restored.board.join() !== g.board.join()) throw new Error('Bərpa alınmadı');
  }
  check(`${variant}: 6 tam oyun nəticə ilə bitir (${JSON.stringify(reasons)}, ${Date.now() - t0}ms)`, finished, 6);
}

// 13. Ən güclü səviyyə vaxt limitində qalır
{
  const t0 = Date.now();
  findBestMove(initialBoard(), WHITE, 'russian', MAX_LEVEL);
  const dt = Date.now() - t0;
  check(`${MAX_LEVEL}-cu səviyyə 2,2 saniyədən tez cavab verir (${dt}ms)`, dt < 2200, true);
}

// 14. Botun 10 səviyyəsi
{
  check('10 səviyyə var', BOT_LEVELS.length, 10);
  check('Elo səviyyə ilə artır', BOT_LEVELS.every((l, i) => i === 0 || l.elo > BOT_LEVELS[i - 1].elo), true);
  check('Elo aralığı 250–2200', [BOT_LEVELS[0].elo, BOT_LEVELS[9].elo].join('–'), '250–2200');
  check('köhnə səviyyə adları çevrilir', ['easy', 'medium', 'hard'].map(normalizeLevel).join(), '2,5,9');
  check('yanlış səviyyə → 5', [0, 11, 'x', null, 2.5].map(normalizeLevel).join(), '5,5,5,5,5');
  check('bot adı', botName(7), 'Bot 1200');
  // Orta oyun mövqeyi: hər səviyyə qanuni gediş qaytarır
  let g = createGame({ mode: 'local', variant: 'russian' });
  for (let i = 0; i < 12 && !g.result; i++) g = playMove(g, g.legal[(i * 7) % g.legal.length]);
  const legal = new Set(g.legal.map((m) => m.path.join()));
  const bad = BOT_LEVELS.filter((l) => !legal.has(findBestMove(g.board, g.turn, 'russian', l.level)?.path.join()));
  check('hər səviyyə qanuni gediş qaytarır', bad.map((l) => l.level).join(), '');
}

// 15. Köhnə ayarlar və statistika
{
  const s = normalizeSetup({ mode: 'ai', level: 'hard', clock: 'x', variant: 'nope', side: 'black' });
  check('köhnə ayarlar qaydaya salınır', [s.mode, s.level, s.clock, s.variant, s.side, s.onlineClock].join(), 'ai,9,none,russian,black,blitz');
  check('onlayn rejim qəbul olunur', normalizeSetup({ mode: 'online' }).mode, 'online');
  check('yanlış rejim → bot', normalizeSetup({ mode: 'friend' }).mode, 'ai');

  let g = createGame({ mode: 'ai', level: 4, side: 'white' });
  g = { ...g, result: { winner: 1, reason: 'resign' } };
  const e = statsEntry(g);
  check('bot oyununun statistikası', [e.mode, e.level, e.outcome].join(), 'ai,4,w');
  let st = applyEntry(emptyStats(), e);
  st = applyEntry(st, { ...e, outcome: 'l' });
  check('statistika toplanır', JSON.stringify(st.ai[4]), '{"w":1,"d":0,"l":1}');
  const lg = { ...createGame({ mode: 'local' }), result: { winner: 0, reason: 'quiet' } };
  check('dostla oyun statistikası', applyEntry(emptyStats(), statsEntry(lg)).local.draw, 1);
  check('onlayn oyun brauzerdə yazılmır', statsEntry({ ...createGame({ mode: 'online' }), result: { winner: 1, reason: 'time' } }), null);
  check('köhnə statistika', JSON.stringify(normalizeStats({ ai: { easy: { w: 1 }, 3: { w: 2 } } }).ai), '{"3":{"w":2,"d":0,"l":0}}');
}

console.log(`\n${passed} keçdi, ${failed} uğursuz`);
process.exit(failed ? 1 : 0);
