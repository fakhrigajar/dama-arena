import { useCallback, useEffect, useRef, useState } from 'react';
import { Header, Footer } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Play from './pages/Play.jsx';
import Rules from './pages/Rules.jsx';
import Settings from './pages/Settings.jsx';
import Store from './pages/Store.jsx';
import SetupModal from './components/SetupModal.jsx';
import { usePrefs } from './context/PrefsContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useDamaGame } from './hooks/useDamaGame.js';
import { useOnline } from './hooks/useOnline.js';
import { useOnlineGame } from './hooks/useOnlineGame.js';
import { applyEntry, load, normalizeStats, onlineEntry, save, statsEntry } from './lib/storage.js';
import { ACCOUNTS, STORE } from './config.js';

// Mağaza bağlı olanda #magaza ana səhifəni açır
const ROUTES = ['oyna', 'qaydalar', ...(STORE ? ['magaza'] : []), 'ayarlar'];
const TITLES = {
  home: 'Dama arena',
  oyna: 'Oyna · Dama arena',
  qaydalar: 'Qaydalar · Dama arena',
  magaza: 'Mağaza · Dama arena',
  ayarlar: 'Ayarlar · Dama arena',
};

// #oyna/KOD — dostun göndərdiyi dəvət linki
function parseHash() {
  const h = window.location.hash.replace(/^#/, '');
  const m = /^oyna\/([A-Za-z0-9]{4,12})$/.exec(h);
  if (m) return { route: 'oyna', invite: m[1].toUpperCase() };
  return { route: ROUTES.includes(h) ? h : 'home', invite: null };
}

// Bu cihazda oynanılan oyun botla və ya dostladır; onlayn seçilibsə, botla oyun açılır
const localSetup = (setup) => (setup.mode === 'online' ? { ...setup, mode: 'ai' } : setup);

export default function App() {
  const { ready } = useAuth();
  // Saxlanmış sessiya yoxlanılana qədər (bir an) yalnız başlıq görünür
  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header route={parseHash().route} />
      </div>
    );
  }
  return <Arena />;
}

// Başqa səhifədə olanda: davam edən onlayn oyun və ya axtarış
function OnlineBanner({ text, cta }) {
  return (
    <a
      href="#oyna"
      className="sticky top-16 z-30 flex items-center justify-center gap-3 border-b border-nar/30 bg-[#3a0f19]/95 px-4 py-2.5 text-[14px] font-semibold text-ivory backdrop-blur-md hover:bg-[#4a1320]"
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-nar-light opacity-70" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-nar-light" />
      </span>
      <span className="min-w-0 truncate">{text}</span>
      <span className="shrink-0 whitespace-nowrap font-extrabold text-nar-light">{cta} →</span>
    </a>
  );
}

