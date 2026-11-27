import { Container, Truck } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { isTrailer } from "@/lib/vehicle-types";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/lib/queries";

export function VehicleSelect({
  vehicles,
  value,
  onChange,
}: {
  vehicles: Vehicle[];
  value: Vehicle | null;
  onChange: (vehicle: Vehicle | null) => void;
}) {
  return (
    <Select
      value={value?.id ?? ""}
      onValueChange={(id) => onChange(vehicles.find((v) => v.id === id) ?? null)}
    >
      <SelectTrigger
        aria-label="Véhicule à contrôler"
        className={cn(
          "h-auto w-full gap-3 rounded-xl border bg-secondary px-3 py-2.5 text-left shadow-none",
          value ? "border-primary/60 shadow-glow-primary" : "border-border",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <VehicleOption vehicle={value} />
        </div>
      </SelectTrigger>
      <SelectContent className="max-h-72 rounded-xl border-border bg-popover">
        {vehicles.map((v) => (
          <SelectItem key={v.id} value={v.id} className="rounded-lg py-1 pr-8">
            <VehicleOption vehicle={v} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function VehicleOption({ vehicle }: { vehicle: Vehicle | null }) {
  if (!vehicle) {
    return (
      <span className="truncate font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        Choisir un véhicule
      </span>
    );
  }

  return (
    <div className="flex w-full items-center gap-3 py-0.5">
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
          "border-border bg-background text-muted-foreground",
        )}
      >
        {isTrailer(vehicle.vehicle_type) ? (
          <Container className="h-5 w-5" />
        ) : (
          <Truck className="h-5 w-5" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{vehicle.name}</div>
        <div className="font-mono text-[11px] text-muted-foreground">
          {vehicle.plate_number}
        </div>
      </div>
      <span className="font-mono text-[10px] uppercase tracking-wider text-subtle-foreground">
        {vehicle.vehicle_type}
      </span>
    </div>
  );
}
