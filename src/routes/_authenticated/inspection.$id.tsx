import { createFileRoute, Link, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import { Check, X, Flag, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { reportQuery } from "@/lib/queries";
import {
  computeOverallStatus,
  countByStatus,
  groupByCategory,
  parseItems,
  type InspectionItem,
  type ItemStatus,
} from "@/lib/inspection";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/inspection/$id")({
  loader: async ({ context, params }) => {
    const report = await context.queryClient.ensureQueryData(reportQuery(params.id));
    if (!report) throw notFound();
    if (report.status === "completed") throw redirect({ to: "/reports/$id", params: { id: params.id } });
  },
  head: () => ({
    meta: [
      { title: "Ronde en cours — Contrôle Tournée" },
      { name: "description", content: "Contrôlez chaque point du véhicule et signalez les anomalies." },
      { property: "og:title", content: "Ronde en cours — Contrôle Tournée" },
      { property: "og:description", content: "Contrôlez chaque point du véhicule et signalez les anomalies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  notFoundComponent: () => (
    <div className="p-6 text-center text-sm text-muted-foreground">
      Ronde introuvable.{" "}
      <Link to="/" className="text-primary">Retour</Link>
    </div>
  ),
  component: InspectionPage,
});

function InspectionPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: report } = useSuspenseQuery(reportQuery(id));
  const [items, setItems] = useState<InspectionItem[]>(() => parseItems(report?.items));
  const [notes, setNotes] = useState(report?.notes ?? "");
  const [finishing, setFinishing] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (!report) return null;

  const persist = (next: InspectionItem[]) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const { error } = await supabase.from("inspection_reports").update({ items: next }).eq("id", id);
      if (error) toast.error("Enregistrement impossible. Vérifiez votre connexion.");
    }, 500);
  };

  const update = (itemId: string, patch: Partial<InspectionItem>) => {
    setItems((prev) => {
      const next = prev.map((i) => (i.id === itemId ? { ...i, ...patch } : i));
      persist(next);
      return next;
    });
  };

  const counts = countByStatus(items);
  const done = counts.ok + counts.issue;
  const progress = items.length ? Math.round((done / items.length) * 100) : 0;

  const finish = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setFinishing(true);
    const { error } = await supabase
      .from("inspection_reports")
      .update({
        items,
        notes: notes.trim(),
        status: "completed",
        overall_status: computeOverallStatus(items),
        completed_date: new Date().toISOString(),
      })
      .eq("id", id);
    setFinishing(false);
    if (error) {
      toast.error("Impossible de terminer la ronde. Réessayez.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["reports"] });
    await queryClient.invalidateQueries({ queryKey: ["report", id] });
    toast.success("Ronde terminée.");
    navigate({ to: "/reports/$id", params: { id }, replace: true });
  };

  return (
    <div className="space-y-5 px-4 py-4">
      <div className="flex items-center gap-3">
        <Link to="/" aria-label="Retour" className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-foreground">{report.vehicle_name}</div>
          <div className="font-mono text-[11px] text-muted-foreground">
            {report.vehicle_plate} · {report.driver_name}
          </div>
        </div>
      </div>

      <div className="panel p-3">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="eyebrow">Progression</span>
          <span className="font-mono text-sm text-foreground">
            {done}/{items.length}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary shadow-glow-primary transition-all" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-2 flex gap-4 font-mono text-[11px]">
          <span className="text-success">{counts.ok} OK</span>
          <span className="text-destructive">{counts.issue} défaut{counts.issue > 1 ? "s" : ""}</span>
          <span className="text-muted-foreground">{counts.skipped} restant{counts.skipped > 1 ? "s" : ""}</span>
        </div>
      </div>

      {groupByCategory(items).map((group) => (
        <section key={group.category}>
          <h2 className="eyebrow mb-2">{group.category}</h2>
          <div className="space-y-2">
            {group.items.map((item) => (
              <ItemRow key={item.id} item={item} onChange={(patch) => update(item.id, patch)} />
            ))}
          </div>
        </section>
      ))}

      <div>
        <label htmlFor="notes" className="eyebrow mb-1.5 block">Remarque générale</label>
        <textarea
          id="notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optionnel"
          className="field resize-none"
        />
      </div>

      <button
        type="button"
        onClick={finish}
        disabled={finishing}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-4 font-semibold text-primary-foreground transition-all enabled:hover:bg-primary-hover enabled:hover:shadow-glow-primary disabled:opacity-40"
      >
        <Flag className="h-5 w-5" />
        {finishing ? "Enregistrement…" : "Terminer la ronde"}
      </button>
    </div>
  );
}

function ItemRow({ item, onChange }: { item: InspectionItem; onChange: (patch: Partial<InspectionItem>) => void }) {
  const set = (status: ItemStatus) => onChange({ status: item.status === status ? "skipped" : status });
  return (
    <div
      className={cn(
        "panel p-3 transition-colors",
        item.status === "ok" && "border-success/40",
        item.status === "issue" && "border-destructive/50",
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex-1 text-sm text-foreground">{item.label}</div>
        <div className="flex gap-1.5">
          <StatusButton active={item.status === "ok"} tone="ok" label="Conforme" onClick={() => set("ok")}>
            <Check className="h-4 w-4" />
          </StatusButton>
          <StatusButton active={item.status === "issue"} tone="issue" label="Défaut" onClick={() => set("issue")}>
            <X className="h-4 w-4" />
          </StatusButton>
        </div>
      </div>
      {item.status === "issue" && (
        <input
          value={item.note}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder="Décrivez le défaut"
          aria-label={`Défaut : ${item.label}`}
          className="field mt-2 py-2 text-sm"
        />
      )}
    </div>
  );
}

function StatusButton({
  active,
  tone,
  label,
  onClick,
  children,
}: {
  active: boolean;
  tone: "ok" | "issue";
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-lg border transition-all",
        !active && "border-border text-muted-foreground hover:border-border-strong",
        active && tone === "ok" && "border-success bg-success text-success-foreground shadow-glow-success",
        active && tone === "issue" && "border-destructive bg-destructive text-destructive-foreground shadow-glow-destructive",
      )}
    >
      {children}
    </button>
  );
}

