"use client";

import { createContext, useContext, useState } from "react";
import type { Palette, Theme } from "@/lib/store/appearance";

type Appearance = { theme: Theme; palette: Palette; setTheme: (t: Theme) => void; setPalette: (p: Palette) => void };
const Context = createContext<Appearance | null>(null);

const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

export function AppearanceProvider({ initialTheme, initialPalette, children }: { initialTheme: Theme; initialPalette: Palette; children: React.ReactNode }) {
  const [theme, setTheme] = useState(initialTheme);
  const [palette, setPalette] = useState(initialPalette);
  const value: Appearance = {
    theme,
    palette,
    setTheme: (t) => { setTheme(t); remember("store-theme", t); },
    setPalette: (p) => { setPalette(p); remember("store-palette", p); },
  };
  return (
    <Context.Provider value={value}>
      <div className="store min-h-screen" data-theme={theme} data-palette={palette}>{children}</div>
    </Context.Provider>
  );
}

export function useAppearance(): Appearance {
  const value = useContext(Context);
  if (!value) throw new Error("useAppearance needs AppearanceProvider");
  return value;
}
