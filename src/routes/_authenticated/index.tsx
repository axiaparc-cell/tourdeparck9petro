import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Play, ClipboardList, AlertTriangle, CheckCircle2, User, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CONTROL_POINTS, controlPointsFor } from "@/lib/control-points";
import { buildItems, countStartedToday, formatShortDate } from "@/lib/inspection";
import { meQuery, reportsQuery, vehiclesQuery, type Vehicle } from "@/lib/queries";
import { VehicleCard } from "@/components/VehicleCard";
import { StatusDot } from "@/components/StatusDot";
import { cn } from "@/lib/utils";
import { DRIVER_KEY } from "@/lib/driver";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Accueil — CheckTruck" },
      { name: "description", content: "Choisissez votre véhicule et démarrez la ronde de contrôle avant le départ." },
      { property: "og:title", content: "Accueil — CheckTruck" },
      { property: "og:description", content: "Choisissez votre véhicule et démarrez la ronde de contrôle avant le départ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(vehiclesQuery()),
      context.queryClient.ensureQueryData(reportsQuery(10)),
      context.queryClient.ensureQueryData(meQuery()),
    ]),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery());
  const { data: reports } = useSuspenseQuery(reportsQuery(10));
  const { data: me } = useSuspenseQuery(meQuery());
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [driverName, setDriverName] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    setDriverName(localStorage.getItem(DRIVER_KEY) ?? me.displayName);
  }, [me.displayName]);

  const startInspection = async () => {
    if (!selected || !driverName.trim()) return;
    setStarting(true);
    try {
      localStorage.setItem(DRIVER_KEY, driverName.trim());
      const { data, error } = await supabase
        .from("inspection_reports")
        .insert({
          vehicle_id: selected.id,
          vehicle_name: selected.name,
          vehicle_plate: selected.plate_number,
          driver_name: driverName.trim(),
          status: "in_progress",
          overall_status: "pending",
          started_date: new Date().toISOString(),
          items: buildItems(controlPointsFor(selected.vehicle_type)),
          created_by: me.userId,
        })
        .select("id")
        .single();
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      navigate({ to: "/inspection/$id", params: { id: data.id } });
    } catch {
      toast.error("Impossible de démarrer la ronde. Réessayez.");
    } finally {
      setStarting(false);
    }
  };

  const todayCount = countStartedToday(reports);
  const issuesCount = reports.filter((r) => r.overall_status === "issues").length;

  return (
    <div className="space-y-5 px-4 py-4">
      <div>
        <label htmlFor="driver" className="eyebrow mb-1.5 flex items-center gap-1.5">
          <User className="h-3.5 w-3.5" /> Chauffeur
        </label>
        <input
          id="driver"
          value={driverName}
          onChange={(e) => setDriverName(e.target.value)}
          placeholder="Votre nom"
          className="field"
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Contrôles" value={(selected ? controlPointsFor(selected.vehicle_type) : CONTROL_POINTS).length} icon={<ClipboardList className="h-4 w-4" />} />
        <StatTile label="Aujourd'hui" value={todayCount} icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatTile label="Anomalies" value={issuesCount} icon={<AlertTriangle className="h-4 w-4" />} danger />
      </div>

      <div>
        <div className="eyebrow mb-2">Sélectionnez le véhicule</div>
        {vehicles.length === 0 ? (
          <div className="panel space-y-2 p-4 text-center">
            <div className="text-sm text-muted-foreground">Aucun véhicule enregistré.</div>
            {me.isAdmin ? (
              <Link to="/settings" className="text-xs font-medium text-primary hover:text-primary-hover">
                Ajouter un véhicule dans les paramètres
              </Link>
            ) : (
              <div className="text-xs text-subtle-foreground">Demandez au gestionnaire de flotte d'ajouter les véhicules.</div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {vehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} selected={selected?.id === v.id} onSelect={setSelected} />
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={startInspection}
        disabled={!selected || !driverName.trim() || starting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-4 font-semibold text-primary-foreground transition-all enabled:hover:bg-primary-hover enabled:hover:shadow-glow-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Play className="h-5 w-5" />
        {starting ? "Démarrage…" : "Démarrer la ronde"}
      </button>

      {reports.length > 0 && (
        <div>
          <div className="eyebrow mb-2">Dernières rondes</div>
          <div className="space-y-2">
            {reports.slice(0, 4).map((r) => (
              <Link
                key={r.id}
                to={r.status === "in_progress" ? "/inspection/$id" : "/reports/$id"}
                params={{ id: r.id }}
                className="panel flex w-full items-center gap-3 p-3 text-left hover:border-border-strong"
              >
                <StatusDot status={r.overall_status} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-foreground">{r.vehicle_name}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {r.vehicle_plate} · {formatShortDate(r.started_date)}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-subtle-foreground" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatTile({ label, value, icon, danger }: { label: string; value: number; icon: ReactNode; danger?: boolean }) {
  return (
    <div className="panel p-3">
      <div className={cn("mb-1", danger ? "text-destructive" : "text-primary")}>{icon}</div>
      <div className="font-mono text-2xl font-bold text-foreground">{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
