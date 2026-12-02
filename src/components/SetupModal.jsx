import { useState } from 'react';
import { Modal, Segmented } from './ui.jsx';
import { Coin } from './Coin.jsx';
import { STAKE } from '../lib/accounts.js';

function Input({ id, label, type = 'text', value, onChange, autoComplete }) {
  return (
    <label htmlFor={id} className="block">
      <span className="label">{label}</span>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 block h-11 w-full rounded-xl border border-white/10 bg-black/25 px-3.5 text-[16px] text-ivory outline-none transition focus:border-nar/70 focus:ring-2 focus:ring-nar/30"
      />
    </label>
  );
}

/**
 * Yeni oyun pəncərəsi.
 * user — daxil olmuş hesab (balans), unfinished — yarımçıq jetonlu oyun: null | { moves },
 * preset — əvvəlki oyunun rəqibi (dostla təkrar oyunda parolu yenidən soruşmuruq),
 * verify(username, password) — rəqibin hesabını yoxlayır,
 * onStart(setup, { opponentId }) → { ok, error }.
 */
export default function SetupModal({ open, initial, user, unfinished, preset, error: errorIn, verify, onClose, onStart }) {
  // Vəziyyət pəncərə açılanda bir dəfə qurulur — App hər açılışda yeni `key` verir
  const [s, setS] = useState(initial);
  const [oppName, setOppName] = useState('');
  const [oppPass, setOppPass] = useState('');
  const [usePreset, setUsePreset] = useState(!!preset);
  const [error, setError] = useState(errorIn || '');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setS((x) => ({ ...x, [k]: v }));

  const local = s.mode === 'local';
  const low = user && user.balance < STAKE && !(unfinished && unfinished.moves === 0);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    let opponentId = null;
    if (local) {
      if (usePreset && preset) opponentId = preset.id;
      else {
        if (!oppName || !oppPass) {
          setError('Rəqib öz hesabına daxil olmalıdır: istifadəçi adı və parol.');
          return;
        }
        setBusy(true);
        const r = await verify(oppName, oppPass);
        setBusy(false);
        if (!r.ok) {
          setError(`Rəqibin hesabı: ${r.error}`);
          return;
        }
        if (r.account.id === user.id) {
          setError('Öz hesabınla özünə qarşı oynaya bilməzsən — rəqib başqa hesabla daxil olmalıdır.');
          return;
        }
        opponentId = r.account.id;
      }
    }
    const r = onStart(s, { opponentId });
    if (r && !r.ok) setError(r.error);
  };

  return (
    <Modal open={open} onClose={onClose} title="Yeni oyun" labelledBy="setup-title">
      <form className="space-y-5" onSubmit={submit}>
        <Segmented
          name="mode"
          label="Rəqib"
          value={s.mode}
          onChange={set('mode')}
          options={[
            { value: 'ai', label: 'Kompüter' },
            { value: 'local', label: 'Dost', hint: 'bir ekranda' },
          ]}
        />

        {local && (
          <fieldset className="space-y-3 rounded-xl border border-white/10 bg-black/15 p-3.5">
            <legend className="label px-1">Rəqibin hesabı</legend>
            {usePreset && preset ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px]">
                  <b>{preset.username}</b> <span className="text-maple/60">· {preset.balance} jeton</span>
                </span>
                <button type="button" className="text-[14px] font-bold text-nar-light hover:text-ivory" onClick={() => setUsePreset(false)}>
                  Başqa rəqib
                </button>
              </div>
            ) : (
              <>
                <p className="text-[13px] text-maple/60">Dostun da {STAKE} jeton qoyur — öz hesabı ilə təsdiq etsin.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input id="opp-user" label="İstifadəçi adı" value={oppName} onChange={setOppName} autoComplete="off" />
                  <Input id="opp-pass" label="Parol" type="password" value={oppPass} onChange={setOppPass} autoComplete="off" />
                </div>
              </>
            )}
          </fieldset>
        )}

        <Segmented
          name="variant"
          label="Qaydalar"
          value={s.variant}
          onChange={set('variant')}
          options={[
            { value: 'russian', label: 'Rus daması', hint: 'uçan dama' },
            { value: 'english', label: 'Klassik', hint: 'ingilis daması' },
          ]}
        />
        {!local && (
          <Segmented
            name="level"
            label="Çətinlik"
            value={s.level}
            onChange={set('level')}
            options={[
              { value: 'easy', label: 'Asan' },
              { value: 'medium', label: 'Orta' },
              { value: 'hard', label: 'Çətin' },
            ]}
          />
        )}
        <Segmented
          name="side"
          label={local ? `${user?.username || 'Sənin'} daşları` : 'Sənin daşların'}
          value={s.side}
          onChange={set('side')}
          options={[
            { value: 'white', label: 'Ağ' },
            { value: 'black', label: 'Qara' },
            { value: 'random', label: 'Təsadüfi' },
          ]}
        />
        <Segmented
          name="clock"
          label="Saat (dəqiqə + hər gedişə saniyə)"
          value={s.clock}
          onChange={set('clock')}
          options={[
            { value: 'none', label: 'Yoxdur' },
            { value: 'blitz', label: '3+2' },
            { value: 'rapid', label: '5+3' },
            { value: 'classic', label: '10+5' },
          ]}
        />
        {s.clock !== 'none' && (
          <p className="text-[14px] text-maple/70">Saatlı oyunda gedişləri geri almaq olmur. Vaxtı bitən uduzur.</p>
        )}

        {/* Ortaya qoyulan jetonlar */}
        <div className="flex items-start gap-3 rounded-xl border border-[#ffcf73]/25 bg-[#ffcf73]/[0.07] p-3.5 text-[14px]">
          <Coin className="mt-0.5 h-7 w-7" />
          <div className="min-w-0">
            <p className="font-semibold text-ivory">
              Ortaya: {STAKE} + {STAKE} = {STAKE * 2} jeton
            </p>
            <p className="mt-0.5 text-maple/70">
              {local ? 'Hər oyunçu' : 'Sən və kompüter (onun payını bank qoyur)'} {STAKE} jeton qoyur. Qalib hamısını alır, heç-heçədə
              qaytarılır.
            </p>
            {user && (
              <p className={`mt-1 font-semibold ${low ? 'text-nar-light' : 'text-maple/60'}`}>
                Balansın: {user.balance} jeton{low ? ' — oyun üçün çatmır' : ''}
              </p>
            )}
            {low && (
              <a href="#magaza" onClick={onClose} className="mt-1 inline-flex font-extrabold text-[#ffcf73] hover:text-ivory">
                Mağazadan jeton al →
              </a>
            )}
          </div>
        </div>

        {unfinished && (
          <p className="rounded-xl border border-nar/40 bg-nar/10 p-3 text-[14px] text-maple/85">
            {unfinished.moves > 0 ? (
              <>
                <b className="text-ivory">Yarımçıq oyunun var.</b> Yeni oyun başlasa, o oyun təslim sayılacaq və ortadakı
                jetonlar rəqibə keçəcək.
              </>
            ) : (
              <>Hələ gediş edilməmiş oyun ləğv olunacaq, qoyulan jetonlar qaytarılacaq.</>
            )}
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-nar/15 px-3 py-2 text-[14px] font-semibold text-nar-light">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Ləğv et
          </button>
          <button type="submit" className="btn-primary" disabled={busy || low}>
            {busy ? 'Yoxlanılır…' : unfinished?.moves > 0 ? `Təslim ol və başla` : `Oyuna başla · ${STAKE} jeton`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
