"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { dict, type Lang } from "@/lib/i18n";

type Theme = "light" | "dark";
interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}
const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

export function Providers({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("uz"); // default language: Uzbek
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    const l = localStorage.getItem("sv_lang");
    if (l === "uz" || l === "en" || l === "ru") { setLangState(l); document.documentElement.lang = l; }
    setThemeState(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem("sv_lang", l);
    document.documentElement.lang = l;
  }, []);
  const setTheme = useCallback((th: Theme) => {
    setThemeState(th);
    localStorage.setItem("sv_theme", th);
    document.documentElement.classList.toggle("dark", th === "dark");
  }, []);
  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      let s = dict[lang][key] ?? dict.en[key] ?? key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
      return s;
    },
    [lang]
  );
  return <AppCtx.Provider value={{ lang, setLang, theme, setTheme, t }}>{children}</AppCtx.Provider>;
}
