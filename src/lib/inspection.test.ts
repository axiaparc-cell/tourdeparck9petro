import { describe, expect, it } from "vitest";
import { buildItems, computeOverallStatus, countStartedToday, markRemainingOk, parseItems, type InspectionItem } from "./inspection";
import { CONTROL_POINTS } from "./control-points";

const item = (status: InspectionItem["status"]): InspectionItem => ({
  id: status + Math.random(),
  label: "x",
  category: "c",
  status,
  note: "",
});

describe("inspection rules", () => {
  it("renames the first-aid kit to Valise ADR without changing historical evidence", () => {
    expect(buildItems(CONTROL_POINTS).find((i) => i.id === "safe-firstaid")?.label).toBe("Valise ADR");
    const old = { ...item("issue"), id: "safe-firstaid", label: "Trousse de secours", note: "À vérifier", photos: ["report/safe-firstaid/photo.jpg"] };
    expect(parseItems([old])).toEqual([{ ...old, label: "Valise ADR" }]);
    expect(old.label).toBe("Trousse de secours");
  });

  it("removes Constat amiable from new rounds and historical reports", () => {
    expect(buildItems(CONTROL_POINTS).some((i) => i.id === "doc-report")).toBe(false);
    const kept = { ...item("ok"), id: "doc-papers" };
    const result = parseItems([
      { ...item("issue"), id: "doc-report" },
      { ...item("issue"), label: "Constat amiable" },
      kept,
    ]);
    expect(result).toEqual([kept]);
    expect(computeOverallStatus(result)).toBe("ok");
  });

  it("excludes seat belts from new rounds and existing reports", () => {
    expect(buildItems(CONTROL_POINTS).some((i) => i.id === "cab-belts")).toBe(false);
    const kept = { ...item("issue"), id: "cab-brakes" };
    expect(parseItems([
      { ...item("issue"), id: "cab-belts" },
      { ...item("ok"), label: "Ceintures de sécurité" },
      kept,
    ])).toEqual([kept]);
  });

  it("excludes the spare wheel from new rounds and existing reports", () => {
    expect(buildItems(CONTROL_POINTS).some((i) => i.id === "tyre-spare")).toBe(false);
    const kept = { ...item("ok"), id: "tyre-wear" };
    expect(parseItems([
      { ...item("issue"), id: "tyre-spare" },
      { ...item("ok"), label: "Roue de secours" },
      kept,
    ])).toEqual([kept]);
  });

  it("a round with at least one faulty point is flagged as having issues", () => {
    expect(computeOverallStatus([item("ok"), item("issue"), item("skipped")])).toBe("issues");
  });

  it("a round with no faulty point is ok, even if some points were skipped", () => {
    expect(computeOverallStatus([item("ok"), item("skipped")])).toBe("ok");
  });

  it("every control point starts as not checked", () => {
    const items = buildItems(CONTROL_POINTS);
    expect(items).toHaveLength(CONTROL_POINTS.length);
    expect(items.every((i) => i.status === "skipped")).toBe(true);
  });

  it("only rounds started today count in the daily total", () => {
    const now = new Date(2026, 10, 24, 15, 0);
    const reports = [
      { started_date: new Date(2026, 10, 24, 8, 0).toISOString() },
      { started_date: new Date(2026, 10, 23, 23, 30).toISOString() },
    ];
    expect(countStartedToday(reports, now)).toBe(1);
  });
});

import { summarizeReports as summarize } from "./inspection";
describe("summarizeReports", () => {
  it("counts rounds by result and total defects", () => {
    const issue = { id: "a", label: "", category: "", status: "issue" as const, note: "" };
    const ok = { ...issue, id: "b", status: "ok" as const };
    expect(
      summarize([
        { overall_status: "issues", items: [issue, issue, ok] },
        { overall_status: "ok", items: [ok] },
        { overall_status: "pending", items: [] },
      ]),
    ).toEqual({ total: 3, ok: 1, issues: 1, defects: 2 });
  });
});

describe("markRemainingOk", () => {
  it("only turns unchecked points into compliant ones", () => {
    const items = [item("ok"), item("issue"), item("skipped"), item("skipped")];
    expect(markRemainingOk(items).map((i) => i.status)).toEqual(["ok", "issue", "ok", "ok"]);
    expect(items.map((i) => i.status)).toEqual(["ok", "issue", "skipped", "skipped"]);
  });

  it("leaves an already finished round untouched", () => {
    const items = [item("ok"), item("issue")];
    expect(markRemainingOk(items).map((i) => i.status)).toEqual(["ok", "issue"]);
  });
});
