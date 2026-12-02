import { useRef, useState } from 'react';
import { isDark, isKing, sqName } from '../game/engine.js';

const NONE = new Set();
const FILES = 'abcdefgh';

// Rəngi daş mövzusundan gəlir (.disc-white/.disc-black .crown → color)
export function Crown() {
  return (
    <svg className="crown" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 8.2 7 12l5-7.2L17 12l4.5-3.8L19.4 18H4.6L2.5 8.2Z" fill="currentColor" />
      <rect x="4.6" y="19.2" width="14.8" height="2.4" rx="1.2" fill="currentColor" />
      <circle cx="12" cy="4" r="1.6" fill="currentColor" />
    </svg>
  );
}

// Daşın özü — həm lövhədə, həm tablolarda istifadə olunur
export function Disc({ p, selected = false, dragging = false, className = '' }) {
  const white = p > 0;
  const state = dragging ? 'is-dragging' : selected ? 'is-selected' : '';
  return (
    <div className={`disc ${white ? 'disc-white' : 'disc-black'} ${state} ${className}`}>
      {isKing(p) && <Crown />}
    </div>
  );
}

function pieceLabel(p) {
  if (!p) return '';
  return `${p > 0 ? 'ağ' : 'qara'} ${isKing(p) ? 'dama' : 'daş'}`;
}

/**
 * Lövhə komponenti.
 * marks: { last, path, hops, finals, movable, hint, highlight: Set<number>, selected: number|null, forced: bool }
 * arrows: [{ path: number[], tone: 'hint' | 'nar' }]
 * Daşları həm kliklə, həm sürükləməklə (siçan və toxunuş) oynamaq olur:
 * sürüklənən daş buraxılanda onSquare(xana, { dropped: true }) çağırılır.
 */
