// Server testləri: node scripts/server.test.js
// Müvəqqəti qovluqda server qaldırılır, iki istifadəçi real HTTP və WebSocket ilə oynayır.
// Əvvəl hesablar və mağaza açıq olan rejim, sonda isə bağlı olan (qonaq) rejim yoxlanılır.
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../server/index.js';
import { createGame, playMove } from '../src/game/game.js';
import { samePath } from '../src/game/engine.js';

let passed = 0;
let failed = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n    gözlənilən: ${JSON.stringify(expected)}\n    alınan:     ${JSON.stringify(actual)}`}`);
}

const dir = mkdtempSync(join(tmpdir(), 'dama-arena-test-'));
// Testdə vaxtlar qısadır: ilk gediş 600 ms, bağlantı itəndə 600 ms, «sürətli» saat 700 ms
const OPTIONS = {
  firstMoveMs: 600,
  abandonMs: 600,
  clocks: { blitz: { base: 180000, inc: 2000 }, rapid: { base: 300000, inc: 3000 }, bullet: { base: 700, inc: 0 } },
};
const WITH_ACCOUNTS = { accounts: true, store: true };
let server = await startServer({ dataDir: dir, online: OPTIONS, features: WITH_ACCOUNTS });
let base = `http://localhost:${server.port}`;

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}
const balance = async (token) => (await call('GET', '/api/me', null, token)).data.user.balance;

class Client {
  constructor(token) {
    this.token = token;
    this.inbox = [];
    this.waiters = [];
    this.game = null;
  }
  async open() {
    this.ws = new WebSocket(`ws://localhost:${server.port}/ws`);
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'game') this.game = m.game;
      const w = this.waiters.find((x) => x.pred(m));
      if (w) {
        this.waiters.splice(this.waiters.indexOf(w), 1);
        w.resolve(m);
      } else this.inbox.push(m);
    };
    await new Promise((r) => (this.ws.onopen = r));
    this.send({ t: 'hello', token: this.token });
    this.user = (await this.wait((m) => m.t === 'welcome')).user;
    await this.wait((m) => m.t === 'game');
  }
  send(m) {
    this.ws.send(JSON.stringify(m));
  }
  // Şərtə uyğun növbəti mesaj (əvvəl gəlib oxunmamışlar da daxil)
  wait(pred, ms = 3000) {
    const i = this.inbox.findIndex(pred);
    if (i >= 0) return Promise.resolve(this.inbox.splice(i, 1)[0]);
    return new Promise((resolve, reject) => {
      const w = { pred, resolve };
      this.waiters.push(w);
      setTimeout(() => {
        if (this.waiters.includes(w)) reject(new Error('Mesaj gəlmədi'));
      }, ms);
    });
  }
  // Yeni ssenaridən əvvəl köhnə (oxunmamış) mesajlar atılır
  fresh() {
    this.inbox.length = 0;
  }
  waitGame(pred, ms) {
    return this.wait((m) => m.t === 'game' && m.game && pred(m.game), ms).then((m) => m.game);
  }
  close() {
    this.ws.close();
  }
}

// Serverin oyununu yerli mühərriklə izləyirik — qanuni gedişləri tapmaq üçün
const mirror = (g) => {
  let game = createGame({ mode: 'local', variant: g.variant });
  for (const p of g.paths) game = playMove(game, game.legal.find((m) => samePath(m.path, p)));
  return game;
};

async function playPlies(players, n) {
  for (let k = 0; k < n; k++) {
    const g = players[0].game;
    const local = mirror(g);
    const mover = players.find((c) => c.game.you === local.turn);
    const other = players.find((c) => c !== mover);
    const ply = g.paths.length;
    mover.send({ t: 'move', gameId: g.id, ply, path: local.legal[0].path });
    await Promise.all([mover.waitGame((x) => x.paths.length === ply + 1), other.waitGame((x) => x.paths.length === ply + 1)]);
  }
}

