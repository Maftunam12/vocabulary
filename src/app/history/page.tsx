"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/Providers";
import { PageTitle } from "@/components/ui";
import { api } from "@/lib/client";

interface Row { id: number; mode: string; level: string | null; started_at: string; finished_at: string | null; total: number; correct: number }

export default function HistoryPage() {
  const { t } = useApp();
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => { api<Row[]>("/api/history").then(setRows).catch(() => setRows([])); }, []);
  return (
    <div className="space-y-4">
      <PageTitle title={t("history.title")} />
      {rows && rows.length === 0 && <p className="muted">{t("history.empty")}</p>}
      <div className="space-y-2">
        {rows?.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-center justify-between gap-2 !py-3">
            <div>
              <p className="font-semibold">{t(`mode.${r.mode}`)} · {r.level ?? t("level.mixed")}</p>
              <p className="muted">{r.started_at.replace("T", " ").slice(0, 16)} UTC {r.finished_at ? "" : `· ${t("history.unfinished")}`}</p>
            </div>
            <p className="font-bold">{r.correct}/{r.total} <span className="muted">({Math.round((r.correct / r.total) * 100)}%)</span></p>
          </div>
        ))}
      </div>
    </div>
  );
}
