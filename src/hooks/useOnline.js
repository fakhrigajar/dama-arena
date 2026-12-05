import { useCallback, useEffect, useRef, useState } from 'react';
import { connect } from '../lib/socket.js';
import { getToken, guestToken } from '../lib/api.js';
import { ACCOUNTS } from '../config.js';

const IDLE = { status: 'idle' };

/**
 * Onlayn serverlə bağlantı: lobbi (axtarış, dəvət), cari onlayn oyun və əmrlər.
 * userId — daxil olmuş hesab (yoxdursa, bağlantı açılmır; dəyişəndə yenidən qoşulur).
 * Hesablar bağlı olanda (src/config.js) bağlantı həmişə açıqdır: oyunçunu bu brauzerin qonaq açarı tanıdır.
 * onUser — server yeni balans göndərəndə; onAuthFail — sessiya keçərsizdir.
 */
export function useOnline({ userId, onUser, onAuthFail }) {
  const who = ACCOUNTS ? userId : 'guest';
  const [conn, setConn] = useState('idle'); // 'connecting' | 'open' | 'closed'
  const [lobby, setLobby] = useState(IDLE);
  const [game, setGame] = useState(null); // serverin oyun vəziyyəti + at (alındığı an)
  const [synced, setSynced] = useState(false); // server cari vəziyyəti ən azı bir dəfə göndərib
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(null); // dəvət kodu
  const sock = useRef(null);
  const handlers = useRef({ onUser, onAuthFail });
  handlers.current = { onUser, onAuthFail };

  useEffect(() => {
    if (!who) return undefined;
    const s = connect({
      onOpen: (sendNow) => sendNow({ t: 'hello', token: ACCOUNTS ? getToken() : guestToken() }),
      onStatus: setConn,
      onMessage: (m) => {
        switch (m.t) {
          case 'welcome':
          case 'user':
            handlers.current.onUser?.(m.user);
            break;
          case 'lobby':
            setLobby(m.lobby || IDLE);
            break;
          case 'game':
            setGame(m.game ? { ...m.game, at: Date.now(), rejected: !!m.rejected } : null);
            setSynced(true);
            if (m.game) setJoining(null);
            break;
          case 'error':
            setError(m.message);
            setJoining(null);
            break;
          case 'auth':
            handlers.current.onAuthFail?.();
            break;
          default:
        }
      },
    });
    sock.current = s;
    return () => {
      s.close();
      sock.current = null;
      setConn('idle');
      setLobby(IDLE);
      setGame(null);
      setSynced(false);
      setJoining(null);
    };
  }, [who]);

  const send = useCallback((msg) => sock.current?.send(msg), []);
  const act = useCallback(
    (t) =>
      (fields = {}) => {
        setError(null);
        send({ t, ...fields });
      },
    [send],
  );
  // Yeni oyun axtaranda bitmiş oyun ekrandan gedir (server də oyunçunu həmin otaqdan çıxarır)
  const dropFinished = useCallback(() => setGame((g) => (g && g.result ? null : g)), []);

  return {
    conn,
    lobby,
    game,
    synced,
    error,
    joining,
    clearError: useCallback(() => setError(null), []),
    seek: useCallback(
      (variant, clock) => {
        dropFinished();
        act('seek')({ variant, clock });
      },
      [act, dropFinished],
    ),
    invite: useCallback(
      (variant, clock) => {
        dropFinished();
        act('invite')({ variant, clock });
      },
      [act, dropFinished],
    ),
    join: useCallback(
      (code) => {
        setJoining(code);
        act('join')({ code });
      },
      [act],
    ),
    cancel: useCallback(() => act('cancel')(), [act]),
    move: useCallback((gameId, ply, path) => send({ t: 'move', gameId, ply, path }), [send]),
    resign: useCallback((gameId) => act('resign')({ gameId }), [act]),
    draw: useCallback((gameId) => act('draw')({ gameId }), [act]),
    drawDecline: useCallback((gameId) => act('drawDecline')({ gameId }), [act]),
    rematch: useCallback((gameId) => act('rematch')({ gameId }), [act]),
    rematchDecline: useCallback((gameId) => act('rematchDecline')({ gameId }), [act]),
    leave: useCallback(() => act('leave')(), [act]),
  };
}
