import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Check, X, Minus, Trash2, Download, Send, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, reportQuery } from "@/lib/queries";
import { countByStatus, formatShortDate, groupByCategory, parseItems } from "@/lib/inspection";
import { StatusLabel } from "@/components/StatusDot";
import { cn } from "@/lib/utils";
import { removePhotos, usePhotoUrls } from "@/lib/photos";
import { buildReportPdf, downloadBlob, reportFileName, shareBlob } from "@/lib/report-pdf";

export const Route = createFileRoute("/_authenticated/reports/$id")({
  loader: async ({ context, params }) => {
    const [report] = await Promise.all([
      context.queryClient.ensureQueryData(reportQuery(params.id)),
      context.queryClient.ensureQueryData(meQuery()),
    ]);
    if (!report) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Rapport de ronde — CheckTruck" },
      { name: "description", content: "Détail d'une ronde de contrôle : points conformes, défauts et remarques." },
      { property: "og:title", content: "Rapport de ronde — CheckTruck" },
      { property: "og:description", content: "Détail d'une ronde de contrôle : points conformes, défauts et remarques." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  notFoundComponent: () => (
    <div className="p-6 text-center text-sm text-muted-foreground">
      Rapport introuvable.{" "}
      <Link to="/reports" className="text-primary">Voir les rapports</Link>
    </div>
  ),
  component: ReportPage,
});

function ReportPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: report } = useSuspenseQuery(reportQuery(id));
  const { data: me } = useSuspenseQuery(meQuery());
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const allPhotos = report ? parseItems(report.items).flatMap((i) => i.photos ?? []) : [];
  const { data: urls } = usePhotoUrls(allPhotos);
  if (!report) return null;

  const items = parseItems(report.items);
  const done = report.status === "completed";

  const exportPdf = async (mode: "download" | "share") => {
    setBusy(mode);
    try {
      const blob = await buildReportPdf(report);
      const name = reportFileName(report);
      if (mode === "share") {
        const shared = await shareBlob(blob, name, `Rapport de ronde ${report.vehicle_name}`).catch((e: unknown) => {
          if (e instanceof DOMException && e.name === "AbortError") return true;
          throw e;
        });
        if (!shared) {
          downloadBlob(blob, name);
          toast.info("Envoi direct non disponible ici : le PDF a été téléchargé, joignez-le à votre message.");
        }
      } else {
        downloadBlob(blob, name);
      }
    } catch {
      toast.error("Impossible de générer le PDF. Réessayez.");
    } finally {
      setBusy(null);
    }
  };
  const counts = countByStatus(items);
  const issues = items.filter((i) => i.status === "issue");

  const remove = async () => {
    if (!confirm("Supprimer définitivement ce rapport ?")) return;
    await removePhotos(allPhotos).catch(() => undefined);
    const { error } = await supabase.from("inspection_reports").delete().eq("id", id);
    if (error) {
      toast.error("Suppression impossible.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["reports"] });
    toast.success("Rapport supprimé.");
    navigate({ to: "/reports", replace: true });
  };

  return (
    <div className="space-y-5 px-4 py-4">
      <div className="flex items-center gap-3">
        <Link to="/reports" aria-label="Retour aux rapports" className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold text-foreground">{report.vehicle_name}</h1>
          <div className="font-mono text-[11px] text-muted-foreground">{report.vehicle_plate}</div>
        </div>
        <StatusLabel status={report.overall_status} />
      </div>

      <div className="panel grid grid-cols-2 gap-3 p-3 text-sm">
        <Info label="Chauffeur" value={report.driver_name} />
        <Info label="Début" value={formatShortDate(report.started_date)} />
        <Info label="Fin" value={report.completed_date ? formatShortDate(report.completed_date) : "—"} />
        <Info label="Résultat" value={`${counts.ok} OK · ${counts.issue} défaut${counts.issue > 1 ? "s" : ""}`} />
      </div>

      {done && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => exportPdf("download")}
            disabled={busy !== null}
            className="flex items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-medium text-foreground hover:border-border-strong disabled:opacity-50"
          >
            {busy === "download" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Télécharger
          </button>
          <button
            type="button"
            onClick={() => exportPdf("share")}
            disabled={busy !== null}
            className="flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground enabled:hover:bg-primary-hover disabled:opacity-50"
          >
            {busy === "share" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Envoyer
          </button>
        </div>
      )}

      {done && (
        <Link
          to="/inspection/$id"
          params={{ id }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-medium text-foreground hover:border-border-strong"
        >
          <Pencil className="h-4 w-4" /> Modifier le rapport
        </Link>
      )}

      {issues.length > 0 && (
        <section className="rounded-xl border border-destructive/40 bg-destructive/10 p-3">
          <h2 className="eyebrow mb-2 text-destructive">Anomalies relevées</h2>
          <ul className="space-y-1.5">
            {issues.map((i) => (
              <li key={i.id} className="text-sm text-foreground">
                <span className="font-medium">{i.label}</span>
                {i.note && <span className="text-muted-foreground"> — {i.note}</span>}
                {(i.photos?.length ?? 0) > 0 && (
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {i.photos?.map((p) =>
                      urls?.[p] ? (
                        <a key={p} href={urls[p]} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-lg border border-border">
                          <img src={urls[p]} alt={`Photo du défaut : ${i.label}`} className="h-full w-full object-cover" />
                        </a>
                      ) : (
                        <div key={p} className="aspect-square rounded-lg bg-secondary" />
                      ),
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {report.notes && (
        <section className="panel p-3">
          <h2 className="eyebrow mb-1">Remarque</h2>
          <p className="text-sm text-foreground">{report.notes}</p>
        </section>
      )}

      {groupByCategory(items).map((group) => (
        <section key={group.category}>
          <h2 className="eyebrow mb-2">{group.category}</h2>
          <div className="panel divide-y divide-border">
            {group.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-3 py-2.5">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-md",
                    item.status === "ok" && "bg-success/15 text-success",
                    item.status === "issue" && "bg-destructive/15 text-destructive",
                    item.status === "skipped" && "bg-secondary text-subtle-foreground",
                  )}
                >
                  {item.status === "ok" ? <Check className="h-3.5 w-3.5" /> : item.status === "issue" ? <X className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                </span>
                <span className="flex-1 text-sm text-foreground">{item.label}</span>
              </div>
            ))}
          </div>
        </section>
      ))}

      {me.isAdmin && (
        <button
          type="button"
          onClick={remove}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/40 py-3 text-sm font-medium text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-4 w-4" /> Supprimer le rapport
        </button>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="eyebrow text-[10px]">{label}</div>
      <div className="text-foreground">{value}</div>
    </div>
  );
}
