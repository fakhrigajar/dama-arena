import { Disc } from './Board.jsx';
import { Icon } from './ui.jsx';
import AccountMenu from './AccountMenu.jsx';
import { ACCOUNTS, STORE } from '../config.js';

// collapse: dar ekranda yalnız nişan (başlıqda yer azdır)
export function Logo({ className = '', collapse = false }) {
  return (
    <a href="#" className={`group flex items-center gap-2.5 ${className}`} aria-label="Dama arena — ana səhifə">
      <span className="relative h-9 w-9" data-pieces="klassik">
        <span className="absolute left-0 top-1 h-7 w-7">
          <Disc p={-1} className="!inset-0" />
        </span>
        <span className="absolute bottom-0 right-0 h-7 w-7 transition group-hover:-translate-y-0.5">
          <Disc p={2} className="!inset-0" />
        </span>
      </span>
      <span className={`whitespace-nowrap font-display text-[17px] font-bold tracking-tight ${collapse ? 'hidden sm:inline' : ''}`}>
        Dama <span className="text-nar">arena</span>
      </span>
    </a>
  );
}

// Dar ekranda yer azdır: mətn əvəzinə ikon (iconOnly — ikonun gizləndiyi, mətnin göründüyü ölçü)
const NAV = [
  { id: 'home', href: '#', label: 'Ana səhifə', li: 'hidden lg:block' },
  { id: 'oyna', href: '#oyna', label: 'Oyna', icon: 'swords', iconCls: 'sm:hidden', textCls: 'sr-only sm:not-sr-only' },
  { id: 'qaydalar', href: '#qaydalar', label: 'Qaydalar', icon: 'rules', iconCls: 'sm:hidden', textCls: 'sr-only sm:not-sr-only' },
  { id: 'magaza', href: '#magaza', label: 'Mağaza', icon: 'bag', iconCls: 'lg:hidden', textCls: 'sr-only lg:not-sr-only' },
  { id: 'ayarlar', href: '#ayarlar', label: 'Ayarlar', icon: 'sliders', iconCls: 'lg:hidden', textCls: 'sr-only lg:not-sr-only' },
].filter((n) => STORE || n.id !== 'magaza');

export function Header({ route }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-night/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        {/* Hesab düyməsi olmayanda telefonda da tam ad yerləşir */}
        <Logo collapse={ACCOUNTS} />
        <div className="flex items-center gap-1.5 sm:gap-3">
        <nav aria-label="Əsas menyu">
          <ul className="flex items-center gap-0.5 sm:gap-1">
            {NAV.map((n) => {
              const on = route === n.id;
              return (
                <li key={n.id} className={n.li || ''}>
                  <a
                    href={n.href}
                    aria-current={on ? 'page' : undefined}
                    className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-2 rounded-lg px-2.5 text-[15px] sm:px-3 font-semibold transition ${
                      on ? 'bg-white/[0.08] text-ivory' : 'text-maple/70 hover:text-ivory'
                    }`}
                  >
                    {n.icon && <Icon name={n.icon} className={`h-5 w-5 ${n.iconCls}`} />}
                    <span className={n.textCls}>{n.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        {ACCOUNTS && <AccountMenu />}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.06] bg-wine-deep/50">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Logo />
          <p className="mt-2 max-w-[420px] text-[14px] text-maple/60">
            Onlayn dama: real rəqiblər, on səviyyəli bot və dostla bir ekranda oyun. Reklam yoxdur.
          </p>
        </div>
        <nav aria-label="Alt menyu" className="flex flex-wrap gap-x-5 gap-y-2 text-[14px] font-semibold text-maple/70">
          <a className="hover:text-ivory" href="#oyna">
            Oyna
          </a>
          <a className="hover:text-ivory" href="#qaydalar">
            Qaydalar
          </a>
          {STORE && (
            <a className="hover:text-ivory" href="#magaza">
              Mağaza
            </a>
          )}
          <a className="hover:text-ivory" href="#ayarlar">
            Ayarlar
          </a>
          <span className="text-maple/40">© {new Date().getFullYear()} Dama arena</span>
        </nav>
      </div>
    </footer>
  );
}
