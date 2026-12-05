import { useState } from 'react';
import { Icon, Modal, Segmented } from './ui.jsx';
import { Coin } from './Coin.jsx';
import LevelPicker from './LevelPicker.jsx';
import { GIFT, POT, STAKE } from '../lib/economy.js';
import { ACCOUNTS, STORE } from '../config.js';

const VARIANTS = [
  { value: 'russian', label: 'Rus daması', hint: 'uçan dama' },
  { value: 'english', label: 'Klassik', hint: 'ingilis daması' },
];
const TIMED = [
  { value: 'blitz', label: '3+2' },
  { value: 'rapid', label: '5+3' },
  { value: 'classic', label: '10+5' },
];
const CLOCK_LABEL = 'Saat (dəqiqə + hər gedişə saniyə)';

/**
 * Yeni oyun pəncərəsi: onlayn və ya bu cihazda — botla, dostla. Jeton yalnız onlayn oyunda və yalnız
 * hesablar açıq olanda (src/config.js) qoyulur.
 * onlineActive — davam edən onlayn oyun var: o bitməyincə yeni oyun başlamır.
 */
export default function SetupModal({ initial, user, onlineActive, onClose, onStartLocal, onSeek, onInvite, onLogin, onResume }) {
  // Vəziyyət pəncərə açılanda bir dəfə qurulur — App hər açılışda yeni `key` verir
  const [s, setS] = useState(initial);
  const set = (k) => (v) => setS((x) => ({ ...x, [k]: v }));

  if (onlineActive) {
    return (
      <Modal open onClose={onClose} title="Onlayn oyun davam edir" labelledBy="setup-title">
        <p className="text-[16px] text-maple/80">
          Yeni oyuna başlamazdan əvvəl bu oyunu bitir: sona qədər oyna, heç-heçə təklif et və ya təslim ol.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Bağla
          </button>
          <button type="button" className="btn-primary" onClick={onResume}>
            Oyuna qayıt
          </button>
        </div>
      </Modal>
    );
  }

  const online = s.mode === 'online';
  const needLogin = ACCOUNTS && !user;
  const low = ACCOUNTS && !!user && user.balance < STAKE;

  const submit = (e) => {
    e.preventDefault();
    if (!online) return onStartLocal(s);
    if (needLogin) return onLogin('login');
    if (!low) onSeek(s.variant, s.onlineClock);
  };

  return (
    <Modal open onClose={onClose} title="Yeni oyun" labelledBy="setup-title">
      <form className="space-y-5" onSubmit={submit}>
        <Segmented
          name="mode"
          label="Rəqib"
          value={s.mode}
          onChange={set('mode')}
          options={[
            { value: 'online', label: 'Onlayn', hint: ACCOUNTS ? `${STAKE} jeton` : 'real rəqib' },
            { value: 'ai', label: 'Bot', hint: ACCOUNTS ? 'jetonsuz' : '10 səviyyə' },
            { value: 'local', label: 'Dost', hint: 'bir ekranda' },
          ]}
        />

        <Segmented name="variant" label="Qaydalar" value={s.variant} onChange={set('variant')} options={VARIANTS} />

        {s.mode === 'ai' && (
          <>
            <LevelPicker value={s.level} onChange={set('level')} />
            <Segmented
              name="side"
              label="Sənin daşların"
              value={s.side}
              onChange={set('side')}
              options={[
                { value: 'white', label: 'Ağ' },
                { value: 'black', label: 'Qara' },
                { value: 'random', label: 'Təsadüfi' },
              ]}
            />
          </>
        )}

        {online ? (
          <Segmented name="onlineClock" label={CLOCK_LABEL} value={s.onlineClock} onChange={set('onlineClock')} options={TIMED} />
        ) : (
          <>
            <Segmented
              name="clock"
              label={CLOCK_LABEL}
              value={s.clock}
              onChange={set('clock')}
              options={[{ value: 'none', label: 'Yoxdur' }, ...TIMED]}
            />
            {s.clock !== 'none' && (
              <p className="text-[14px] text-maple/70">Saatlı oyunda gedişləri geri almaq olmur. Vaxtı bitən uduzur.</p>
            )}
          </>
        )}

        {online &&
          ACCOUNTS &&
          (user ? (
            <div className="flex items-start gap-3 rounded-xl border border-[#ffcf73]/25 bg-[#ffcf73]/[0.07] p-3.5 text-[14px]">
              <Coin className="mt-0.5 h-7 w-7" />
              <div className="min-w-0">
                <p className="font-semibold text-ivory">
                  Ortaya: {STAKE} + {STAKE} = {POT} jeton
                </p>
                <p className="mt-0.5 text-maple/70">Hər oyunçu {STAKE} jeton qoyur. Qalib hamısını alır, heç-heçədə qaytarılır.</p>
                <p className={`mt-1 font-semibold ${low ? 'text-nar-light' : 'text-maple/60'}`}>
                  Balansın: {user.balance} jeton{low ? ' — oyun üçün çatmır' : ''}
                </p>
                {low && STORE && (
                  <a href="#magaza" onClick={onClose} className="mt-1 inline-flex font-extrabold text-[#ffcf73] hover:text-ivory">
                    Mağazadan jeton al →
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3.5 text-[14px]">
              <Icon name="globe" className="mt-0.5 h-6 w-6 shrink-0 text-nar-light" />
              <p className="text-maple/80">
                Onlayn oyun üçün hesaba daxil ol — balans və nəticələr hesabında saxlanılır. Yeni hesaba{' '}
                <b className="text-[#ffcf73]">{GIFT} jeton</b> hədiyyə.
              </p>
            </div>
          ))}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Ləğv et
          </button>
          {online && needLogin && (
            <>
              <button type="button" className="btn-ghost" onClick={() => onLogin('register')}>
                Hesab yarat
              </button>
              <button type="submit" className="btn-primary">
                Daxil ol
              </button>
            </>
          )}
          {online && !needLogin && (
            <>
              <button type="button" className="btn-ghost" disabled={low} onClick={() => onInvite(s.variant, s.onlineClock)}>
                <Icon name="users" /> Dostu dəvət et
              </button>
              <button type="submit" className="btn-primary" disabled={low}>
                <Icon name="globe" /> {ACCOUNTS ? `Rəqib tap · ${STAKE} jeton` : 'Rəqib tap'}
              </button>
            </>
          )}
          {!online && (
            <button type="submit" className="btn-primary">
              Oyuna başla
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
