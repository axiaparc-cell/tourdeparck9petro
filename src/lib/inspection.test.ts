import { describe, expect, it } from "vitest";
import { buildItems, computeOverallStatus, countStartedToday, type InspectionItem } from "./inspection";
import { CONTROL_POINTS } from "./control-points";

const item = (status: InspectionItem["status"]): InspectionItem => ({
  id: status + Math.random(),
  label: "x",
  category: "c",
  status,
  note: "",
});

describe("inspection rules", () => {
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
