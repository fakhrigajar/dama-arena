// HTTP API: qeydiyyat, giriş, hesab, statistika, mağaza
import { AccountError } from './accounts.js';

// Bağlı imkanın marşrutları (src/config.js) bu cavabı qaytarır
const CLOSED = {
  accounts: 'Giriş və qeydiyyat müvəqqəti bağlıdır.',
  store: 'Mağaza müvəqqəti bağlıdır.',
};

const MAX_BODY = 16 * 1024;
const AUTH_LIMIT = 20; // bir IP-dən 10 dəqiqədə ən çox bu qədər giriş/qeydiyyat cəhdi
const AUTH_WINDOW = 10 * 60 * 1000;

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new AccountError('Sorğu çox böyükdür.', 413));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(body && typeof body === 'object' ? body : {});
      } catch {
        reject(new AccountError('Yanlış sorğu.'));
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(json),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(json);
}

const bearer = (req) => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
};

export function createApi({ accounts, online, trustProxy = false, features = { accounts: true, store: true } }) {
  const enabled = { accounts: !!features.accounts, store: !!features.accounts && !!features.store };
  const attempts = new Map(); // ip → { n, reset }

  const clientIp = (req) =>
    (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '';

  function limit(req) {
    const ip = clientIp(req);
    const now = Date.now();
    let a = attempts.get(ip);
    if (!a || a.reset < now) attempts.set(ip, (a = { n: 0, reset: now + AUTH_WINDOW }));
    if (++a.n > AUTH_LIMIT) throw new AccountError('Çox cəhd oldu. Bir neçə dəqiqədən sonra yenidən yoxla.', 429);
  }
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [ip, a] of attempts) if (a.reset < now) attempts.delete(ip);
  }, AUTH_WINDOW);
  sweep.unref();

  const routes = {
    'POST /api/register': {
      feature: 'accounts',
      fn: async ({ req, body }) => {
        limit(req);
        return accounts.register(body.username, body.password);
      },
    },
    'POST /api/login': {
      feature: 'accounts',
      fn: async ({ req, body }) => {
        limit(req);
        return accounts.login(body.username, body.password);
      },
    },
    'POST /api/logout': async ({ req }) => {
      accounts.logout(bearer(req));
      return { ok: true };
    },
    'GET /api/me': {
      feature: 'accounts',
      auth: true,
      fn: async ({ user }) => ({ user: accounts.publicUser(user) }),
    },
    'POST /api/stats': {
      feature: 'accounts',
      auth: true,
      fn: async ({ user, body }) => ({ stats: accounts.recordGame(user.id, body) }),
    },
    'POST /api/purchase': {
      feature: 'store',
      auth: true,
      fn: async ({ user, body }) => {
        const r = accounts.purchase(user.id, body.packId);
        online.pushUser(user.id); // açıq olan digər vərəqlərdə də balans yenilənsin
        return r;
      },
    },
  };

  return async function handle(req, res) {
    const { pathname } = new URL(req.url, 'http://localhost');
    const route = routes[`${req.method} ${pathname}`];
    if (!route) return send(res, 404, { error: 'Tapılmadı.' });
    const { feature = null, auth = false, fn } = typeof route === 'function' ? { fn: route } : route;
    if (feature && !enabled[feature]) return send(res, 403, { error: CLOSED[feature] });
    try {
      const body = req.method === 'POST' ? await readJson(req) : {};
      let user = null;
      if (auth) {
        user = accounts.userByToken(bearer(req));
        if (!user) return send(res, 401, { error: 'Sessiyanın vaxtı bitib — hesabına yenidən daxil ol.' });
      }
      send(res, 200, await fn({ req, body, user }));
    } catch (e) {
      if (e instanceof AccountError) return send(res, e.status, { error: e.message });
      console.error(e);
      send(res, 500, { error: 'Serverdə xəta baş verdi.' });
    }
  };
}
