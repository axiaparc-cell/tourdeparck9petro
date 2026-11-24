import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, Truck, Container, ShieldCheck } from "lucide-react";
import { VEHICLE_GROUPS, isTrailer, vehicleGroup } from "@/lib/vehicle-types";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, vehiclesQuery } from "@/lib/queries";
import { DRIVER_KEY } from "@/lib/driver";

export const Route = createFileRoute("/_authenticated/settings")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(vehiclesQuery()),
      context.queryClient.ensureQueryData(meQuery()),
    ]),
  head: () => ({
    meta: [
      { title: "Paramètres — CheckTruck" },
      { name: "description", content: "Gérez la flotte de véhicules et votre nom de chauffeur." },
      { property: "og:title", content: "Paramètres — CheckTruck" },
      { property: "og:description", content: "Gérez la flotte de véhicules et votre nom de chauffeur." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery());
  const { data: me } = useSuspenseQuery(meQuery());
  const [driver, setDriver] = useState("");
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [type, setType] = useState("Tracteur");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDriver(localStorage.getItem(DRIVER_KEY) ?? me.displayName);
  }, [me.displayName]);

  const saveDriver = () => {
    localStorage.setItem(DRIVER_KEY, driver.trim());
    toast.success("Nom enregistré.");
  };

  const addVehicle = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !plate.trim()) return;
    setBusy(true);
    const { error } = await supabase
      .from("vehicles")
      .insert({ name: name.trim(), plate_number: plate.trim().toUpperCase(), vehicle_type: type });
    setBusy(false);
    if (error) {
      toast.error("Ajout impossible.");
      return;
    }
    setName("");
    setPlate("");
    await queryClient.invalidateQueries({ queryKey: ["vehicles"] });
    toast.success(isTrailer(type) ? "Remorque ajoutée." : "Poids lourd ajouté.");
  };

  const removeVehicle = async (id: string, label: string) => {
    if (!confirm(`Retirer ${label} de la flotte ?`)) return;
    const { error } = await supabase.from("vehicles").delete().eq("id", id);
    if (error) {
      toast.error("Suppression impossible.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["vehicles"] });
  };

  return (
    <div className="space-y-6 px-4 py-4">
      <h1 className="text-lg font-semibold text-foreground">Paramètres</h1>

      <section className="panel space-y-1 p-3">
        <div className="eyebrow">Compte</div>
        <div className="text-sm text-foreground">{me.email}</div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          {me.isAdmin ? "Gestionnaire de flotte" : "Chauffeur"}
        </div>
      </section>

      <section>
        <label htmlFor="driver" className="eyebrow mb-1.5 block">Nom du chauffeur</label>
        <div className="flex gap-2">
          <input id="driver" value={driver} onChange={(e) => setDriver(e.target.value)} placeholder="Votre nom" className="field" />
          <button type="button" onClick={saveDriver} className="shrink-0 rounded-xl border border-border px-4 text-sm font-medium text-foreground hover:border-border-strong">
            OK
          </button>
        </div>
      </section>

      <section>
        <div className="eyebrow mb-2">Flotte ({vehicles.length})</div>
        <div className="space-y-4">
          {[...VEHICLE_GROUPS.map((g) => g.label), "Autres"].map((label) => {
            const list = vehicles.filter((v) => vehicleGroup(v.vehicle_type) === label);
            if (list.length === 0 && label === "Autres") return null;
            return (
              <div key={label}>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  {label === "Remorques" ? <Container className="h-3.5 w-3.5" /> : <Truck className="h-3.5 w-3.5" />}
                  {label} ({list.length})
                </div>
                {list.length === 0 ? (
                  <div className="panel p-3 text-xs text-subtle-foreground">Aucun pour l'instant.</div>
                ) : (
                  <div className="space-y-2">
                    {list.map((v) => (
                      <div key={v.id} className="panel flex items-center gap-3 p-3">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm text-foreground">{v.name}</div>
                          <div className="font-mono text-[11px] text-muted-foreground">{v.plate_number}</div>
                        </div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{v.vehicle_type}</span>
                        {me.isAdmin && (
                          <button
                            type="button"
                            onClick={() => removeVehicle(v.id, v.name)}
                            aria-label={`Retirer ${v.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {me.isAdmin ? (
          <form onSubmit={addVehicle} className="panel mt-3 space-y-2 p-3">
            <div className="eyebrow">Ajouter un poids lourd ou une remorque</div>
            <select aria-label="Type de véhicule" value={type} onChange={(e) => setType(e.target.value)} className="field">
              {VEHICLE_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.types.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Nom ou n° de parc" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom / n° de parc" className="field" required />
              <input aria-label="Immatriculation" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="AB-123-CD" className="field font-mono" required />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground enabled:hover:bg-primary-hover disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Ajouter
            </button>
          </form>
        ) : (
          <p className="mt-3 text-xs text-subtle-foreground">Seul le gestionnaire de flotte peut modifier la liste des véhicules.</p>
        )}
      </section>
    </div>
  );
}