function Arena() {
  const { prefs, setPref } = usePrefs();
  const auth = useAuth();
  const { user, recordGame } = auth;
  const [loc, setLoc] = useState(parseHash);
  const { route } = loc;
  const [invite, setInvite] = useState(loc.invite); // qoşulmağı gözləyən dəvət kodu
  const [setupReq, setSetupReq] = useState(null); // { n, initial } — Yeni oyun pəncərəsi
  const [view, setView] = useState('local'); // bitmiş onlayn oyun hələ ekrandadırmı

  useEffect(() => {
    const onHash = () => {
      const next = parseHash();
      setLoc(next);
      setInvite(next.invite);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);

  // ——— Statistika: hesabınkı serverdə, qonağınkı bu brauzerdə ———
  const [guestStats, setGuestStats] = useState(() => normalizeStats(load('stats:guest', null)));
  const stats = user ? normalizeStats(user.stats) : guestStats;
  const signedIn = useRef(!!user);
  signedIn.current = !!user;
  const recordEntry = useCallback(
    (entry) => {
      if (signedIn.current) {
        recordGame(entry);
        return;
      }
      setGuestStats((s) => {
        const next = applyEntry(s, entry);
        save('stats:guest', next);
        return next;
      });
    },
    [recordGame],
  );
  const recordStats = useCallback(
    (game) => {
      const entry = statsEntry(game);
      if (entry) recordEntry(entry);
    },
    [recordEntry],
  );

  // ——— Onlayn oyun ———
  const net = useOnline({ userId: user?.id || null, onUser: auth.updateUser, onAuthFail: auth.logout });
  // Hesablar açıq olanda onlayn oyun hesab tələb edir, bağlı olanda hər kəs qonaq kimi oynayır
  const canOnline = !ACCOUNTS || !!user;
  let lobby = null;
  if (net.joining || (canOnline && invite)) lobby = { status: 'joining', code: net.joining || invite };
  else if (net.lobby.status !== 'idle') lobby = net.lobby;
  const onlineActive = !!net.game && !net.game.result;
  const onlineShown = !!net.game && (onlineActive || view === 'online');
  const online = useOnlineGame(net, { active: route === 'oyna' && onlineShown });
  const showOnline = onlineShown && !!online.game;

  let stage = 'game';
  if (!showOnline && lobby) stage = 'lobby';
  else if (!showOnline && !canOnline && invite) stage = 'invite';

  // ——— Bu cihazda: botla və ya dostla (jetonsuz) ———
  const local = useDamaGame({
    defaultSetup: localSetup(prefs.setup),
    active: route === 'oyna' && stage === 'game' && !showOnline,
    storageKey: 'game:local',
    onFinish: recordStats,
  });

  // Yeni onlayn oyun (rəqib tapıldı, dost qoşuldu, revanş) dərhal göstərilir
  const seenGame = useRef(null);
  useEffect(() => {
    const ng = net.game;
    if (!ng || ng.id === seenGame.current) return;
    seenGame.current = ng.id;
    setView('online');
    setSetupReq(null);
    if (!ng.result && ng.paths.length === 0 && !window.location.hash.startsWith('#oyna')) window.location.hash = 'oyna';
  }, [net.game]);

  // Hesablar bağlı olanda onlayn oyunun nəticəsini də brauzer özü saxlayır — hər oyun bir dəfə
  const recordedOnline = useRef(new Set());
  useEffect(() => {
    if (ACCOUNTS) return;
    const entry = onlineEntry(net.game);
    if (!entry || recordedOnline.current.has(entry.id)) return;
    recordedOnline.current.add(entry.id);
    const seen = load('stats:online-seen', []);
    if (Array.isArray(seen) && seen.includes(entry.id)) return;
    save('stats:online-seen', [entry.id, ...(Array.isArray(seen) ? seen : [])].slice(0, 30));
    recordEntry(entry);
  }, [net.game, recordEntry]);

  // Dəvət linki: serverə qoşulan kimi (hesablar açıq olanda — həm də hesaba daxil olandan sonra) oyuna qoşuluruq
  const { join } = net;
  useEffect(() => {
    if (!invite || !canOnline || net.conn !== 'open') return;
    join(invite);
    setInvite(null);
    if (window.location.hash !== '#oyna') window.history.replaceState(null, '', '#oyna');
  }, [invite, canOnline, net.conn, join]);

  // ——— Əmrlər ———
  const toPlay = () => {
    if (!window.location.hash.startsWith('#oyna')) window.location.hash = 'oyna';
  };

  const openSetup = useCallback(
    (overrides = {}) => setSetupReq({ n: Date.now(), initial: { ...prefs.setup, ...overrides } }),
    [prefs.setup],
  );

  // Botla və ya dostla yeni oyun. Davam edən onlayn oyun varsa, başlamır — pəncərə bunu izah edir.
  const startLocal = (overrides = {}) => {
    if (onlineActive) {
      openSetup(overrides);
      return;
    }
    const setup = localSetup({ ...prefs.setup, ...overrides });
    if (net.lobby.status !== 'idle') net.cancel();
    if (net.game) net.leave(); // bitmiş onlayn oyunun otağından çıxırıq
    setInvite(null);
    setPref('setup', setup);
    local.newGame(setup);
    setView('local');
    setSetupReq(null);
    toPlay();
  };

  const playOnline = (kind, variant, clock) => {
    if (!canOnline) {
      auth.openAuth('login');
      return;
    }
    setPref('setup', { ...prefs.setup, mode: 'online', variant, onlineClock: clock });
    if (kind === 'invite') net.invite(variant, clock);
    else net.seek(variant, clock);
    setSetupReq(null);
    toPlay();
  };

  const newGameDialog = () =>
    openSetup(
      showOnline
        ? { mode: 'online', variant: online.game.setup.variant, onlineClock: online.game.setup.clock }
        : local.game.setup,
    );

  let banner = null;
  if (route !== 'oyna') {
    if (onlineActive && online.game) {
      const mine = online.game.turn === online.game.humanSide;
      banner = { text: `Onlayn oyun · ${mine ? 'sənin növbən' : 'rəqibin növbəsi'}`, cta: 'Oyuna qayıt' };
    } else if (lobby?.status === 'seeking') banner = { text: 'Rəqib axtarılır…', cta: 'Bax' };
    else if (lobby?.status === 'inviting') banner = { text: 'Dostun gözlənilir', cta: 'Dəvət linki' };
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#oyna" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-nar focus:px-3 focus:py-2">
        Oyuna keç
      </a>
      <Header route={route} />
      {banner && <OnlineBanner {...banner} />}
      {route === 'home' && (
        <Home stats={stats} signedIn={!!user} onSetup={openSetup} onStartBot={(level) => startLocal({ mode: 'ai', level })} />
      )}
      {route === 'oyna' && (
        <Play
          stage={stage}
          g={showOnline ? online : local}
          lobby={lobby}
          connected={net.conn === 'open'}
          error={net.error}
          onClearError={net.clearError}
          onCancelLobby={net.cancel}
          onDeclineInvite={() => {
            setInvite(null);
            window.history.replaceState(null, '', '#oyna');
          }}
          user={user}
          prefs={prefs}
          stats={stats}
          onNewGame={newGameDialog}
          onRematch={() => local.newGame(local.game.setup)}
          onSeekAgain={() => playOnline('seek', online.game.setup.variant, online.game.setup.clock)}
        />
      )}
      {route === 'qaydalar' && <Rules theme={prefs.theme} onStart={startLocal} />}
      {route === 'magaza' && <Store />}
      {route === 'ayarlar' && (
        <Settings
          prefs={prefs}
          setPref={setPref}
          hasGame={showOnline ? onlineActive : local.game.moves.length > 0 && !local.game.result}
        />
      )}
      {route !== 'oyna' && <Footer />}

      {setupReq && (
        <SetupModal
          key={setupReq.n}
          initial={setupReq.initial}
          user={user}
          onlineActive={onlineActive}
          onClose={() => setSetupReq(null)}
          onStartLocal={startLocal}
          onSeek={(variant, clock) => playOnline('seek', variant, clock)}
          onInvite={(variant, clock) => playOnline('invite', variant, clock)}
          onLogin={(tab) => auth.openAuth(tab)}
          onResume={() => {
            setSetupReq(null);
            setView('online');
            toPlay();
          }}
        />
      )}
    </div>
  );
}
