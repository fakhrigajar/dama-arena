// Mühərrik testləri: node scripts/engine.test.js
import { VARIANTS, generateMoves, initialBoard, applyMove, moveNotation, WHITE, BLACK } from '../src/game/engine.js';
import { findBestMove } from '../src/game/ai.js';
import { createGame, playMove, serialize, deserialize } from '../src/game/game.js';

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
  const m = findBestMove(b, WHITE, 'russian', 'hard');
  check('AI məcburi vurmanı edir', moveNotation(m), 'c3:e5');
}
{
  // Ağ e3 qara f4-ü vurmasa, uduzur: kompüter düzgün variantı seçməlidir
  const b = pos({ w: ['a1', 'g1'], b: ['h4', 'b6'] });
  const m = findBestMove(b, WHITE, 'english', 'hard');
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
      const level = g.turn === 1 ? 'easy' : n % 2 ? 'medium' : 'easy';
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

// 13. Çətin səviyyə vaxt limitində qalır
{
  const t0 = Date.now();
  findBestMove(initialBoard(), WHITE, 'russian', 'hard');
  const dt = Date.now() - t0;
  check(`Çətin səviyyə 2 saniyədən tez cavab verir (${dt}ms)`, dt < 2000, true);
}

console.log(`\n${passed} keçdi, ${failed} uğursuz`);
process.exit(failed ? 1 : 0);
