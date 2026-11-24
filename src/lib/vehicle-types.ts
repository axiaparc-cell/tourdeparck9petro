export const VEHICLE_GROUPS = [
  { label: "Poids lourds", types: ["Tracteur", "Porteur"] },
  { label: "Remorques", types: ["Semi-remorque", "Remorque"] },
] as const;

export const VEHICLE_TYPES: string[] = VEHICLE_GROUPS.flatMap((g) => [...g.types]);

const TRAILER_TYPES = new Set(["semi-remorque", "remorque"]);

export function isTrailer(type: string) {
  return TRAILER_TYPES.has(type.trim().toLowerCase());
}

/** Group label used to sort the fleet; unknown types fall into "Autres". */
export function vehicleGroup(type: string) {
  const t = type.trim().toLowerCase();
  return VEHICLE_GROUPS.find((g) => g.types.some((x) => x.toLowerCase() === t))?.label ?? "Autres";
}
