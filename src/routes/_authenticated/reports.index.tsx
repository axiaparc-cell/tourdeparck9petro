import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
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
      { title: "Rapports — Contrôle Tournée" },
      { name: "description", content: "Historique des rondes de contrôle et des anomalies relevées sur la flotte." },
      { property: "og:title", content: "Rapports — Contrôle Tournée" },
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
  const shown = filter === "all" ? reports : reports.filter((r) => r.overall_status === filter);

  return (
    <div className="space-y-4 px-4 py-4">
      <h1 className="text-lg font-semibold text-foreground">Rapports</h1>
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
          {shown.map((r) => (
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
          ))}
        </div>
      )}
    </div>
  );
}
