import { Disc } from './Board.jsx';
import { LOW_TIME as LOW, formatTime } from './Clock.jsx';
import { Icon } from './ui.jsx';
import { Coin } from './Coin.jsx';

// Oyunçunun kvadrat avatarı: kompüter üçün çip ikonu, insan üçün öz rəngində daş
function Avatar({ info }) {
  return (
    <div
      className={`relative grid aspect-square w-[88px] place-items-center rounded-xl border transition ${
        info.active ? 'border-nar/50 bg-wine/80' : 'border-white/[0.07] bg-wine-deep/70'
      }`}
    >
      {info.ai ? (
        <>
          <Icon name="cpu" className="h-11 w-11 text-maple/70" />
          <span className="absolute -bottom-1.5 -right-1.5 h-7 w-7">
            <Disc p={info.side} className="!inset-0" />
          </span>
        </>
      ) : (
        <span className="relative h-14 w-14">
          <Disc p={info.side} className="!inset-0" />
        </span>
      )}
      {info.winner && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-[#ffcf73] px-2 py-0.5 text-[11px] font-extrabold text-ebony">
          Qalib
        </span>
      )}
    </div>
  );
}

function Identity({ info }) {
  return (
    <div className="mt-2 w-full text-center">
      <div className="truncate text-[15px] font-extrabold" title={info.name}>
        {info.name}
      </div>
      <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[12px] font-semibold text-maple/60">
        {info.thinking ? (
          <span className="inline-flex items-center gap-1 text-nar-light">
            Düşünür
            <span className="inline-flex gap-0.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1 w-1 animate-bounce rounded-full bg-nar-light" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </span>
          </span>
        ) : info.offline ? (
          <span className="inline-flex items-center gap-1.5 text-maple/55">
            <span className="h-2 w-2 rounded-full bg-maple/40" /> bağlantı kəsilib
          </span>
        ) : (
          <>
            <span className="relative h-3 w-3">
              <Disc p={info.side} className="!inset-0" />
            </span>
            {info.pieces} daş
            {info.captured > 0 && <span className="text-maple/45">· vurub {info.captured}</span>}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Saat qutusu. pointer — avatarın tərəfi ('up' rəqib, 'down' sən);
 * vaxt zolağı isə əks kənardadır, iki saatın arasında.
 */
function ClockBox({ info, base, pointer }) {
  const timed = info.time != null;
  const low = timed && info.time < LOW;
  const tone = info.active ? (low ? 'bg-nar text-white' : 'bg-ivory text-ebony') : 'bg-[#2c141b] text-ivory/45';
  const frac = timed && base ? Math.max(0, Math.min(1, info.time / base)) : 0;

  return (
    <div className="relative w-full">
      <span
        aria-hidden="true"
        className={`absolute left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 rounded-[3px] transition-colors ${tone} ${
          pointer === 'up' ? '-top-1.5' : '-bottom-1.5'
        }`}
      />
      <div className={`relative overflow-hidden rounded-xl transition-colors ${tone} ${info.active ? 'shadow-[0_12px_30px_-12px_rgba(0,0,0,.8)]' : ''}`}>
        {timed && (
          <span className={`absolute inset-x-0 h-1.5 bg-black/20 ${pointer === 'up' ? 'bottom-0' : 'top-0'}`}>
            <span
              // Layihənin vurğu rəngi (nar); vaxt azalanda qutunun özü nar olur, ona görə zolaq açıq rəngə keçir
              className={`block h-full transition-[width] duration-200 ease-linear ${info.active && low ? 'bg-ivory' : 'bg-nar'}`}
              style={{ width: `${frac * 100}%` }}
            />
          </span>
        )}
        <div className="grid h-[68px] place-items-center px-2 font-display text-[30px] font-medium tabular-nums">
          {formatTime(info.time)}
        </div>
      </div>
    </div>
  );
}

// Lövhənin solunda: yuxarıda rəqib, aşağıda sən — ortada hər ikisinin saatı.
// Saatsız oyunda saat qutuları ümumiyyətlə göstərilmir — yalnız oyunçuların məlumatı.
// pot — ortadakı jetonlar (oyunçuların «ortasında»), settled — artıq ödənib
export default function ClockColumn({ top, bottom, base, pot, settled = false, className = '' }) {
  const timed = top.time != null || bottom.time != null;
  return (
    <div className={`flex flex-col items-center ${className}`} aria-label={timed ? 'Oyunçular və saat' : 'Oyunçular'} role="group">
      <Avatar info={top} />
      <Identity info={top} />
      {timed && (
        <div className="mt-4 w-full">
          <ClockBox info={top} base={base} pointer="up" />
        </div>
      )}
      {pot ? (
        <div
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-extrabold tabular-nums ${
            timed ? 'my-3' : 'my-6'
          } ${settled ? 'border-white/10 text-maple/45' : 'border-[#ffcf73]/35 bg-[#ffcf73]/[0.08] text-[#ffcf73]'}`}
          title={settled ? 'Ortadakı jetonlar ödənildi' : 'Ortadakı jetonlar — qalib hamısını alır'}
        >
          <Coin className="h-4 w-4" /> {pot}
          <span className="sr-only">jeton ortada</span>
        </div>
      ) : (
        <div className={timed ? 'h-10' : 'h-12'} />
      )}
      {timed && (
        <div className="mb-4 w-full">
          <ClockBox info={bottom} base={base} pointer="down" />
        </div>
      )}
      <Avatar info={bottom} />
      <Identity info={bottom} />
    </div>
  );
}
