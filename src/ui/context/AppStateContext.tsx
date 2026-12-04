import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PREFERENCES,
  getOrInitPreferences,
  db,
  type UserPreferences
} from "@db/hanpathDb";

interface AppStateContextValue {
  prefs: UserPreferences;
  loaded: boolean;
  updatePrefs: (patch: Partial<UserPreferences>) => Promise<void>;
  dictOpen: boolean;
  setDictOpen: (open: boolean) => void;
  quickSessionOpen: boolean;
  setQuickSessionOpen: (open: boolean) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);
  const [dictOpen, setDictOpen] = useState(false);
  const [quickSessionOpen, setQuickSessionOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void getOrInitPreferences().then((p) => {
      if (active) {
        setPrefs(p);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const effectiveTheme =
      prefs.themeMode === "system" ? (prefersDark ? "dark" : "light") : prefs.themeMode;
    root.setAttribute("data-theme", effectiveTheme);
    root.setAttribute("data-reduced-motion", prefs.reducedMotion ? "true" : "false");
    root.style.setProperty("--hanpath-font-scale", String(prefs.fontScale || 1));
  }, [prefs.themeMode, prefs.reducedMotion, prefs.fontScale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDictOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updatePrefs = useCallback(async (patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next: UserPreferences = {
        ...prev,
        ...patch,
        id: "primary",
        updatedAt: new Date().toISOString()
      };
      void db.preferences.put(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      prefs,
      loaded,
      updatePrefs,
      dictOpen,
      setDictOpen,
      quickSessionOpen,
      setQuickSessionOpen
    }),
    [prefs, loaded, updatePrefs, dictOpen, quickSessionOpen]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState phải được dùng bên trong AppStateProvider");
  }
  return ctx;
}
