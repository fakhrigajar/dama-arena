import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  GIFT,
  STAKE,
  HOUSE,
  USERNAME_RE,
  applyTransactions,
  findByName,
  hashPassword,
  loadAccounts,
  loadSession,
  loadSettled,
  makeSalt,
  markSettled,
  newId,
  normName,
  saveAccounts,
  saveSession,
} from '../lib/accounts.js';
import AuthModal from '../components/AuthModal.jsx';
import GiftModal from '../components/GiftModal.jsx';

const AuthContext = createContext(null);

/**
 * Oyunun nəticəsinə görə jeton köçürmələri (hələ tətbiq olunmur — əvvəlcə yoxlamaq üçün də lazımdır).
 * outcome: { winner: 1 | -1 | 0 } və ya { cancel: true } (heç bir gediş olmadan ləğv)
 */
export function settlementTx(game, outcome) {
  const st = game?.stake;
  if (!st) return [];
  const gameId = st.id;
  if (outcome.cancel || outcome.winner === 0) {
    const label = outcome.cancel ? 'Oyun ləğv olundu — jeton qaytarıldı' : 'Heç-heçə — jeton qaytarıldı';
    return [1, -1]
      .map((side) => st.players[side])
      .filter((id) => id && id !== HOUSE)
      .map((id) => ({ id, delta: st.each, type: 'refund', label, gameId }));
  }
  const winnerId = st.players[outcome.winner];
  if (!winnerId || winnerId === HOUSE) return [];
  return [{ id: winnerId, delta: st.pot, type: 'win', label: 'Qələbə — ortadakı jetonlar', gameId }];
}

export function AuthProvider({ children }) {
  const [accounts, setAccounts] = useState(loadAccounts);
  const [sessionId, setSessionId] = useState(loadSession);
  const [modal, setModal] = useState(null); // 'login' | 'register' | null
  const [gift, setGift] = useState(null); // hədiyyə pəncərəsi: { username, amount }

  const user = (sessionId && accounts[sessionId]) || null;

  // Başqa vərəqdə dəyişiklik olsa, burada da yenilənsin
  useEffect(() => {
    const onStorage = (e) => {
      if (!e.key || !e.key.startsWith('dama-arena:')) return;
      setAccounts(loadAccounts());
      setSessionId(loadSession());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const signIn = useCallback((id) => {
    saveSession(id);
    setSessionId(id);
    // Giriş hədiyyəsi — hər hesaba yalnız bir dəfə
    const acc = loadAccounts()[id];
    if (acc && !acc.giftClaimed) {
      const all = applyTransactions([{ id, delta: GIFT, type: 'gift', label: 'Giriş hədiyyəsi' }]);
      all[id].giftClaimed = true;
      saveAccounts(all);
      setAccounts(all);
      setGift({ username: acc.username, amount: GIFT });
    } else setAccounts(loadAccounts());
  }, []);

  const register = useCallback(
    async (username, password) => {
      const name = username.trim();
      if (!USERNAME_RE.test(name)) return { ok: false, error: 'İstifadəçi adı 3–20 simvol olmalıdır: hərf, rəqəm və ya _.' };
      if (password.length < 6) return { ok: false, error: 'Parol ən azı 6 simvol olmalıdır.' };
      if (findByName(loadAccounts(), name)) return { ok: false, error: 'Bu istifadəçi adı artıq tutulub.' };
      const salt = makeSalt();
      const hash = await hashPassword(password, salt);
      const all = loadAccounts();
      if (findByName(all, name)) return { ok: false, error: 'Bu istifadəçi adı artıq tutulub.' };
      const id = newId();
      all[id] = { id, username: name, key: normName(name), salt, hash, balance: 0, giftClaimed: false, createdAt: Date.now(), ledger: [] };
      saveAccounts(all);
      signIn(id);
      return { ok: true };
    },
    [signIn],
  );

  // Parolu yoxlayır, sessiyanı dəyişmir (dostla oyunda rəqibin təsdiqi üçün də)
  const verify = useCallback(async (username, password) => {
    const acc = findByName(loadAccounts(), username);
    if (!acc) return { ok: false, error: 'Belə istifadəçi yoxdur.' };
    if ((await hashPassword(password, acc.salt)) !== acc.hash) return { ok: false, error: 'Parol yanlışdır.' };
    return { ok: true, account: acc };
  }, []);

  const login = useCallback(
    async (username, password) => {
      const r = await verify(username, password);
      if (r.ok) signIn(r.account.id);
      return r;
    },
    [verify, signIn],
  );

  const logout = useCallback(() => {
    saveSession(null);
    setSessionId(null);
  }, []);

  // Yeni oyun: hər iki oyunçudan STAKE jeton (kompüterin payını bank qoyur)
  const placeStakes = useCallback(({ userId, opponentId, credits = [] }) => {
    const all = loadAccounts();
    const plus = (id) => credits.filter((t) => t.id === id).reduce((n, t) => n + t.delta, 0);
    const u = all[userId];
    if (!u) return { ok: false, error: 'Hesab tapılmadı.' };
    if (u.balance + plus(userId) < STAKE)
      return { ok: false, error: `Jetonun çatmır: oyun üçün ${STAKE} jeton lazımdır, balansında ${u.balance} var.` };
    if (opponentId) {
      const o = all[opponentId];
      if (!o) return { ok: false, error: 'Rəqibin hesabı tapılmadı.' };
      if (o.balance + plus(opponentId) < STAKE)
        return { ok: false, error: `${o.username} hesabında jeton çatmır (${o.balance}).` };
    }
    return { ok: true };
  }, []);

  const chargeStakes = useCallback(({ userId, opponentId }) => {
    const gameId = newId();
    const tx = [{ id: userId, delta: -STAKE, type: 'stake', label: 'Oyuna qoyuldu', gameId }];
    if (opponentId) tx.push({ id: opponentId, delta: -STAKE, type: 'stake', label: 'Oyuna qoyuldu', gameId });
    setAccounts(applyTransactions(tx));
    return gameId;
  }, []);

  // Mağazadan alınan jetonları balansa yazır (ödəniş təsdiqləndikdən sonra çağırılır)
  const creditPurchase = useCallback((userId, pack, orderId) => {
    setAccounts(
      applyTransactions([{ id: userId, delta: pack.tokens, type: 'purchase', label: `Mağaza: ${pack.tokens} jeton`, gameId: orderId }]),
    );
  }, []);

  // Nəticəni ödəyir — hər oyun yalnız bir dəfə
  const settle = useCallback((game, outcome) => {
    const st = game?.stake;
    if (!st || loadSettled().includes(st.id)) return;
    markSettled(st.id);
    setAccounts(applyTransactions(settlementTx(game, outcome)));
  }, []);

  const value = useMemo(
    () => ({
      user,
      accounts,
      register,
      login,
      verify,
      logout,
      placeStakes,
      chargeStakes,
      settle,
      creditPurchase,
      openAuth: (tab = 'login') => setModal(tab),
    }),
    [user, accounts, register, login, verify, logout, placeStakes, chargeStakes, settle, creditPurchase],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthModal tab={modal} onTab={setModal} onClose={() => setModal(null)} />
      <GiftModal gift={gift} onClose={() => setGift(null)} />
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
