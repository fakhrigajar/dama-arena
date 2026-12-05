// Onlayn oyun: WebSocket bağlantıları, rəqib axtarışı, dəvət linki, oyun otaqları.
// Gedişlər serverdə brauzerdəki eyni mühərriklə (src/game) yoxlanılır, saat serverdə işləyir.
//
// Brauzer → server: hello, seek, invite, join, cancel, move, resign, draw, drawDecline,
//                   rematch, rematchDecline, leave
// Server → brauzer: welcome, auth, user, lobby, game, error
import { randomInt, randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { VARIANTS, samePath } from '../src/game/engine.js';
import { CLOCKS, createGame, playMove, si } from '../src/game/game.js';
import { STAKE, POT } from '../src/lib/economy.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // qarışdırıla bilən simvollar (0/O, 1/I) yoxdur
const INVITE_TTL = 30 * 60 * 1000;
const PING_MS = 25000;

/**
 * firstMoveMs — ilk iki gediş bu müddətdə edilməsə, oyun ləğv olunur (jetonlar qaytarılır);
 * abandonMs — bağlantısı kəsilən oyunçu bu müddətdə qayıtmasa, uduzur;
 * finishedMs — bitmiş oyun (revanş üçün) bu qədər yaddaşda qalır;
 * clocks — vaxt nəzarətləri (testlərdə qısa saat üçün dəyişdirilir);
 * guests — hesablar bağlı olanda (src/config.js) oyunçular qonaqdır: jeton və serverdə statistika yoxdur.
 */
export function createOnline({ accounts, guests = null, firstMoveMs = 30000, abandonMs = 60000, finishedMs = 10 * 60000, clocks = CLOCKS }) {
  const coins = !guests;
  const people = guests || accounts;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 });
  const sockets = new Map(); // userId → Set<ws>
  const seeks = []; // { userId, variant, clock, at }
  const invites = new Map(); // code → { code, userId, variant, clock, at }
  const rooms = new Map(); // gameId → otaq
  const roomOf = new Map(); // userId → gameId (aktiv və ya yenicə bitmiş oyun)

  // ——— Göndərmə ———
  const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
  const toUser = (userId, msg) => {
    for (const ws of sockets.get(userId) || []) send(ws, msg);
  };
  const isOnline = (userId) => (sockets.get(userId)?.size || 0) > 0;
  const fail = (userId, message) => toUser(userId, { t: 'error', message });
  const pushUser = (userId) => {
    if (!coins) return; // qonağın balansı yoxdur
    const u = accounts.get(userId);
    if (u) toUser(userId, { t: 'user', user: accounts.publicUser(u) });
  };

  // ——— Lobbi: axtarış və dəvətlər ———
  function lobbyOf(userId) {
    const s = seeks.find((x) => x.userId === userId);
    if (s) return { status: 'seeking', variant: s.variant, clock: s.clock, since: s.at };
    for (const inv of invites.values()) {
      if (inv.userId === userId) return { status: 'inviting', code: inv.code, variant: inv.variant, clock: inv.clock, since: inv.at };
    }
    return { status: 'idle' };
  }
  const sendLobby = (userId) => toUser(userId, { t: 'lobby', lobby: lobbyOf(userId) });

  function dropLobby(userId) {
    for (let i = seeks.length - 1; i >= 0; i--) if (seeks[i].userId === userId) seeks.splice(i, 1);
    for (const [code, inv] of invites) if (inv.userId === userId) invites.delete(code);
  }

  // ——— Otaqlar ———
  const sideIn = (room, userId) => (room.players[1] === userId ? 1 : -1);
  const activeRoom = (userId) => {
    const room = rooms.get(roomOf.get(userId));
    return room && !room.result ? room : null;
  };

  function publicState(room, userId) {
    const now = Date.now();
    const you = sideIn(room, userId);
    const ply = room.game.moves.length;
    const times = room.clocks.slice();
    let running = 0;
    // Saat ilk iki gedişdən sonra işə düşür
    if (!room.result && ply >= 2) {
      running = room.game.turn;
      times[si(running)] = Math.max(0, times[si(running)] - (now - room.turnStartedAt));
    }
    const player = (side) => ({ username: people.get(room.players[side])?.username || '—', online: isOnline(room.players[side]) });
    const away = room.away[-you];
    return {
      id: room.id,
      variant: room.variant,
      clock: room.clock,
      you,
      players: { 1: player(1), '-1': player(-1) },
      paths: room.game.moves.map((m) => m.path),
      clocks: times,
      running,
      firstMove: !room.result && ply < 2 ? { side: room.game.turn, ms: Math.max(0, firstMoveMs - (now - room.turnStartedAt)) } : null,
      opponentAway: !room.result && away ? Math.max(0, abandonMs - (now - away)) : null,
      result: room.result,
      stake: coins ? STAKE : 0,
      pot: coins ? POT : null,
      drawOffer: room.result ? null : room.drawOffer,
      rematch: room.result ? room.rematch : null,
      opponentLeft: !!room.result && room.left[-you],
    };
  }

  function broadcast(room, extra = {}) {
    for (const side of [1, -1]) {
      const userId = room.players[side];
      if (roomOf.get(userId) === room.id) toUser(userId, { t: 'game', game: publicState(room, userId), ...extra });
    }
  }

  function startGame(whiteId, blackId, { variant, clock }) {
    const id = randomUUID();
    if (coins) {
      const charge = accounts.chargeStakes(id, [whiteId, blackId], STAKE);
      if (!charge.ok) return charge;
    }
    for (const userId of [whiteId, blackId]) {
      dropLobby(userId);
      detach(userId);
    }
    const now = Date.now();
    const base = clocks[clock].base;
    const room = {
      id,
      variant,
      clock,
      players: { 1: whiteId, [-1]: blackId },
      // Saat mühərrikdən ayrı, burada idarə olunur
      game: createGame({ mode: 'online', variant, clock: 'none' }, now),
      clocks: [base, base],
      turnStartedAt: now,
      result: null,
      drawOffer: null,
      drawOfferPly: { 1: -1, [-1]: -1 },
      rematch: null,
      left: { 1: false, [-1]: false },
      away: { 1: null, [-1]: null }, // bağlantının kəsildiyi an
      timers: {},
    };
    rooms.set(id, room);
    roomOf.set(whiteId, id);
    roomOf.set(blackId, id);
    for (const side of [1, -1]) if (!isOnline(room.players[side])) markAway(room, side);
    schedule(room);
    broadcast(room);
    for (const userId of [whiteId, blackId]) {
      sendLobby(userId);
      pushUser(userId);
    }
    return { ok: true, room };
  }

  // Bitmiş oyundan ayrılır (yeni oyuna başlayanda) — rəqibin revanş təklifi artıq keçərli deyil
  function detach(userId) {
    const room = rooms.get(roomOf.get(userId));
    if (!room || !room.result) return;
    roomOf.delete(userId);
    room.left[sideIn(room, userId)] = true;
    room.rematch = null;
    if (room.left[1] && room.left[-1]) closeRoom(room);
    else broadcast(room);
  }

  function closeRoom(room) {
    for (const key of Object.keys(room.timers)) clearTimeout(room.timers[key]);
    rooms.delete(room.id);
    for (const side of [1, -1]) {
      const userId = room.players[side];
      if (roomOf.get(userId) === room.id) {
        roomOf.delete(userId);
        toUser(userId, { t: 'game', game: null });
      }
    }
  }

  // ——— Saat və taymerlər ———
  function schedule(room) {
    clearTimeout(room.timers.clock);
    if (room.result) return;
    const elapsed = Date.now() - room.turnStartedAt;
    if (room.game.moves.length < 2) {
      // İlk gedişlər üçün ayrıca vaxt: edilməsə, oyun ləğv olunur
      room.timers.clock = setTimeout(() => finish(room, { winner: 0, reason: 'abort' }), Math.max(0, firstMoveMs - elapsed));
    } else {
      const left = room.clocks[si(room.game.turn)] - elapsed;
      room.timers.clock = setTimeout(() => checkFlag(room), Math.max(0, left) + 20);
    }
  }

  function checkFlag(room) {
    if (room.result || room.game.moves.length < 2) return;
    const side = room.game.turn;
    if (room.clocks[si(side)] - (Date.now() - room.turnStartedAt) > 0) return schedule(room);
    room.clocks[si(side)] = 0;
    finish(room, { winner: -side, reason: 'time' });
  }

  function markAway(room, side) {
    if (room.result || room.away[side]) return;
    room.away[side] = Date.now();
    room.timers[`away${side}`] = setTimeout(() => {
      if (!room.result && room.away[side]) finish(room, { winner: -side, reason: 'abandon' });
    }, abandonMs);
  }

  function markBack(room, side) {
    if (!room.away[side]) return;
    room.away[side] = null;
    clearTimeout(room.timers[`away${side}`]);
  }

  // ——— Oyunun sonu və jetonlar ———
  function finish(room, resultIn) {
    if (room.result) return;
    clearTimeout(room.timers.clock);
    clearTimeout(room.timers.away1);
    clearTimeout(room.timers['away-1']);
    const ply = room.game.moves.length;
    // İki gediş edilməmiş bitən oyun sayılmır: jetonlar qaytarılır, statistikaya düşmür
    const result = ply < 2 ? { winner: 0, reason: 'abort' } : resultIn;
    if (ply >= 2 && result.reason !== 'time') {
      const k = si(room.game.turn);
      room.clocks[k] = Math.max(0, room.clocks[k] - (Date.now() - room.turnStartedAt));
    }
    room.result = result;
    room.drawOffer = null;
    room.away = { 1: null, [-1]: null };

    const white = room.players[1];
    const black = room.players[-1];
    if (coins) {
      let payouts;
      if (result.winner === 0) {
        const label = result.reason === 'abort' ? 'Oyun ləğv olundu — jeton qaytarıldı' : 'Heç-heçə — jeton qaytarıldı';
        payouts = [white, black].map((id) => ({ id, delta: STAKE, type: 'refund', label }));
      } else {
        payouts = [{ id: room.players[result.winner], delta: POT, type: 'win', label: 'Onlayn qələbə — ortadakı jetonlar' }];
      }
      accounts.settle(room.id, payouts);
      if (result.reason !== 'abort') {
        for (const side of [1, -1]) {
          accounts.recordOnline(room.players[side], result.winner === 0 ? 'd' : result.winner === side ? 'w' : 'l');
        }
      }
    }
    room.timers.close = setTimeout(() => closeRoom(room), finishedMs);
    broadcast(room);
    pushUser(white);
    pushUser(black);
  }

  // ——— Brauzerdən gələn əmrlər ———
  const validParams = (variant, clock) => !!VARIANTS[variant] && !!clocks[clock]; // onlayn oyun həmişə saatlıdır

  function canStart(userId) {
    if (activeRoom(userId)) {
      fail(userId, 'Davam edən onlayn oyunun var.');
      return false;
    }
    if (coins && accounts.get(userId).balance < STAKE) {
      fail(userId, `Onlayn oyun üçün ${STAKE} jeton lazımdır.`);
      return false;
    }
    return true;
  }

  const handlers = {
    seek(userId, { variant, clock }) {
      if (!validParams(variant, clock)) return fail(userId, 'Yanlış oyun parametrləri.');
      if (!canStart(userId)) return;
      dropLobby(userId);
      const i = seeks.findIndex((s) => s.variant === variant && s.clock === clock && s.userId !== userId);
      if (i >= 0) {
        const opp = seeks.splice(i, 1)[0];
        const [w, b] = randomInt(2) ? [userId, opp.userId] : [opp.userId, userId];
        const r = startGame(w, b, { variant, clock });
        if (r.ok) return;
        if (r.lacking.includes(userId)) {
          seeks.splice(i, 0, opp);
          return fail(userId, `Onlayn oyun üçün ${STAKE} jeton lazımdır.`);
        }
        // Rəqibin jetonu artıq çatmır — o, növbədən çıxır, bu oyunçu isə axtarmağa davam edir
        sendLobby(opp.userId);
        fail(opp.userId, `Onlayn oyun üçün ${STAKE} jeton lazımdır.`);
      }
      detach(userId);
      seeks.push({ userId, variant, clock, at: Date.now() });
      sendLobby(userId);
    },

    invite(userId, { variant, clock }) {
      if (!validParams(variant, clock)) return fail(userId, 'Yanlış oyun parametrləri.');
      if (!canStart(userId)) return;
      dropLobby(userId);
      detach(userId);
      let code;
      do code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
      while (invites.has(code));
      invites.set(code, { code, userId, variant, clock, at: Date.now() });
      sendLobby(userId);
    },

    join(userId, { code }) {
      const inv = invites.get(String(code || '').toUpperCase());
      if (!inv || Date.now() - inv.at > INVITE_TTL) {
        return fail(userId, 'Dəvət tapılmadı: linkin vaxtı bitib və ya oyun artıq başlayıb.');
      }
      if (inv.userId === userId) return sendLobby(userId);
      if (!canStart(userId)) return;
      const [w, b] = randomInt(2) ? [inv.userId, userId] : [userId, inv.userId];
      const r = startGame(w, b, { variant: inv.variant, clock: inv.clock });
      if (!r.ok) {
        fail(userId, r.lacking.includes(userId) ? `Onlayn oyun üçün ${STAKE} jeton lazımdır.` : 'Dostunun hesabında jeton çatmır.');
      }
    },

    cancel(userId) {
      dropLobby(userId);
      sendLobby(userId);
    },

    move(userId, { gameId, ply, path }) {
      const room = rooms.get(gameId);
      if (!room || roomOf.get(userId) !== gameId) return;
      const side = sideIn(room, userId);
      const move =
        !room.result && room.game.turn === side && ply === room.game.moves.length && Array.isArray(path)
          ? room.game.legal.find((m) => samePath(m.path, path))
          : null;
      // Qəbul olunmayan gediş: oyunçunun lövhəsi serverdəki vəziyyətə qaytarılır
      if (!move) return toUser(userId, { t: 'game', game: publicState(room, userId), rejected: true });

      const now = Date.now();
      if (room.game.moves.length >= 2) {
        const k = si(side);
        room.clocks[k] -= now - room.turnStartedAt;
        if (room.clocks[k] <= 0) {
          room.clocks[k] = 0;
          return finish(room, { winner: -side, reason: 'time' });
        }
        room.clocks[k] += clocks[room.clock].inc;
      }
      room.game = playMove(room.game, move, now);
      room.turnStartedAt = now;
      if (room.drawOffer === -side) room.drawOffer = null; // gediş etmək — heç-heçə təklifini rədd etməkdir
      if (room.game.result) return finish(room, room.game.result);
      schedule(room);
      broadcast(room);
    },

    resign(userId, { gameId }) {
      const room = activeRoom(userId);
      if (room && room.id === gameId) finish(room, { winner: -sideIn(room, userId), reason: 'resign' });
    },

    draw(userId, { gameId }) {
      const room = activeRoom(userId);
      if (!room || room.id !== gameId) return;
      const side = sideIn(room, userId);
      if (room.drawOffer === -side) return finish(room, { winner: 0, reason: 'agreement' });
      // Eyni mövqedə təklif yalnız bir dəfə
      if (room.drawOffer === side || room.drawOfferPly[side] === room.game.moves.length) return;
      room.drawOffer = side;
      room.drawOfferPly[side] = room.game.moves.length;
      broadcast(room);
    },

    drawDecline(userId, { gameId }) {
      const room = activeRoom(userId);
      if (!room || room.id !== gameId || room.drawOffer !== -sideIn(room, userId)) return;
      room.drawOffer = null;
      broadcast(room);
    },

    rematch(userId, { gameId }) {
      const room = rooms.get(gameId);
      if (!room || !room.result || roomOf.get(userId) !== gameId) return;
      const side = sideIn(room, userId);
      if (room.left[-side]) return fail(userId, 'Rəqib artıq başqa oyuna keçib.');
      if (room.rematch === -side) {
        // Hər ikisi razıdır — yeni oyun, rənglər dəyişir
        const r = startGame(room.players[-1], room.players[1], { variant: room.variant, clock: room.clock });
        if (!r.ok) {
          room.rematch = null;
          broadcast(room);
          for (const id of [room.players[1], room.players[-1]]) {
            fail(id, r.lacking.includes(id) ? `Revanş üçün ${STAKE} jeton lazımdır.` : 'Rəqibin hesabında jeton çatmır.');
          }
        }
        return;
      }
      if (room.rematch === side) return;
      if (coins && accounts.get(userId).balance < STAKE) return fail(userId, `Revanş üçün ${STAKE} jeton lazımdır.`);
      room.rematch = side;
      broadcast(room);
    },

    rematchDecline(userId, { gameId }) {
      const room = rooms.get(gameId);
      if (!room || roomOf.get(userId) !== gameId || room.rematch !== -sideIn(room, userId)) return;
      room.rematch = null;
      broadcast(room);
    },

    leave(userId) {
      detach(userId);
      if (!activeRoom(userId)) toUser(userId, { t: 'game', game: null });
    },
  };

  // ——— Bağlantılar ———
  function hello(ws, token) {
    const user = people.userByToken(token);
    if (!user) {
      send(ws, { t: 'auth', ok: false });
      return ws.close(4001, 'auth');
    }
    clearTimeout(ws.helloTimer);
    ws.userId = user.id;
    let set = sockets.get(user.id);
    if (!set) sockets.set(user.id, (set = new Set()));
    set.add(ws);
    send(ws, { t: 'welcome', user: people.publicUser(user) });
    send(ws, { t: 'lobby', lobby: lobbyOf(user.id) });
    const room = rooms.get(roomOf.get(user.id));
    send(ws, { t: 'game', game: room ? publicState(room, user.id) : null });
    if (room && set.size === 1) {
      markBack(room, sideIn(room, user.id));
      broadcast(room); // rəqib görsün ki, oyunçu qayıdıb
    }
  }

  function disconnected(ws) {
    const userId = ws.userId;
    clearTimeout(ws.helloTimer);
    if (!userId) return;
    const set = sockets.get(userId);
    set?.delete(ws);
    if (set?.size) return;
    sockets.delete(userId);
    // Axtarış dayanır; dəvət isə qalır — dost linki bir az sonra da aça bilər
    const i = seeks.findIndex((s) => s.userId === userId);
    if (i >= 0) seeks.splice(i, 1);
    const room = rooms.get(roomOf.get(userId));
    if (room) {
      markAway(room, sideIn(room, userId));
      broadcast(room);
    }
  }

  wss.on('connection', (ws) => {
    ws.alive = true;
    ws.on('pong', () => (ws.alive = true));
    ws.helloTimer = setTimeout(() => !ws.userId && ws.close(4001, 'auth'), 10000);
    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'hello') return hello(ws, msg.token);
      const handler = ws.userId && Object.hasOwn(handlers, msg.t) ? handlers[msg.t] : null;
      if (!handler) return;
      try {
        handler(ws.userId, msg);
      } catch (e) {
        console.error(e);
        fail(ws.userId, 'Serverdə xəta baş verdi.');
      }
    });
    ws.on('close', () => disconnected(ws));
    ws.on('error', () => {});
  });

  // Cavab verməyən bağlantılar bağlanır (telefon şəbəkəsi itəndə «close» gəlməyə bilər)
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) {
        ws.terminate();
        continue;
      }
      ws.alive = false;
      ws.ping();
    }
  }, PING_MS);

  // Vaxtı bitmiş dəvətlər
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [code, inv] of invites) {
      if (now - inv.at > INVITE_TTL) {
        invites.delete(code);
        sendLobby(inv.userId);
      }
    }
  }, 60000);

  return {
    pushUser,
    attach(httpServer) {
      httpServer.on('upgrade', (req, socket, head) => {
        if (new URL(req.url, 'http://localhost').pathname !== '/ws') return; // başqa (məs. Vite-in) bağlantıları
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
      });
    },
    close() {
      clearInterval(ping);
      clearInterval(sweep);
      for (const room of rooms.values()) for (const key of Object.keys(room.timers)) clearTimeout(room.timers[key]);
      for (const ws of wss.clients) ws.terminate();
      wss.close();
    },
  };
}
