import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_STORAGE_KEY, api, getToken, setToken } from '../lib/api.js';
import AuthModal from '../components/AuthModal.jsx';
import GiftModal from '../components/GiftModal.jsx';
import { ACCOUNTS } from '../config.js';

const AuthContext = createContext(null);

/**
 * Hesab: qeydiyyat, giriş, balans, mağaza alışı, statistika — hamısı serverdə.
 * ready — saxlanmış sessiya yoxlanılıb (o vaxta qədər «Daxil ol» düyməsi göstərilmir).
 * Hesablar bağlı olanda (src/config.js) user həmişə null-dur və giriş pəncərəsi açılmır.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(() => !ACCOUNTS || !getToken());
  const [modal, setModal] = useState(null); // 'login' | 'register' | null
  const [gift, setGift] = useState(null); // { username, amount }

  const loadMe = useCallback(() => {
    if (!ACCOUNTS || !getToken()) {
      setUser(null);
      setReady(true);
      return;
    }
    api('/api/me').then(
      (r) => {
        setUser(r.user);
        setReady(true);
      },
      (e) => {
        if (e.status === 401) {
          setToken(null);
          setUser(null);
        }
        setReady(true);
      },
    );
  }, []);

  useEffect(loadMe, [loadMe]);

  // Başqa vərəqdə daxil olanda / çıxanda burada da yenilənsin
  useEffect(() => {
    const onStorage = (e) => e.key === TOKEN_STORAGE_KEY && loadMe();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [loadMe]);

  const startSession = useCallback((r) => {
    setToken(r.token);
    setUser(r.user);
    if (r.gift) setGift({ username: r.user.username, amount: r.gift });
  }, []);

  const register = useCallback(
    async (username, password) => {
      try {
        startSession(await api('/api/register', { method: 'POST', body: { username, password } }));
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },
    [startSession],
  );

  const login = useCallback(
    async (username, password) => {
      try {
        startSession(await api('/api/login', { method: 'POST', body: { username, password } }));
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },
    [startSession],
  );

  const logout = useCallback(() => {
    api('/api/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
  }, []);

  // Mağaza alışı — yeni balans serverdən gəlir
  const purchase = useCallback(async (packId) => {
    const r = await api('/api/purchase', { method: 'POST', body: { packId } });
    setUser(r.user);
    return r;
  }, []);

  // Botla və dostla oyunun nəticəsi hesabın statistikasına yazılır
  const recordGame = useCallback(
    (entry) =>
      api('/api/stats', { method: 'POST', body: entry }).then(
        (r) => setUser((u) => (u ? { ...u, stats: r.stats } : u)),
        () => {},
      ),
    [],
  );

  // Server onlayn oyundan sonra yeni balansı göndərir
  const updateUser = useCallback((next) => setUser((u) => (u && next && u.id === next.id ? next : u)), []);

  const value = useMemo(
    () => ({
      user,
      ready,
      register,
      login,
      logout,
      purchase,
      recordGame,
      updateUser,
      openAuth: (tab = 'login') => ACCOUNTS && setModal(tab),
    }),
    [user, ready, register, login, logout, purchase, recordGame, updateUser],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {ACCOUNTS && <AuthModal tab={modal} onTab={setModal} onClose={() => setModal(null)} />}
      {ACCOUNTS && <GiftModal gift={gift} onClose={() => setGift(null)} />}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
