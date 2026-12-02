import { useEffect, useRef } from 'react';

export default function MoveList({ moves, firstSide, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [moves.length]);

  const rows = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);
  const names = firstSide === 1 ? ['Ağ', 'Qara'] : ['Qara', 'Ağ'];

  return (
    <div className={`card flex flex-col overflow-hidden ${className}`}>
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <h3 className="text-[15px] font-medium">Gedişlər</h3>
        <span className="text-[13px] text-maple/60">{moves.length} gediş</span>
      </div>
      <div ref={ref} className="max-h-[220px] min-h-0 flex-1 overflow-y-auto px-2 py-2 lg:max-h-none">
        {rows.length === 0 ? (
          <p className="px-2 py-6 text-center text-[14px] text-maple/60">
            Hələ gediş edilməyib. İlk gedişi {names[0].toLowerCase()}lar edir.
          </p>
        ) : (
          <table className="w-full text-[14px]">
            <thead className="sr-only">
              <tr>
                <th>№</th>
                <th>{names[0]}</th>
                <th>{names[1]}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([a, b], i) => (
                <tr key={i} className="odd:bg-white/[0.025]">
                  <td className="w-10 rounded-l-md py-1 pl-2 text-maple/50 tabular-nums">{i + 1}.</td>
                  <MoveCell m={a} isLast={i * 2 === moves.length - 1} />
                  <MoveCell m={b} isLast={i * 2 + 1 === moves.length - 1} />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function MoveCell({ m, isLast }) {
  if (!m) return <td />;
  return (
    <td className="py-1 pr-2 last:rounded-r-md">
      <span
        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold tabular-nums ${
          isLast ? 'bg-nar/25 text-ivory' : 'text-ivory/85'
        } ${m.captures.length ? 'text-nar-light' : ''}`}
      >
        {m.notation}
        {m.promotes && (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-label="dama oldu">
            <path d="M2.5 8.2 7 12l5-7.2L17 12l4.5-3.8L19.4 18H4.6L2.5 8.2Z" fill="#ffcf73" />
          </svg>
        )}
      </span>
    </td>
  );
}
