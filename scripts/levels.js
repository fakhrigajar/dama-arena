// Bot səviyyələrinin yoxlanması: qonşu səviyyələr bir-birinə qarşı oynayır,
// nəticədən Elo fərqi hesablanır və levels.js-dəki reytinq fərqi ilə müqayisə olunur.
//
//   node scripts/levels.js              — bütün qonşu cütlər, hər cüt üçün 24 oyun
//   node scripts/levels.js 1-7 40       — yalnız 1…7 səviyyələri, hər cüt üçün 40 oyun
//
// Oyunlar paralel axınlarda (worker_threads) aparılır.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

if (isMainThread) {
  const { BOT_LEVELS } = await import('../src/game/levels.js');
  const [range = `1-${BOT_LEVELS.length}`, gamesArg = '24'] = process.argv.slice(2);
  const [lo, hi] = range.split('-').map(Number);
  const games = Number(gamesArg);

  const jobs = [];
  for (let a = lo; a < hi; a++) {
    for (let n = 0; n < games; n++) {
      // Rənglər və qaydalar növbələşir
      jobs.push({ a, b: a + 1, strongWhite: n % 2 === 0, variant: n % 4 < 2 ? 'russian' : 'english' });
    }
  }

  const results = new Map(); // a → { score, n, plies }
  let next = 0;
  let done = 0;
  const threads = Math.max(1, availableParallelism() - 1);
  const t0 = Date.now();
  await new Promise((resolve) => {
    const startWorker = () => {
      if (next >= jobs.length) return;
      const job = jobs[next++];
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: job });
      w.once('message', ({ score, plies }) => {
        const r = results.get(job.a) || { score: 0, n: 0, plies: 0 };
        r.score += score;
        r.n += 1;
        r.plies += plies;
        results.set(job.a, r);
        done++;
        if (done % 10 === 0) process.stdout.write(`\r${done}/${jobs.length} oyun`);
        if (done === jobs.length) resolve();
        startWorker();
      });
    };
    for (let i = 0; i < threads; i++) startWorker();
  });
  process.stdout.write(`\r${jobs.length} oyun, ${((Date.now() - t0) / 1000).toFixed(0)} s\n\n`);

  const elo = (s) => (s <= 0 ? -Infinity : s >= 1 ? Infinity : -400 * Math.log10(1 / s - 1));
  console.log('Cüt        Gözlənilən   Ölçülən   Xal (güclü)');
  for (let a = lo; a < hi; a++) {
    const r = results.get(a);
    const s = r.score / r.n;
    const want = BOT_LEVELS[a].elo - BOT_LEVELS[a - 1].elo;
    const got = elo(s);
    console.log(
      `${String(a + 1).padStart(2)} – ${String(a).padEnd(2)}    +${String(want).padEnd(10)} ${Number.isFinite(got) ? (got >= 0 ? '+' : '') + Math.round(got) : got > 0 ? '+∞' : '−∞'}`.padEnd(32) +
        ` ${(s * 100).toFixed(0)}%  (${r.n} oyun, orta ${Math.round(r.plies / r.n)} yarımgediş)`,
    );
  }
} else {
  const { createGame, playMove } = await import('../src/game/game.js');
  const { findBestMove } = await import('../src/game/ai.js');
  const { samePath } = await import('../src/game/engine.js');
  const { a, b, strongWhite, variant } = workerData;
  let g = createGame({ mode: 'local', variant });
  const strongSide = strongWhite ? 1 : -1;
  while (!g.result && g.moves.length < 300) {
    const level = g.turn === strongSide ? b : a;
    const best = findBestMove(g.board, g.turn, variant, level);
    g = playMove(g, g.legal.find((m) => samePath(m.path, best.path)));
  }
  const w = g.result ? g.result.winner : 0;
  parentPort.postMessage({ score: w === 0 ? 0.5 : w === strongSide ? 1 : 0, plies: g.moves.length });
}
