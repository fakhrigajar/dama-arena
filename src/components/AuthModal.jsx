import { useEffect, useState } from 'react';
import { Modal } from './ui.jsx';
import { Coin } from './Coin.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { GIFT } from '../lib/accounts.js';

function Field({ id, label, type = 'text', value, onChange, autoComplete, hint }) {
  return (
    <label htmlFor={id} className="block">
      <span className="label">{label}</span>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 block h-12 w-full rounded-xl border border-white/10 bg-black/25 px-4 text-[16px] text-ivory outline-none transition placeholder:text-maple/35 focus:border-nar/70 focus:ring-2 focus:ring-nar/30"
      />
      {hint && <span className="mt-1 block text-[12px] text-maple/50">{hint}</span>}
    </label>
  );
}

// Daxil ol / Qeydiyyat — eyni pəncərədə iki tab
export default function AuthModal({ tab, onTab, onClose }) {
  const { login, register } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isRegister = tab === 'register';

  useEffect(() => {
    setError('');
    setPassword('');
    setPassword2('');
  }, [tab]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (isRegister && password !== password2) {
      setError('Parollar eyni deyil.');
      return;
    }
    setBusy(true);
    const r = isRegister ? await register(username, password) : await login(username, password);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setUsername('');
    setPassword('');
    setPassword2('');
    onClose();
  };

  return (
    <Modal open={!!tab} onClose={onClose} labelledBy="auth-title">
      <h2 id="auth-title" className="sr-only">
        {isRegister ? 'Qeydiyyat' : 'Daxil ol'}
      </h2>
      <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-black/25 p-1.5" role="tablist">
        {[
          ['login', 'Daxil ol'],
          ['register', 'Qeydiyyat'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => onTab(id)}
            className={`min-h-[44px] rounded-lg text-[15px] font-extrabold transition ${
              tab === id ? 'bg-ivory text-ebony shadow' : 'text-ivory/75 hover:bg-white/[0.06]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {isRegister && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#ffcf73]/25 bg-[#ffcf73]/[0.07] p-3 text-[14px] text-maple/85">
          <Coin className="h-8 w-8" />
          <span>
            Yeni hesaba ilk girişdə <b className="text-[#ffcf73]">{GIFT} jeton</b> hədiyyə. Hər oyun 10 jetondur — qalib ortadakı
            hamısını alır.
          </span>
        </div>
      )}

      <form className="space-y-4" onSubmit={submit} noValidate>
        <Field
          id="auth-user"
          label="İstifadəçi adı"
          value={username}
          onChange={setUsername}
          autoComplete="username"
          hint={isRegister ? '3–20 simvol: hərf, rəqəm və ya _' : undefined}
        />
        <Field
          id="auth-pass"
          label="Parol"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          hint={isRegister ? 'Ən azı 6 simvol' : undefined}
        />
        {isRegister && (
          <Field id="auth-pass2" label="Parolu təkrarla" type="password" value={password2} onChange={setPassword2} autoComplete="new-password" />
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-nar/15 px-3 py-2 text-[14px] font-semibold text-nar-light">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary w-full" disabled={busy || !username || !password}>
          {busy ? 'Yoxlanılır…' : isRegister ? 'Hesab yarat' : 'Daxil ol'}
        </button>
        <p className="text-center text-[13px] text-maple/50">
          Hesablar yalnız bu brauzerdə saxlanılır — başqa cihazda görünməyəcək.
        </p>
      </form>
    </Modal>
  );
}
