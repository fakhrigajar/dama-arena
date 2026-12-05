import { Modal } from './ui.jsx';
import { Coin } from './Coin.jsx';
import { POT, STAKE } from '../lib/economy.js';

// İlk girişdə bir dəfə göstərilir
export default function GiftModal({ gift, onClose }) {
  return (
    <Modal open={!!gift} onClose={onClose} labelledBy="gift-title">
      {gift && (
        <div className="text-center">
          <div className="relative mx-auto mb-5 h-24 w-32" aria-hidden="true">
            <Coin className="absolute left-2 top-6 h-16 w-16 -rotate-12" />
            <Coin className="absolute right-2 top-6 h-16 w-16 rotate-12" />
            {/* animate-pop transform-u əvəz edir — mərkəzləmə translate ilə yox, mx-auto ilə */}
            <Coin className="absolute inset-x-0 top-0 mx-auto h-20 w-20 animate-pop" />
          </div>
          <p className="text-[15px] font-semibold text-maple/70">Xoş gəldin, {gift.username}!</p>
          <h2 id="gift-title" className="mt-1 text-[30px] font-medium sm:text-[36px]">
            Giriş hədiyyəsi
          </h2>
          <p className="mt-2 font-display text-[44px] font-bold leading-none text-[#ffcf73]">+{gift.amount}</p>
          <p className="mt-1 text-[15px] text-maple/70">jeton balansına əlavə olundu</p>
          <p className="mx-auto mt-4 max-w-[360px] text-[14px] text-maple/60">
            Onlayn oyunda hər oyunçu ortaya {STAKE} jeton qoyur — qalib {POT} jetonu alır, heç-heçədə jetonlar qaytarılır. Botla
            oyun pulsuzdur.
          </p>
          <div className="mt-6 grid gap-2 min-[420px]:grid-cols-2">
            <a href="#oyna" className="btn-primary" onClick={onClose}>
              Oynamağa başla
            </a>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Bağla
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
