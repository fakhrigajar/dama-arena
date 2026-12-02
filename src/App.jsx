import { useCallback, useEffect, useRef, useState } from 'react';
import { Header, Footer } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Play from './pages/Play.jsx';
import Rules from './pages/Rules.jsx';
import Settings from './pages/Settings.jsx';
import Store from './pages/Store.jsx';
import SetupModal from './components/SetupModal.jsx';
import { usePrefs } from './context/PrefsContext.jsx';
import { useAuth, settlementTx } from './context/AuthContext.jsx';
import { useDamaGame } from './hooks/useDamaGame.js';
import { HOUSE, STAKE } from './lib/accounts.js';

const ROUTES = ['oyna', 'qaydalar', 'magaza', 'ayarlar'];
const parseRoute = () => {
  const h = window.location.hash.replace(/^#/, '');
  return ROUTES.includes(h) ? h : 'home';
};

// Hesab dəyişəndə (giriş/çıxış) bütün oyun vəziyyəti həmin hesabınkı ilə yenidən qurulur
export default function App() {
  const { user } = useAuth();
  return <Arena key={user?.id || 'guest'} />;
}

// Oyundakı daxil olmuş istifadəçinin tərəfi
const sideOf = (game, userId) => {
  const p = game?.stake?.players;
  if (!p) return null;
  if (p[1] === userId) return 1;
  if (p[-1] === userId) return -1;
  return null;
};

function Arena() {
  const { prefs, setPref } = usePrefs();
  const auth = useAuth();
  const { user, accounts } = auth;
  const [route, setRoute] = useState(parseRoute);
  const [setupReq, setSetupReq] = useState(null); // { n, initial, presetId, error } — Yeni oyun pəncərəsi

  useEffect(() => {
    const onHash = () => {
      setRoute(parseRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const titles = { home: 'Dama arena', oyna: 'Oyna · Dama arena', qaydalar: 'Qaydalar · Dama arena', magaza: 'Mağaza · Dama arena', ayarlar: 'Ayarlar · Dama arena' };
    document.title = titles[route];
  }, [route]);

  // Oyun vəziyyəti tətbiq səviyyəsində saxlanılır — səhifələr arasında keçəndə itmir
  const g = useDamaGame({
    defaultSetup: prefs.setup,
    active: route === 'oyna' && !!user,
    storageKey: user ? `game:${user.id}` : null,
    statsKey: user ? `stats:${user.id}` : null,
    // Oyun bitdi — ortadakı jetonlar qalibə (heç-heçədə hər kəsə geri)
    onFinish: (game) => auth.settle(game, { winner: game.result.winner }),
    needStake: !!user,
  });

  const gameRef = useRef(g.game);
  gameRef.current = g.game;

  const unfinished = g.game.stake && !g.game.result ? { moves: g.game.moves.length } : null;
  const opponentOf = (game) => {
    const side = sideOf(game, user?.id);
    const id = side ? game.stake.players[-side] : null;
    return id && id !== HOUSE ? id : null;
  };

  /**
   * Yeni oyunu başladır: əvvəlcə yarımçıq jetonlu oyunu bağlayır (gediş yoxdursa ləğv, varsa təslim),
   * sonra hər iki oyunçudan STAKE jeton götürür.
   */
  const beginGame = useCallback(
    (setupIn, opponentId = null) => {
      const setup = { ...prefs.setup, ...setupIn };
      const cur = gameRef.current;
      let closing = null;
      if (cur.stake && !cur.result) {
        closing = cur.moves.length === 0 ? { cancel: true } : { winner: -(sideOf(cur, user.id) || cur.humanSide) };
      }
      // Balans yoxlanışı köhnə oyunun qaytarılacaq jetonlarını da nəzərə alır
      const check = auth.placeStakes({ userId: user.id, opponentId, credits: closing ? settlementTx(cur, closing) : [] });
      if (!check.ok) return check;

      if (closing) {
        auth.settle(cur, closing);
        if (!closing.cancel) g.recordAbandoned(cur, { winner: closing.winner, reason: 'resign' });
      }
      const gameId = auth.chargeStakes({ userId: user.id, opponentId });
      setPref('setup', setup);
      g.newGame(setup, (humanSide) => ({
        id: gameId,
        each: STAKE,
        pot: STAKE * 2,
        players: { [humanSide]: user.id, [-humanSide]: opponentId || HOUSE },
      }));
      if (window.location.hash !== '#oyna') window.location.hash = 'oyna';
      return { ok: true };
    },
    [prefs.setup, setPref, g, auth, user],
  );

  const openSetup = useCallback(
    (overrides = {}, { presetId = null, error = '' } = {}) =>
      setSetupReq({ n: Date.now(), initial: { ...prefs.setup, ...overrides }, presetId, error }),
    [prefs.setup],
  );

  // Saytın hər yerindən gələn «oyna» istəyi
  const requestStart = useCallback(
    (overrides = {}, { opponentId = null } = {}) => {
      if (!user) {
        auth.openAuth('login');
        return;
      }
      const setup = { ...prefs.setup, ...overrides };
      // Dostla oyun rəqibin girişini, yarımçıq oyun isə təsdiq tələb edir — pəncərədə soruşuruq
      if ((setup.mode === 'local' && !opponentId) || (unfinished && unfinished.moves > 0)) {
        openSetup(setup, { presetId: opponentId });
        return;
      }
      const r = beginGame(setup, opponentId);
      if (!r.ok) openSetup(setup, { presetId: opponentId, error: r.error });
    },
    [user, auth, prefs.setup, unfinished, openSetup, beginGame],
  );

  const rematch = () => requestStart(g.game.setup, { opponentId: opponentOf(g.game) });
  const newGameDialog = () => openSetup(g.game.setup, { presetId: opponentOf(g.game) });

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#oyna" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-nar focus:px-3 focus:py-2">
        Oyuna keç
      </a>
      <Header route={route} />
      {route === 'home' && <Home stats={g.stats} onStart={requestStart} />}
      {route === 'oyna' && (
        <Play g={g} prefs={prefs} user={user} accounts={accounts} onNewGame={newGameDialog} onRematch={rematch} />
      )}
      {route === 'qaydalar' && <Rules theme={prefs.theme} onStart={requestStart} />}
      {route === 'magaza' && <Store />}
      {route === 'ayarlar' && <Settings prefs={prefs} setPref={setPref} hasGame={!!unfinished && unfinished.moves > 0} />}
      {route !== 'oyna' && <Footer />}

      {setupReq && user && (
        <SetupModal
          key={setupReq.n}
          open
          initial={setupReq.initial}
          user={user}
          unfinished={unfinished}
          preset={setupReq.presetId ? accounts[setupReq.presetId] : null}
          error={setupReq.error}
          verify={auth.verify}
          onClose={() => setSetupReq(null)}
          onStart={(setup, { opponentId }) => {
            const r = beginGame(setup, opponentId);
            if (r.ok) setSetupReq(null);
            return r;
          }}
        />
      )}
    </div>
  );
}
