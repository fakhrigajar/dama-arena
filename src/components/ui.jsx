import { useEffect, useRef } from 'react';

export function Modal({ open, onClose, title, children, labelledBy = 'modal-title' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    const first = ref.current?.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
    first?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="card relative max-h-[92svh] w-full max-w-[520px] animate-rise overflow-y-auto border-white/10 bg-wine-deep p-5 sm:p-7"
      >
        {title && (
          <h2 id={labelledBy} className="mb-5 text-[24px] font-medium sm:text-[28px]">
            {title}
          </h2>
        )}
        {children}
      </div>
    </div>
  );
}

export function Segmented({ label, value, options, onChange, name }) {
  return (
    <fieldset className="space-y-2">
      <legend className="label mb-2">{label}</legend>
      <div className="grid gap-1.5 rounded-xl bg-black/25 p-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <label
              key={o.value}
              className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-nar-light ${
                on ? 'bg-ivory text-ebony shadow' : 'text-ivory/80 hover:bg-white/[0.06]'
              }`}
            >
              <input
                type="radio"
                className="sr-only"
                name={name}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
              />
              <span className="text-[14px] font-extrabold leading-tight">{o.label}</span>
              {o.hint && <span className={`text-[12px] leading-tight ${on ? 'text-ebony/60' : 'text-maple/50'}`}>{o.hint}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Toggle({ label, checked, onChange, id }) {
  return (
    <label htmlFor={id} className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
      <span className="text-[15px] font-semibold">{label}</span>
      <span className="relative">
        <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-7 w-12 rounded-full bg-white/15 transition peer-checked:bg-nar peer-focus-visible:ring-2 peer-focus-visible:ring-nar-light" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-ivory shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function Icon({ name, className = 'h-5 w-5' }) {
  const paths = {
    undo: <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />,
    bulb: (
      <>
        <path d="M9 18h6M10 21h4" />
        <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />
      </>
    ),
    flip: <path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" />,
    flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
    plus: <path d="M12 5v14M5 12h14" />,
    sound: <path d="M4 9v6h4l5 4V5L8 9H4ZM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />,
    mute: <path d="M4 9v6h4l5 4V5L8 9H4ZM17 9l5 5M22 9l-5 5" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
    rules: <path d="M5 4h10l4 4v12H5zM15 4v4h4M8.5 12h7M8.5 16h7" />,
    history: <path d="M4 6h16M4 12h16M4 18h10" />,
    crown: <path d="M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19 18H5z" />,
    swords: <path d="M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M7 17l-2 2M17 17l2 2M9 15l-3 3M15 15l3 3" />,
    users: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6" />
      </>
    ),
    cpu: (
      <>
        <rect x="6" y="6" width="12" height="12" rx="2" />
        <path d="M10 10h4v4h-4zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
      </>
    ),
    save: <path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6" />,
    sliders: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
    arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
    chevLeft: <path d="M15 6l-6 6 6 6" />,
    check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </>
    ),
    logout: <path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />,
    bag: (
      <>
        <path d="M5 8h14l-1.2 12H6.2L5 8Z" />
        <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
      </>
    ),
    chevRight: <path d="M9 6l6 6-6 6" />,
    board: <path d="M4 4h16v16H4zM4 12h16M12 4v16M4 4l8 8M12 12l8 8" />,
    target: (
      <>
        <circle cx="7" cy="17" r="3" />
        <circle cx="17.5" cy="6.5" r="1.8" />
        <path d="M9.6 14.4 15.4 8.6" strokeDasharray="2 2.6" />
      </>
    ),
    hash: <path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16" />,
    disc: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="4.5" />
      </>
    ),
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    globe: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5Z" />
      </>
    ),
    copy: (
      <>
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
      </>
    ),
    share: <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" />,
    close: <path d="M6 6l12 12M18 6 6 18" />,
    handshake: <path d="M3 12l4-4 4 2 3-2 3 1 4 3M7 16l2.5 2.5M10 14l3 3M13 12l3 3M3 12l4 4M21 12l-3.5 3.5-1.5-.5" />,
  };
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
