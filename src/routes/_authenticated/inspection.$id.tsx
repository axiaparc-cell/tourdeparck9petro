import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CheckCheck, X, Flag, ArrowLeft, Camera, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { reportQuery } from "@/lib/queries";
import {
  computeOverallStatus,
  countByStatus,
  groupByCategory,
  markRemainingOk,
  parseItems,
  type InspectionItem,
  type ItemStatus,
} from "@/lib/inspection";
import { cn } from "@/lib/utils";
import { removePhotos, uploadPhoto, usePhotoUrls } from "@/lib/photos";

export const Route = createFileRoute("/_authenticated/inspection/$id")({
  loader: async ({ context, params }) => {
    const report = await context.queryClient.ensureQueryData(reportQuery(params.id));
    if (!report) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Ronde en cours — CheckTruck" },
      { name: "description", content: "Contrôlez chaque point du véhicule et signalez les anomalies." },
      { property: "og:title", content: "Ronde en cours — CheckTruck" },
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
  const editing = report?.status === "completed";
  // While editing a finished report, nothing is written until "Enregistrer".
  const added = useRef<string[]>([]);
  const removed = useRef<string[]>([]);
  const saved = useRef(false);
  useEffect(
    () => () => {
      if (editing && !saved.current) removePhotos(added.current).catch(() => undefined);
    },
    [editing],
  );
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (!report) return null;

  const persist = (next: InspectionItem[]) => {
    if (editing) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const { error } = await supabase.from("inspection_reports").update({ items: next }).eq("id", id);
      if (error) toast.error("Enregistrement impossible. Vérifiez votre connexion.");
    }, 500);
  };

  const update = (
    itemId: string,
    patch: Partial<InspectionItem> | ((item: InspectionItem) => Partial<InspectionItem>),
  ) => {
    setItems((prev) => {
      const next = prev.map((i) =>
        i.id === itemId ? { ...i, ...(typeof patch === "function" ? patch(i) : patch) } : i,
      );
      persist(next);
      return next;
    });
  };

  const counts = countByStatus(items);
  const done = counts.ok + counts.issue;
  const progress = items.length ? Math.round((done / items.length) * 100) : 0;

  const markRestOk = () => {
    const remaining = counts.skipped;
    if (!remaining) return;
    setItems((prev) => {
      const next = markRemainingOk(prev);
      persist(next);
      return next;
    });
    const plural = remaining > 1 ? "s" : "";
    toast.success(`${remaining} point${plural} marqué${plural} conforme${plural}.`);
  };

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
        completed_date: editing && report.completed_date ? report.completed_date : new Date().toISOString(),
      })
      .eq("id", id);
    setFinishing(false);
    if (error) {
      toast.error("Impossible de terminer la ronde. Réessayez.");
      return;
    }
    if (editing) {
      saved.current = true;
      removePhotos(removed.current).catch(() => undefined);
    }
    await queryClient.invalidateQueries({ queryKey: ["reports"] });
    await queryClient.invalidateQueries({ queryKey: ["report", id] });
    toast.success(editing ? "Rapport modifié." : "Ronde terminée.");
    navigate({ to: "/reports/$id", params: { id }, replace: true });
  };

  return (
    <div className="space-y-5 px-4 py-4">
      <div className="flex items-center gap-3">
        <Link to={editing ? "/reports/$id" : "/"} params={{ id }} aria-label="Retour" className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground">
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
        {counts.skipped > 0 && (
          <button
            type="button"
            onClick={markRestOk}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-border py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-success/50 hover:text-success"
          >
            <CheckCheck className="h-4 w-4" />
            Tout le reste conforme ({counts.skipped})
          </button>
        )}
      </div>

      {groupByCategory(items).map((group) => (
        <section key={group.category}>
          <h2 className="eyebrow mb-2">{group.category}</h2>
          <div className="space-y-2">
            {group.items.map((item) => (
              <ItemRow key={item.id} reportId={id} item={item} onChange={(patch) => update(item.id, patch)}
                onUploaded={(p) => { if (editing) added.current.push(p); }}
                onRemoved={(p) => {
                  if (!editing) removePhotos([p]).catch(() => undefined);
                  else if (added.current.includes(p)) { added.current = added.current.filter((x) => x !== p); removePhotos([p]).catch(() => undefined); }
                  else removed.current.push(p);
                }} />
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
        {finishing ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Terminer la ronde"}
      </button>
    </div>
  );
}

function ItemRow({
  reportId,
  item,
  onChange,
  onUploaded,
  onRemoved,
}: {
  onUploaded: (path: string) => void;
  onRemoved: (path: string) => void;
  reportId: string;
  item: InspectionItem;
  onChange: (patch: Partial<InspectionItem> | ((item: InspectionItem) => Partial<InspectionItem>)) => void;
}) {
  const set = (status: ItemStatus) => onChange({ status: item.status === status ? "skipped" : status });
  const photos = item.photos ?? [];
  const { data: urls } = usePhotoUrls(photos);
  const [uploading, setUploading] = useState(0);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const path = await uploadPhoto(reportId, item.id, file);
        onUploaded(path);
        onChange((cur) => ({ photos: [...(cur.photos ?? []), path] }));
      } catch {
        toast.error("Photo non envoyée. Vérifiez votre connexion.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const removePhoto = async (path: string) => {
    onChange((cur) => ({ photos: (cur.photos ?? []).filter((p) => p !== path) }));
    onRemoved(path);
  };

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
        <div className="mt-2 space-y-2">
          <input
            value={item.note}
            onChange={(e) => onChange({ note: e.target.value })}
            placeholder="Décrivez le défaut"
            aria-label={`Défaut : ${item.label}`}
            className="field py-2 text-sm"
          />
          {(photos.length > 0 || uploading > 0) && (
            <div className="grid grid-cols-4 gap-2">
              {photos.map((p) => (
                <div key={p} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-secondary">
                  {urls?.[p] && <img src={urls[p]} alt={`Photo du défaut : ${item.label}`} className="h-full w-full object-cover" />}
                  <button
                    type="button"
                    onClick={() => removePhoto(p)}
                    aria-label="Retirer la photo"
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-background/80 text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {Array.from({ length: uploading }).map((_, i) => (
                <div key={`u${i}`} className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-border-strong text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <PhotoPicker capture label="Prendre une photo" icon={<Camera className="h-4 w-4" />} onFiles={addFiles} itemLabel={item.label} />
            <PhotoPicker label="Galerie" icon={<ImagePlus className="h-4 w-4" />} onFiles={addFiles} itemLabel={item.label} />
          </div>
        </div>
      )}
    </div>
  );
}

function PhotoPicker({
  capture,
  label,
  icon,
  onFiles,
  itemLabel,
}: {
  capture?: boolean;
  label: string;
  icon: ReactNode;
  onFiles: (files: FileList | null) => void;
  itemLabel: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground">
      {icon}
      {label}
      <input
        type="file"
        accept="image/*"
        multiple={!capture}
        {...(capture ? { capture: "environment" as const } : {})}
        aria-label={`${label} : ${itemLabel}`}
        className="sr-only"
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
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

