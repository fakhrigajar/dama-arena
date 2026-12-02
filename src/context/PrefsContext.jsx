import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { load, save } from '../lib/storage.js';
import { setSoundEnabled } from '../lib/sound.js';
import { DEFAULT_SETUP } from '../game/game.js';

const PrefsContext = createContext(null);

const DEFAULT_PREFS = {
  theme: 'qoz', // 'qoz' | 'nar' | 'mermer'
  pieces: 'klassik', // 'klassik' | 'kehreba' | 'nar' | 'zumrud' | 'gumus'
  sound: true,
  showMoves: true,
  coords: true,
  setup: DEFAULT_SETUP,
};

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(() => {
    const saved = load('prefs', {});
    const initial = { ...DEFAULT_PREFS, ...saved, setup: { ...DEFAULT_SETUP, ...(saved.setup || {}) } };
    document.documentElement.dataset.pieces = initial.pieces; // ilk çəkilişdə klassik rəng görünməsin
    return initial;
  });

  useEffect(() => {
    save('prefs', prefs);
    setSoundEnabled(prefs.sound);
    // Daş rəngi bütün saytda (lövhə, tablolar, nəticə pəncərəsi) CSS dəyişənləri ilə tətbiq olunur
    document.documentElement.dataset.pieces = prefs.pieces;
  }, [prefs]);

  const value = useMemo(
    () => ({
      prefs,
      setPref: (key, val) => setPrefs((p) => ({ ...p, [key]: val })),
    }),
    [prefs],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);
