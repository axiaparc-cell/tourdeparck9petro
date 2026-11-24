import { Truck, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/lib/queries";

export function VehicleCard({
  vehicle,
  selected,
  onSelect,
}: {
  vehicle: Vehicle;
  selected: boolean;
  onSelect: (v: Vehicle) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(vehicle)}
      aria-pressed={selected}
      className={cn(
        "panel flex w-full items-center gap-3 p-3 text-left transition-all",
        selected ? "border-primary/60 shadow-glow-primary" : "hover:border-border-strong",
      )}
    >
      <div
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
          selected ? "border-primary/50 bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground",
        )}
      >
        <Truck className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{vehicle.name}</div>
        <div className="font-mono text-[11px] text-muted-foreground">
          {vehicle.plate_number} · {vehicle.vehicle_type}
        </div>
      </div>
      <div
        className={cn(
          "flex h-5 w-5 items-center justify-center rounded-full border",
          selected ? "border-primary bg-primary text-primary-foreground" : "border-border-strong",
        )}
      >
        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
      </div>
    </button>
  );
}
