// Hesablar, sessiyalar, jeton balansı və statistika
import { randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { GIFT, PACKS } from '../src/lib/economy.js';
import { MAX_LEVEL } from '../src/game/levels.js';

const scrypt = promisify(scryptCb);
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const USERNAME_RE = /^[\p{L}\p{N}_]{3,20}$/u;
const LEDGER_MAX = 50;
const RECENT_MAX = 200; // təkrar göndərilən nəticələri tanımaq üçün son oyunların id-ləri
const SESSION_TTL = 60 * 24 * 3600 * 1000; // 60 gün istifadə olunmayan sessiya bitir

const normName = (u) => u.trim().toLocaleLowerCase('az');
const emptyStats = () => ({ ai: {}, local: { white: 0, black: 0, draw: 0 }, online: { w: 0, d: 0, l: 0 } });

// İstifadəçiyə göstərilən xəta (status — HTTP kodu)
export class AccountError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function createAccounts(db) {
  const { data } = db;
  const byKey = new Map(Object.values(data.users).map((u) => [u.key, u.id]));

  const hash = async (password, salt) => (await scrypt(password.normalize('NFKC'), salt, 64, SCRYPT)).toString('hex');

  const publicUser = (u) =>
    u && {
      id: u.id,
      username: u.username,
      balance: u.balance,
      ledger: u.ledger,
      stats: u.stats,
      createdAt: u.createdAt,
    };

  function newSession(userId) {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    data.sessions[token] = { userId, created: now, seen: now };
    db.save();
    return token;
  }

  // Bütün jeton hərəkətləri buradan keçir və hesabın tarixçəsinə yazılır
  function credit(userId, delta, type, label, ref = null) {
    const u = data.users[userId];
    if (!u) return null;
    u.balance += delta;
    u.ledger.unshift({ t: Date.now(), delta, type, label, ref, balance: u.balance });
    if (u.ledger.length > LEDGER_MAX) u.ledger.length = LEDGER_MAX;
    db.save();
    return u;
  }

  return {
    publicUser,
    credit,
    get: (id) => data.users[id] || null,

    async register(username, password) {
      const name = typeof username === 'string' ? username.trim() : '';
      if (!USERNAME_RE.test(name)) throw new AccountError('İstifadəçi adı 3–20 simvol olmalıdır: hərf, rəqəm və ya _.');
      if (typeof password !== 'string' || password.length < 6) throw new AccountError('Parol ən azı 6 simvol olmalıdır.');
      if (password.length > 128) throw new AccountError('Parol çox uzundur.');
      const key = normName(name);
      if (byKey.has(key)) throw new AccountError('Bu istifadəçi adı artıq tutulub.', 409);
      const salt = randomBytes(16).toString('hex');
      const h = await hash(password, salt);
      if (byKey.has(key)) throw new AccountError('Bu istifadəçi adı artıq tutulub.', 409);
      const id = randomUUID();
      data.users[id] = {
        id,
        username: name,
        key,
        salt,
        hash: h,
        balance: 0,
        ledger: [],
        stats: emptyStats(),
        recent: [],
        createdAt: Date.now(),
      };
      byKey.set(key, id);
      credit(id, GIFT, 'gift', 'Xoş gəldin hədiyyəsi');
      return { token: newSession(id), user: publicUser(data.users[id]), gift: GIFT };
    },

    async login(username, password) {
      const name = typeof username === 'string' ? username : '';
      const pass = typeof password === 'string' ? password.slice(0, 128) : '';
      const u = data.users[byKey.get(normName(name))];
      // Hesab olmasa da parol həşlənir — cavab vaxtından hesabın olub-olmadığı bilinməsin
      const h = await hash(pass, u ? u.salt : '0'.repeat(32));
      if (!u || !timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(u.hash, 'hex'))) {
        throw new AccountError('İstifadəçi adı və ya parol yanlışdır.', 401);
      }
      return { token: newSession(u.id), user: publicUser(u) };
    },

    logout(token) {
      if (typeof token === 'string' && data.sessions[token]) {
        delete data.sessions[token];
        db.save();
      }
    },

    userByToken(token) {
      const s = typeof token === 'string' ? data.sessions[token] : null;
      if (!s) return null;
      const now = Date.now();
      if (now - s.seen > SESSION_TTL || !data.users[s.userId]) {
        delete data.sessions[token];
        db.save();
        return null;
      }
      if (now - s.seen > 3600 * 1000) {
        s.seen = now;
        db.save();
      }
      return data.users[s.userId];
    },

    // Onlayn oyunun stavkası: ya hər iki oyunçudan, ya heç birindən
    chargeStakes(gameId, ids, amount) {
      const lacking = ids.filter((id) => !data.users[id] || data.users[id].balance < amount);
      if (lacking.length) return { ok: false, lacking };
      for (const id of ids) credit(id, -amount, 'stake', 'Onlayn oyun — ortaya qoyuldu', gameId);
      data.games[gameId] = { players: ids, amount, at: Date.now() };
      db.save();
      return { ok: true };
    },

    // Oyunun nəticəsinə görə ödəniş — hər oyun üçün yalnız bir dəfə
    settle(gameId, payouts) {
      if (!data.games[gameId]) return false;
      delete data.games[gameId];
      for (const p of payouts) credit(p.id, p.delta, p.type, p.label, gameId);
      db.save();
      return true;
    },

    // Server dayanarkən davam edən oyunların jetonları sahiblərinə qaytarılır
    refundOpenGames() {
      const open = Object.entries(data.games);
      for (const [gameId, g] of open) {
        for (const id of g.players) credit(id, g.amount, 'refund', 'Oyun yarımçıq qaldı — jeton qaytarıldı', gameId);
        delete data.games[gameId];
      }
      if (open.length) db.save();
      return open.length;
    },

    recordOnline(userId, outcome) {
      const u = data.users[userId];
      if (!u) return;
      u.stats.online[outcome]++;
      db.save();
    },

    // Botla və dostla oyunun nəticəsi (oyun brauzerdə oynanılır; jeton yoxdur, yalnız statistika)
    recordGame(userId, entry) {
      const u = data.users[userId];
      const { id, mode } = entry || {};
      if (typeof id !== 'string' || !id || id.length > 64) throw new AccountError('Yanlış oyun.');
      if (u.recent.includes(id)) return u.stats;
      if (mode === 'ai') {
        const level = Number(entry.level);
        if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL || !['w', 'd', 'l'].includes(entry.outcome)) {
          throw new AccountError('Yanlış nəticə.');
        }
        const row = (u.stats.ai[level] ||= { w: 0, d: 0, l: 0 });
        row[entry.outcome]++;
      } else if (mode === 'local') {
        const key = { 1: 'white', '-1': 'black', 0: 'draw' }[entry.winner];
        if (!key) throw new AccountError('Yanlış nəticə.');
        u.stats.local[key]++;
      } else throw new AccountError('Yanlış nəticə.');
      u.recent.unshift(id);
      if (u.recent.length > RECENT_MAX) u.recent.length = RECENT_MAX;
      db.save();
      return u.stats;
    },

    // Mağaza alışı. Ödəniş provayderi qoşulanda jetonlar yalnız onun ödənişi təsdiqləməsindən
    // (webhook) sonra yazılmalıdır — bu funksiya həmin təsdiqdən çağırılır.
    purchase(userId, packId) {
      const pack = PACKS.find((p) => p.id === packId);
      if (!pack) throw new AccountError('Belə paket yoxdur.');
      const orderId = randomUUID();
      credit(userId, pack.tokens, 'purchase', `Mağaza: ${pack.tokens} jeton`, orderId);
      return { orderId, user: publicUser(data.users[userId]) };
    },
  };
}