export default function Board({
  board,
  ids,
  flipped = false,
  theme = 'qoz',
  coords = true,
  interactive = false,
  onSquare,
  marks = {},
  anim = null,
  arrows = [],
  small = false,
  className = '',
  ariaLabel = 'Dama lövhəsi',
}) {
  const {
    last = NONE,
    path = NONE,
    hops = NONE,
    finals = NONE,
    movable = NONE,
    hint = NONE,
    highlight = NONE,
    selected = null,
    forced = false,
  } = marks;

  const disp = (sq) => {
    const r = sq >> 3;
    const c = sq & 7;
    return flipped ? [7 - r, 7 - c] : [r, c];
  };

  // ——— Sürükləmə ———
  const gridRef = useRef(null);
  const pressRef = useRef(null); // { sq, pointerId, x0, y0, rect, selectedOnDown, started }
  const suppressClick = useRef({ sq: null, until: 0 }); // yalnız basılan xananın öz klikini udur
  const [drag, setDrag] = useState(null); // { sq, x, y, size } — lövhəyə nisbətən piksel

  const midCapture = path.size > 0;
  const canDrag = (sq) =>
    interactive && !anim && !!board[sq] && (selected === sq || (!midCapture && movable.has(sq)));

  const squareAt = (x, y, size) => {
    const dc = Math.floor(x / size);
    const dr = Math.floor(y / size);
    if (dc < 0 || dc > 7 || dr < 0 || dr > 7) return null;
    return (flipped ? 7 - dr : dr) * 8 + (flipped ? 7 - dc : dc);
  };

  const onPointerDown = (e, sq) => {
    if (e.button !== 0 || !canDrag(sq) || !gridRef.current) return;
    const rect = gridRef.current.getBoundingClientRect();
    // Seçilməmiş daşı götürəndə dərhal seçirik ki, mümkün gedişlər sürükləyərkən görünsün
    const selectedOnDown = selected !== sq;
    if (selectedOnDown) onSquare?.(sq);
    pressRef.current = { sq, pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, rect, selectedOnDown, started: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const p = pressRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    if (!p.started) {
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 5) return;
      p.started = true;
    }
    setDrag({ sq: p.sq, x: e.clientX - p.rect.left, y: e.clientY - p.rect.top, size: p.rect.width / 8 });
  };

  const endPress = (e, cancelled = false) => {
    const p = pressRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    pressRef.current = null;
    // Sürükləmədən və ya seçimdən sonra gələn klik seçimi geri qaytarmasın
    if (p.started || p.selectedOnDown) suppressClick.current = { sq: p.sq, until: performance.now() + 500 };
    if (!p.started) return;
    setDrag(null);
    if (cancelled) return;
    const size = p.rect.width / 8;
    const t = squareAt(e.clientX - p.rect.left, e.clientY - p.rect.top, size);
    // Qanunsuz xanaya buraxılan daş öz yerinə qayıdır
    if (t !== null && t !== p.sq && (hops.has(t) || finals.has(t))) onSquare?.(t, { dropped: true });
  };

  const over = drag ? squareAt(drag.x, drag.y, drag.size) : null;

  const squares = [];
  for (let dr = 0; dr < 8; dr++) {
    for (let dc = 0; dc < 8; dc++) {
      const r = flipped ? 7 - dr : dr;
      const c = flipped ? 7 - dc : dc;
      squares.push({ sq: r * 8 + c, dark: isDark(r, c) });
    }
  }

  const pieces = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const id = ids ? ids[sq] : sq + 1;
    pieces.push({ id, p, sq: anim && anim.id === id ? anim.sq : sq, home: sq });
  }
  pieces.sort((a, b) => a.id - b.id);

  const pad = small ? '[--pad:10px] sm:[--pad:12px]' : '[--pad:16px] sm:[--pad:24px]';
  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const files = flipped ? [...FILES].reverse() : [...FILES];

  return (
    <div className={`board-frame theme-${theme} relative select-none p-[var(--pad)] ${pad} ${className}`}>
      <div
        ref={gridRef}
        className={`relative grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-[6px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.35)] ${
          drag ? 'board-dragging' : ''
        }`}
        role="grid"
        aria-label={ariaLabel}
      >
        {squares.map(({ sq, dark }) => {
          if (!dark) return <div key={sq} className="sq-light" aria-hidden="true" />;
          const clickable = interactive && (movable.has(sq) || hops.has(sq) || finals.has(sq) || selected !== null);
          const draggable = canDrag(sq);
          const p = board[sq];
          return (
            <button
              key={sq}
              type="button"
              tabIndex={interactive && (movable.has(sq) || hops.has(sq) || finals.has(sq)) ? 0 : -1}
              disabled={!interactive}
              onClick={() => {
                // Daşı götürəndə seçim pointerdown-da olur — həmin xananın ardınca gələn kliki seçimi geri qaytarmasın.
                // Başqa xanaya tez klik (gedişin hədəfi) udulmur.
                const sup = suppressClick.current;
                if (sup.sq === sq && performance.now() < sup.until) return;
                onSquare?.(sq);
              }}
              onPointerDown={(e) => onPointerDown(e, sq)}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => endPress(e)}
              onPointerCancel={(e) => endPress(e, true)}
              onLostPointerCapture={(e) => endPress(e, true)}
              style={draggable ? { touchAction: 'none' } : undefined}
              aria-label={`${sqName(sq)}${p ? ', ' + pieceLabel(p) : ''}${hops.has(sq) || finals.has(sq) ? ', gediş mümkündür' : ''}`}
              className={`sq-dark relative outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-nar-light ${
                draggable ? 'cursor-grab' : clickable ? 'cursor-pointer' : 'cursor-default'
              } ${movable.has(sq) ? 'hover:brightness-125' : ''}`}
            >
              {last.has(sq) && <span className="absolute inset-0 bg-[#ffcf73]/30" />}
              {highlight.has(sq) && <span className="absolute inset-0 bg-[#ffcf73]/40" />}
              {path.has(sq) && <span className="absolute inset-0 bg-nar/30" />}
              {selected === sq && <span className="absolute inset-0 bg-nar/40" />}
              {hint.has(sq) && (
                <span className="absolute inset-[5%] animate-pop rounded-md border-2 border-dashed border-ivory/90" />
              )}
              {hops.has(sq) && (
                // inset ilə mərkəzlənir: animate-pop `transform`-u əvəz etdiyi üçün translate ilə mərkəzləmək olmur
                <span className="absolute inset-[35%] animate-pop rounded-full bg-nar shadow-[0_0_0_5px_rgba(224,48,74,.28)]" />
              )}
              {finals.has(sq) && !hops.has(sq) && (
                <span className="absolute inset-[14%] animate-pop rounded-full border-[3px] border-nar/80" />
              )}
              {over === sq && (hops.has(sq) || finals.has(sq)) && (
                <span className="absolute inset-0 bg-nar/25 shadow-[inset_0_0_0_3px_rgba(255,107,127,.85)]" />
              )}
            </button>
          );
        })}

        {/* Daşlar qatı */}
        <div className="pointer-events-none absolute inset-0">
          {pieces.map(({ id, p, sq, home }) => {
            const [dr, dc] = disp(sq);
            const removed = anim?.removed.includes(id);
            const moving = anim?.id === id;
            const dragged = !anim && drag?.sq === home;
            return (
              <div
                key={id}
                className="piece"
                style={
                  dragged
                    ? {
                        // Barmağın/kursorun altında, keçidsiz izləyir
                        transform: `translate(${drag.x - drag.size / 2}px, ${drag.y - drag.size / 2}px)`,
                        transition: 'none',
                        zIndex: 20,
                      }
                    : {
                        transform: `translate(${dc * 100}%, ${dr * 100}%)`,
                        opacity: removed ? 0 : 1,
                        zIndex: moving ? 6 : 2,
                      }
                }
              >
                <Disc
                  p={p}
                  selected={!anim && selected === home}
                  dragging={dragged}
                  className={removed ? 'scale-50' : ''}
                />
                {forced && !anim && movable.has(home) && selected !== home && (
                  <span className="absolute inset-[10%] animate-pulseRing rounded-full" />
                )}
              </div>
            );
          })}
        </div>

        {/* Oxlar (ipucu, qaydalar diaqramları) */}
        {arrows.length > 0 && (
          <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 8 8" aria-hidden="true">
            <defs>
              {['hint', 'nar'].map((t) => (
                <marker
                  key={t}
                  id={`arrow-${t}`}
                  viewBox="0 0 10 10"
                  refX="5"
                  refY="5"
                  markerWidth="3.2"
                  markerHeight="3.2"
                  orient="auto-start-reverse"
                >
                  <path d="M0 0 10 5 0 10z" fill={t === 'hint' ? '#fbf3e4' : '#e0304a'} />
                </marker>
              ))}
            </defs>
            {arrows.map((a, i) => {
              const pts = a.path
                .map((s) => {
                  const [dr, dc] = disp(s);
                  return `${dc + 0.5},${dr + 0.5}`;
                })
                .join(' ');
              const tone = a.tone || 'nar';
              return (
                <polyline
                  key={i}
                  points={pts}
                  fill="none"
                  stroke={tone === 'hint' ? '#fbf3e4' : '#e0304a'}
                  strokeOpacity=".92"
                  strokeWidth=".14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  markerEnd={`url(#arrow-${tone})`}
                />
              );
            })}
          </svg>
        )}
      </div>

      {coords && (
        <>
          <div className="pointer-events-none absolute bottom-[var(--pad)] left-0 top-[var(--pad)] flex w-[var(--pad)] flex-col">
            {ranks.map((n) => (
              <span key={n} className="grid flex-1 place-items-center text-[11px] font-semibold text-[color:var(--frame-ink)] opacity-70 sm:text-[13px]">
                {n}
              </span>
            ))}
          </div>
          <div className="pointer-events-none absolute bottom-0 left-[var(--pad)] right-[var(--pad)] flex h-[var(--pad)]">
            {files.map((f) => (
              <span key={f} className="grid flex-1 place-items-center text-[11px] font-semibold text-[color:var(--frame-ink)] opacity-70 sm:text-[13px]">
                {f}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
