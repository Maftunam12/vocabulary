"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/Providers";
import { PageTitle } from "@/components/ui";
import { api, send } from "@/lib/client";

export default function SettingsPage() {
  const { t, lang, setLang, theme, setTheme } = useApp();
  const [goal, setGoal] = useState(10);
  const [msg, setMsg] = useState("");
  useEffect(() => { api<Record<string, string>>("/api/settings").then((s) => setGoal(Number(s.daily_goal ?? 10))).catch(() => {}); }, []);

  async function saveGoal() {
    try { await send("/api/settings", { daily_goal: goal }, "PUT"); setMsg(t("settings.saved")); } catch (e) { setMsg((e as Error).message); }
  }
  async function reset() {
    if (!confirm(t("settings.confirm_reset"))) return;
    await send("/api/reset", { confirm: true });
    setMsg(t("settings.reset_done"));
  }
  return (
    <div className="max-w-xl space-y-4">
      <PageTitle title={t("settings.title")} />
      <div className="card space-y-3">
        <label className="muted block">{t("settings.language")}</label>
        <select className="input" value={lang} onChange={(e) => setLang(e.target.value as "uz" | "en" | "ru")}>
          <option value="uz">O‘zbekcha</option><option value="en">English</option><option value="ru">Русский</option>
        </select>
        <label className="muted block">{t("settings.theme")}</label>
        <select className="input" value={theme} onChange={(e) => setTheme(e.target.value as "light" | "dark")}>
          <option value="light">{t("settings.light")}</option><option value="dark">{t("settings.dark")}</option>
        </select>
      </div>
      <div className="card space-y-3">
        <label className="muted block">{t("settings.daily_goal")}</label>
        <div className="flex gap-2">
          <input type="number" min={1} max={500} className="input" value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
          <button className="btn-primary" onClick={saveGoal}>{t("common.save")}</button>
        </div>
      </div>
      <div className="card space-y-3">
        <p className="muted">{t("settings.reset_hint")}</p>
        <button className="btn-danger" onClick={reset}>{t("settings.reset")}</button>
      </div>
      <div className="card"><p className="muted">{t("settings.dict_api")}</p></div>
      {msg && <p className="text-sm text-emerald-600">{msg}</p>}
    </div>
  );
}
