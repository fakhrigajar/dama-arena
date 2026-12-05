// Dama arena serveri: API, onlayn oyun (WebSocket) və saytın özü — hamısı bir portda.
//
//   node server/index.js --dev   inkişaf: sayt Vite ilə (dəyişikliklər dərhal görünür)
//   node server/index.js         istehsal: əvvəlcədən yığılmış dist/ qovluğu
//
// Mühit dəyişənləri: PORT, HOST, DATA_DIR (baza faylının qovluğu), TRUST_PROXY=1 (nginx və s. arxasında)
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createAccounts } from './accounts.js';
import { createApi } from './api.js';
import { createOnline } from './online.js';
import { createGuests } from './guests.js';
import { FEATURES } from '../src/config.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

function serveStatic(dir) {
  const root = resolve(dir);
  return (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      return res.end();
    }
    if (!existsSync(join(root, 'index.html'))) {
      res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Sayt hələ yığılmayıb: əvvəlcə "npm run build" əmrini işə salın.');
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      return res.end();
    }
    let file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403);
      return res.end();
    }
    let st = null;
    try {
      st = statSync(file);
      if (st.isDirectory()) {
        file = join(file, 'index.html');
        st = statSync(file);
      }
    } catch {
      st = null;
    }
    if (!st) {
      // Fayl adı olan ünvan tapılmadısa — 404, qalanları sayt özü açır
      if (extname(pathname)) {
        res.writeHead(404);
        return res.end();
      }
      file = join(root, 'index.html');
      st = statSync(file);
    }
    res.writeHead(200, {
      'content-type': MIME[extname(file)] || 'application/octet-stream',
      'content-length': st.size,
      // Vite-in assets/ fayllarının adında həş var — dəyişməz; index.html isə hər dəfə yoxlanılır
      'cache-control': file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  };
}

export async function startServer({
  port = 0,
  host,
  dev = false,
  dataDir = join(ROOT, 'data'),
  trustProxy = false,
  features = FEATURES, // { accounts, store } — testlər hər iki rejimi yoxlamaq üçün dəyişir
  online: onlineOptions = {},
} = {}) {
  const db = openDb(join(dataDir, 'db.json'));
  const accounts = createAccounts(db);
  const refunded = accounts.refundOpenGames();
  if (refunded) console.log(`Yarımçıq qalmış ${refunded} onlayn oyunun jetonları qaytarıldı.`);
  // Hesablar bağlı olanda onlayn oyunçular qonaqdır (jetonsuz)
  const online = createOnline({ accounts, guests: features.accounts ? null : createGuests(), ...onlineOptions });
  const api = createApi({ accounts, online, trustProxy, features });
  const httpServer = createServer();

  let vite = null;
  if (dev) {
    const { createServer: createVite } = await import('vite');
    vite = await createVite({ root: ROOT, appType: 'spa', server: { middlewareMode: true, hmr: { server: httpServer } } });
  }
  const site = dev
    ? (req, res) =>
        vite.middlewares(req, res, () => {
          res.writeHead(404);
          res.end();
        })
    : serveStatic(join(ROOT, 'dist'));

  httpServer.on('request', (req, res) => (req.url.startsWith('/api/') ? api(req, res) : site(req, res)));
  online.attach(httpServer);
  await new Promise((done, fail) => {
    httpServer.once('error', fail);
    httpServer.listen(port, host, done);
  });

  return {
    port: httpServer.address().port,
    accounts,
    db,
    async close() {
      online.close();
      await vite?.close();
      httpServer.closeAllConnections();
      await new Promise((done) => httpServer.close(done));
      db.flush();
    },
  };
}

// Birbaşa işə salınanda (node server/index.js)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dev = process.argv.includes('--dev');
  const port = Number(process.env.PORT) || (dev ? 5173 : 3000);
  const host = process.env.HOST || (dev ? 'localhost' : undefined);
  const server = await startServer({
    port,
    host,
    dev,
    dataDir: process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : undefined,
    trustProxy: process.env.TRUST_PROXY === '1',
  });
  console.log(`Dama arena işləyir: http://${host || 'localhost'}:${server.port}`);
  if (!FEATURES.accounts) console.log('Giriş və mağaza bağlıdır (src/config.js): onlayn oyun hesabsız və jetonsuzdur.');
  else if (!FEATURES.store) console.log('Mağaza bağlıdır (src/config.js).');
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(0), 3000).unref();
    server.close().finally(() => process.exit(0));
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
