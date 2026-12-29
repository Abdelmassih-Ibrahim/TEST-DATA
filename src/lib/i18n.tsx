import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Language = "sv" | "en";
export type Theme = "light" | "dark";

interface AppPrefsContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  t: (sv: string, en: string) => string;
}

const AppPrefsContext = createContext<AppPrefsContextValue | null>(null);

const LANG_KEY = "dataforge:lang";
const THEME_KEY = "dataforge:theme";

export function AppPrefsProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("sv");
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    const savedLang = window.localStorage.getItem(LANG_KEY);
    if (savedLang === "sv" || savedLang === "en") {
      setLangState(savedLang);
      document.documentElement.lang = savedLang;
    }
    const savedTheme = window.localStorage.getItem(THEME_KEY);
    if (savedTheme === "light" || savedTheme === "dark") {
      setThemeState(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    window.localStorage.setItem(LANG_KEY, next);
    document.documentElement.lang = next;
  };

  const setTheme = (next: Theme) => {
    setThemeState(next);
    window.localStorage.setItem(THEME_KEY, next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const t = useCallback((sv: string, en: string) => (lang === "sv" ? sv : en), [lang]);

  return (
    <AppPrefsContext.Provider value={{ lang, setLang, theme, setTheme, t }}>
      {children}
    </AppPrefsContext.Provider>
  );
}

export function useAppPrefs() {
  const ctx = useContext(AppPrefsContext);
  if (!ctx) throw new Error("useAppPrefs must be used inside AppPrefsProvider");
  return ctx;
}
