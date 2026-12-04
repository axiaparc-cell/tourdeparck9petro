import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, ChevronRight, FileText, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { buildSummaryPdf, downloadBlob } from "@/lib/report-pdf";
import { reportsQuery } from "@/lib/queries";
import { formatShortDate } from "@/lib/inspection";
import { StatusDot, StatusLabel } from "@/components/StatusDot";
import { cn } from "@/lib/utils";

const FILTERS = [
  { key: "all", label: "Toutes" },
  { key: "issues", label: "Anomalies" },
  { key: "ok", label: "Conformes" },
  { key: "pending", label: "En cours" },
] as const;

export const Route = createFileRoute("/_authenticated/reports/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(reportsQuery()),
  head: () => ({
    meta: [
      { title: "Rapports — CheckTruck" },
      { name: "description", content: "Historique des rondes de contrôle et des anomalies relevées sur la flotte." },
      { property: "og:title", content: "Rapports — CheckTruck" },
      { property: "og:description", content: "Historique des rondes de contrôle et des anomalies relevées sur la flotte." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { data: reports } = useSuspenseQuery(reportsQuery());
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const makeSummary = async () => {
    setBusy(true);
    try {
      const chosen = reports.filter((r) => selected.has(r.id));
      const blob = await buildSummaryPdf(chosen);
      downloadBlob(blob, `resume-rondes-${new Date().toISOString().slice(0, 10)}.pdf`);
      stopSelecting();
    } catch {
      toast.error("Impossible de générer le résumé. Réessayez.");
    } finally {
      setBusy(false);
    }
  };
  const shown = filter === "all" ? reports : reports.filter((r) => r.overall_status === filter);

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-foreground">Rapports</h1>
        <button
          type="button"
          onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
          className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:border-border-strong"
        >
          {selecting ? <X className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
          {selecting ? "Annuler" : "Résumé"}
        </button>
      </div>
      {selecting && (
        <p className="text-xs text-muted-foreground">Touchez les rapports à inclure dans le résumé.</p>
      )}
      <div className="flex gap-1.5 overflow-x-auto">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors",
              filter === f.key ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="panel p-6 text-center text-sm text-muted-foreground">Aucune ronde pour l'instant.</div>
      ) : (
        <div className="space-y-2">
          {shown.map((r) =>
            selecting ? (
              <button
                key={r.id}
                type="button"
                aria-pressed={selected.has(r.id)}
                onClick={() => toggle(r.id)}
                className={cn("panel flex w-full items-center gap-3 p-3 text-left", selected.has(r.id) && "border-primary bg-primary/10")}
              >
                <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border", selected.has(r.id) ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                  {selected.has(r.id) && <Check className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-foreground">{r.vehicle_name}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {r.vehicle_plate} · {r.driver_name} · {formatShortDate(r.started_date)}
                  </div>
                </div>
                <StatusLabel status={r.overall_status} />
              </button>
            ) : (
            <Link
              key={r.id}
              to={r.status === "in_progress" ? "/inspection/$id" : "/reports/$id"}
              params={{ id: r.id }}
              className="panel flex items-center gap-3 p-3 hover:border-border-strong"
            >
              <StatusDot status={r.overall_status} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-foreground">{r.vehicle_name}</div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  {r.vehicle_plate} · {r.driver_name} · {formatShortDate(r.started_date)}
                </div>
              </div>
              <StatusLabel status={r.overall_status} />
              <ChevronRight className="h-4 w-4 text-subtle-foreground" />
            </Link>
            ),
          )}
        </div>
      )}

      {selecting && (
        <button
          type="button"
          onClick={makeSummary}
          disabled={selected.size === 0 || busy}
          className="sticky bottom-20 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 font-semibold text-primary-foreground shadow-glow-primary disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          Créer le résumé PDF ({selected.size})
        </button>
      )}
    </div>
  );
}