try {
  // ——— Hesablar ———
  const a = await call('POST', '/api/register', { username: 'Aysel', password: 'gizli123' });
  const b = await call('POST', '/api/register', { username: 'Bəhruz', password: 'parol456' });
  check('Qeydiyyat: hədiyyə 100 jeton', [a.data.user.balance, a.data.gift, b.data.user.balance], [100, 100, 100]);
  check('Eyni ad ikinci dəfə tutulmur', (await call('POST', '/api/register', { username: 'aysel', password: 'basqa123' })).status, 409);
  check('Qısa parol qəbul olunmur', (await call('POST', '/api/register', { username: 'Cavid', password: '123' })).status, 400);
  check('Yanlış parol', (await call('POST', '/api/login', { username: 'Aysel', password: 'yanlis1' })).status, 401);
  const relog = await call('POST', '/api/login', { username: 'AYSEL', password: 'gizli123' });
  check('Giriş (ad böyük-kiçik hərfə həssas deyil), hədiyyə təkrarlanmır', [relog.status, relog.data.user.balance, relog.data.gift], [200, 100, undefined]);
  check('Tokensiz /api/me — 401', (await call('GET', '/api/me')).status, 401);
  const A = a.data.token;
  const B = b.data.token;

  // ——— Statistika və mağaza ———
  const entry = { id: 'g1', mode: 'ai', level: 3, outcome: 'w' };
  await call('POST', '/api/stats', entry, A);
  const st = (await call('POST', '/api/stats', entry, A)).data.stats;
  check('Bot nəticəsi bir dəfə yazılır', st.ai[3], { w: 1, d: 0, l: 0 });
  check('Səhv səviyyə qəbul olunmur', (await call('POST', '/api/stats', { id: 'g2', mode: 'ai', level: 11, outcome: 'w' }, A)).status, 400);
  const buy = await call('POST', '/api/purchase', { packId: 'p50' }, B);
  check('Mağaza: +50 jeton', buy.data.user.balance, 150);

  // ——— Onlayn: rəqib axtarışı ———
  const ca = new Client(A);
  const cb = new Client(B);
  await ca.open();
  await cb.open();
  ca.send({ t: 'seek', variant: 'russian', clock: 'blitz' });
  check('Axtarış başladı', (await ca.wait((m) => m.t === 'lobby' && m.lobby.status === 'seeking')).lobby.clock, 'blitz');
  cb.send({ t: 'seek', variant: 'russian', clock: 'blitz' });
  const [ga, gb] = await Promise.all([ca.waitGame((g) => g.paths.length === 0), cb.waitGame((g) => g.paths.length === 0)]);
  check('Oyun başladı, tərəflər fərqlidir', [ga.id === gb.id, ga.you + gb.you], [true, 0]);
  check('Hər oyunçudan 10 jeton', [await balance(A), await balance(B)], [90, 140]);

  const white = ga.you === 1 ? ca : cb;
  const black = white === ca ? cb : ca;
  black.send({ t: 'move', gameId: ga.id, ply: 0, path: [21, 28] });
  check('Növbəsi olmayanın gedişi qəbul olunmur', (await black.wait((m) => m.t === 'game' && m.rejected)).game.paths.length, 0);
  white.send({ t: 'move', gameId: ga.id, ply: 0, path: [40, 24] });
  check('Qanunsuz gediş qəbul olunmur', (await white.wait((m) => m.t === 'game' && m.rejected)).game.paths.length, 0);

  await playPlies([ca, cb], 4);
  check('Saat ilk iki gedişdən sonra işləyir', white.game.running !== 0 || black.game.running !== 0, true);

  // Heç-heçə təklifi və imtina
  const gid = ca.game.id;
  white.send({ t: 'draw', gameId: gid });
  check('Rəqib heç-heçə təklifini görür', (await black.waitGame((g) => g.drawOffer !== null)).drawOffer, 1);
  black.send({ t: 'drawDecline', gameId: gid });
  check('Təklif rədd edildi', (await white.waitGame((g) => g.drawOffer === null)).drawOffer, null);

  // Təslim
  black.send({ t: 'resign', gameId: gid });
  const res = await white.waitGame((g) => !!g.result);
  check('Qaralar təslim oldu — ağlar qalib', res.result, { winner: 1, reason: 'resign' });
  const whiteToken = white === ca ? A : B;
  const blackToken = white === ca ? B : A;
  const wBal = await balance(whiteToken);
  const bBal = await balance(blackToken);
  check('Qalib ortadakı 20 jetonu aldı', [wBal, bBal], white === ca ? [110, 140] : [160, 90]);
  const me = (await call('GET', '/api/me', null, whiteToken)).data.user;
  check('Onlayn statistika', me.stats.online, { w: 1, d: 0, l: 0 });

  // Revanş: rənglər dəyişir
  white.send({ t: 'rematch', gameId: gid });
  check('Revanş təklifi', (await black.waitGame((g) => g.rematch !== null)).rematch, 1);
  black.send({ t: 'rematch', gameId: gid });
  const re = await white.waitGame((g) => g.id !== gid);
  check('Revanş başladı, rənglər dəyişdi', re.you, -1);
  check('Revanşda yenə 10 jeton', [await balance(whiteToken), await balance(blackToken)], [wBal - 10, bBal - 10]);

  // Heç kim gediş etmir → oyun ləğv olunur, jetonlar qaytarılır
  const ab = await white.waitGame((g) => g.id === re.id && !!g.result, 3000);
  check('İlk gediş edilmədi — ləğv', ab.result, { winner: 0, reason: 'abort' });
  check('Ləğvdə jetonlar qaytarıldı', [await balance(whiteToken), await balance(blackToken)], [wBal, bBal]);

  // ——— Dəvət linki + razılaşma ilə heç-heçə ———
  ca.fresh();
  cb.fresh();
  ca.send({ t: 'invite', variant: 'english', clock: 'rapid' });
  const code = (await ca.wait((m) => m.t === 'lobby' && m.lobby.status === 'inviting')).lobby.code;
  check('Dəvət kodu 6 simvol', code.length, 6);
  cb.send({ t: 'join', code: code.toLowerCase() });
  const inv = await cb.waitGame((g) => g.variant === 'english' && g.paths.length === 0 && !g.result);
  await ca.waitGame((g) => g.id === inv.id);
  await playPlies([ca, cb], 2);
  const [aBefore, bBefore] = [await balance(A), await balance(B)];
  ca.send({ t: 'draw', gameId: inv.id });
  await cb.waitGame((g) => g.id === inv.id && g.drawOffer !== null);
  cb.send({ t: 'draw', gameId: inv.id });
  check('Razılaşma ilə heç-heçə', (await ca.waitGame((g) => g.id === inv.id && !!g.result)).result, { winner: 0, reason: 'agreement' });
  check('Heç-heçədə hər kəsə 10 jeton qaytarıldı', [await balance(A), await balance(B)], [aBefore + 10, bBefore + 10]);
  cb.send({ t: 'join', code });
  check('İstifadə olunmuş dəvət', (await cb.wait((m) => m.t === 'error')).message.startsWith('Dəvət tapılmadı'), true);

  // ——— Bağlantı kəsildi → tərk etmə ———
  ca.fresh();
  cb.fresh();
  ca.send({ t: 'invite', variant: 'russian', clock: 'blitz' });
  const code2 = (await ca.wait((m) => m.t === 'lobby' && m.lobby.status === 'inviting')).lobby.code;
  cb.send({ t: 'join', code: code2 });
  const g3 = await ca.waitGame((g) => g.paths.length === 0 && !g.result);
  await playPlies([ca, cb], 2);
  const [a3, b3] = [await balance(A), await balance(B)];
  cb.close();
  check('Rəqibin bağlantısı kəsildi', (await ca.waitGame((g) => g.id === g3.id && g.opponentAway !== null)).players[g3.you === 1 ? -1 : 1].online, false);
  const ab3 = await ca.waitGame((g) => g.id === g3.id && !!g.result, 3000);
  check('Qayıtmayan oyunçu uduzur', ab3.result, { winner: g3.you, reason: 'abandon' });
  check('Tərk edən 10 itirdi, qalib 20 aldı', [await balance(A), await balance(B)], [a3 + 20, b3]);

  // ——— Vaxt bitdi ———
  const cb2 = new Client(B);
  await cb2.open();
  ca.fresh();
  cb2.fresh();
  ca.send({ t: 'seek', variant: 'russian', clock: 'bullet' });
  await ca.wait((m) => m.t === 'lobby' && m.lobby.status === 'seeking');
  cb2.send({ t: 'seek', variant: 'russian', clock: 'bullet' });
  const g4 = await ca.waitGame((g) => g.clock === 'bullet' && g.paths.length === 0);
  await cb2.waitGame((g) => g.id === g4.id);
  await playPlies([ca, cb2], 2);
  check('Növbəsi olanın vaxtı bitdi — uduzdu', (await ca.waitGame((g) => g.id === g4.id && !!g.result, 3000)).result, { winner: -1, reason: 'time' });

  // ——— Jeton çatmır ———
  ca.fresh();
  server.accounts.credit(server.accounts.get(relog.data.user.id).id, -(await balance(A)) + 5, 'test', 'test');
  ca.send({ t: 'seek', variant: 'russian', clock: 'blitz' });
  check('Jetonu çatmayan axtara bilmir', (await ca.wait((m) => m.t === 'error')).message, 'Onlayn oyun üçün 10 jeton lazımdır.');

  // ——— Server yenidən başladı: hesablar qalır, yarımçıq oyunun jetonları qaytarılır ———
  server.accounts.credit(relog.data.user.id, 95, 'test', 'test');
  ca.fresh();
  cb2.fresh();
  ca.send({ t: 'seek', variant: 'english', clock: 'blitz' });
  await ca.wait((m) => m.t === 'lobby' && m.lobby.status === 'seeking');
  cb2.send({ t: 'seek', variant: 'english', clock: 'blitz' });
  await ca.waitGame((g) => g.variant === 'english' && g.paths.length === 0 && !g.result);
  const [a5, b5] = [await balance(A), await balance(B)];
  ca.close();
  cb2.close();
  await server.close();
  server = await startServer({ dataDir: dir, online: OPTIONS, features: WITH_ACCOUNTS });
  base = `http://localhost:${server.port}`;
  check('Yenidən başladıqdan sonra sessiya keçərlidir', (await call('GET', '/api/me', null, A)).status, 200);
  check('Yarımçıq oyunun jetonları qaytarıldı', [await balance(A), await balance(B)], [a5 + 10, b5 + 10]);
  const relogin = await call('POST', '/api/login', { username: 'Bəhruz', password: 'parol456' });
  check('Parol bazada saxlanılıb', relogin.status, 200);
  await call('POST', '/api/logout', null, A);
  check('Çıxışdan sonra token keçərsizdir', (await call('GET', '/api/me', null, A)).status, 401);

  // ——— Giriş və mağaza bağlıdır (src/config.js): onlayn oyun qonaq kimi, jetonsuz ———
  await server.close();
  server = await startServer({ dataDir: dir, online: OPTIONS, features: { accounts: false, store: false } });
  base = `http://localhost:${server.port}`;
  const B2 = relogin.data.token;
  check(
    'Bağlı rejim: qeydiyyat, giriş, hesab və mağaza 403 qaytarır',
    [
      (await call('POST', '/api/register', { username: 'Cavid', password: 'gizli123' })).status,
      (await call('POST', '/api/login', { username: 'Bəhruz', password: 'parol456' })).status,
      (await call('GET', '/api/me', null, B2)).status,
      (await call('POST', '/api/purchase', { packId: 'p50' }, B2)).status,
    ],
    [403, 403, 403, 403],
  );

  const qbToken = randomBytes(24).toString('hex');
  const qa = new Client(randomBytes(24).toString('hex'));
  const qb = new Client(qbToken);
  await qa.open();
  await qb.open();
  check('Qonaq adı', [qa.user.guest, /^Qonaq \d{4}$/.test(qa.user.username)], [true, true]);
  qa.send({ t: 'seek', variant: 'russian', clock: 'blitz' });
  await qa.wait((m) => m.t === 'lobby' && m.lobby.status === 'seeking');
  qb.send({ t: 'seek', variant: 'russian', clock: 'blitz' });
  const q1 = await qa.waitGame((g) => g.paths.length === 0 && !g.result);
  await qb.waitGame((g) => g.id === q1.id);
  check('Qonaqların oyunu jetonsuz başladı', [q1.stake, q1.pot], [0, null]);
  check('Oyunçular qonaq adı ilə görünür', Object.values(q1.players).map((p) => /^Qonaq \d{4}$/.test(p.username)), [true, true]);

  await playPlies([qa, qb], 2);
  qb.close();
  await qa.waitGame((g) => g.id === q1.id && g.opponentAway !== null);
  const qb2 = new Client(qbToken);
  await qb2.open();
  check('Eyni açarla qayıdan qonaq oyuna davam edir', [qb2.game?.id === q1.id, qb2.game?.paths.length], [true, 2]);
  qa.fresh();
  qb2.send({ t: 'resign', gameId: q1.id });
  check('Qonaq təslim oldu', (await qa.waitGame((g) => g.id === q1.id && !!g.result)).result, { winner: q1.you, reason: 'resign' });

  qa.send({ t: 'rematch', gameId: q1.id });
  await qb2.waitGame((g) => g.id === q1.id && g.rematch !== null);
  qb2.send({ t: 'rematch', gameId: q1.id });
  const q2 = await qa.waitGame((g) => g.id !== q1.id);
  check('Revanş jeton yoxlanmadan başladı, rənglər dəyişdi', [q2.you, q2.stake], [-q1.you, 0]);
  await qa.waitGame((g) => g.id === q2.id && !!g.result, 3000);

  qa.fresh();
  qb2.fresh();
  qa.send({ t: 'invite', variant: 'english', clock: 'rapid' });
  const qcode = (await qa.wait((m) => m.t === 'lobby' && m.lobby.status === 'inviting')).lobby.code;
  qb2.send({ t: 'join', code: qcode });
  const q3 = await qb2.waitGame((g) => g.variant === 'english' && !g.result);
  check('Qonaq dəvət linki ilə qoşuldu', [q3.stake, q3.pot], [0, null]);

  const bad = new WebSocket(`ws://localhost:${server.port}/ws`);
  const badReply = new Promise((r) => (bad.onmessage = (e) => r(JSON.parse(e.data))));
  await new Promise((r) => (bad.onopen = r));
  bad.send(JSON.stringify({ t: 'hello', token: 'qisa' }));
  check('Yanlış qonaq açarı qəbul olunmur', (await badReply).t, 'auth');
  qa.close();
  qb2.close();
} catch (e) {
  failed++;
  console.log(`✗ ${e.stack}`);
} finally {
  await server.close();
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${passed} keçdi, ${failed} uğursuz`);
process.exit(failed ? 1 : 0);
