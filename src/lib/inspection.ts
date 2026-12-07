import type { ControlPoint } from "./control-points";

export type ItemStatus = "ok" | "issue" | "skipped";
export type OverallStatus = "pending" | "ok" | "issues";

export type InspectionItem = {
  id: string;
  label: string;
  category: string;
  status: ItemStatus;
  note: string;
  /** Storage paths of photos attached to this point. */
  photos?: string[];
};

export function buildItems(points: ControlPoint[]): InspectionItem[] {
  return points.map((cp) => ({
    id: cp.id,
    label: cp.label,
    category: cp.category,
    status: "skipped",
    note: "",
    photos: [],
  }));
}

/** A finished round is "issues" as soon as one point is faulty, otherwise "ok". */
export function computeOverallStatus(items: InspectionItem[]): Exclude<OverallStatus, "pending"> {
  return items.some((i) => i.status === "issue") ? "issues" : "ok";
}

export function countByStatus(items: InspectionItem[]) {
  return {
    ok: items.filter((i) => i.status === "ok").length,
    issue: items.filter((i) => i.status === "issue").length,
    skipped: items.filter((i) => i.status === "skipped").length,
  };
}

/** Rounds started on the same calendar day as `now` (local time). */
export function countStartedToday(reports: { started_date: string }[], now = new Date()): number {
  return reports.filter((r) => new Date(r.started_date).toDateString() === now.toDateString())
    .length;
}

/** Marks every not-yet-checked point as compliant; recorded defects and notes are untouched. */
export function markRemainingOk(items: InspectionItem[]): InspectionItem[] {
  return items.map((i) => (i.status === "skipped" ? { ...i, status: "ok" as const } : i));
}

export function groupByCategory(items: InspectionItem[]) {
  const groups: { category: string; items: InspectionItem[] }[] = [];
  for (const item of items) {
    let g = groups.find((x) => x.category === item.category);
    if (!g) {
      g = { category: item.category, items: [] };
      groups.push(g);
    }
    g.items.push(item);
  }
  return groups;
}

export function parseItems(value: unknown): InspectionItem[] {
  if (!Array.isArray(value)) return [];
  // Normalize cached reports too, retaining notes, photos, statuses and stable IDs.
  return (value as InspectionItem[]).filter(
    (item) =>
      item.id !== "cab-belts" &&
      item.id !== "tyre-spare" &&
      item.id !== "doc-report" &&
      item.label !== "Ceintures de sécurité" &&
      item.label !== "Roue de secours" &&
      item.label !== "Constat amiable",
  ).map((item) =>
    item.id === "safe-firstaid" || item.label === "Trousse de secours"
      ? { ...item, label: "Valise ADR" }
      : item,
  );
}

export function formatShortDate(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STATUS_LABEL: Record<ItemStatus, string> = {
  ok: "Conforme",
  issue: "Défaut",
  skipped: "Non contrôlé",
};

/** Totals for a multi-report summary; only finished rounds count as ok/issues. */
export function summarizeReports(reports: { overall_status: string; items: unknown }[]) {
  let ok = 0;
  let issues = 0;
  let defects = 0;
  for (const r of reports) {
    if (r.overall_status === "ok") ok++;
    if (r.overall_status === "issues") issues++;
    defects += countByStatus(parseItems(r.items)).issue;
  }
  return { total: reports.length, ok, issues, defects };
}
