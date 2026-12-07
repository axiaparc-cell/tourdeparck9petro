import { describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import JSZip from "jszip";
import type { Report } from "./queries";
import { buildReportArchive } from "./report-archive";

vi.stubGlobal("Blob", NodeBlob);

vi.mock("./report-pdf", () => ({
  buildSummaryPdf: vi.fn(async (reports: Report[]) => new Blob([`summary:${reports.map((r) => r.id).join(",")}`])),
  buildReportPdf: vi.fn(async (report: Report) => new Blob([`full:${report.id}`])),
  reportFileName: () => "ronde-meme-vehicule-meme-date.pdf",
}));

describe("selected report archive", () => {
  it("includes the summary and each selected report even when filenames coincide", async () => {
    const reports = ["a", "b"].map((id): Report => ({ id, created_at: "", created_by: null, completed_date: null, driver_name: "", items: [], notes: "", overall_status: "ok", started_date: "", status: "completed", vehicle_id: null, vehicle_name: "", vehicle_plate: "" }));
    const archive = await buildReportArchive(reports);
    const zip = await JSZip.loadAsync(await archive.arrayBuffer());
    const files = Object.values(zip.files).filter((f) => !f.dir);
    expect(files).toHaveLength(3);
    expect(await zip.file("resume-rondes.pdf")?.async("string")).toBe("summary:a,b");
    expect(await zip.file("rapports/001-ronde-meme-vehicule-meme-date.pdf")?.async("string")).toBe("full:a");
    expect(await zip.file("rapports/002-ronde-meme-vehicule-meme-date.pdf")?.async("string")).toBe("full:b");
  });

  it("does not generate an empty selection", async () => {
    await expect(buildReportArchive([])).rejects.toThrow("Aucun rapport sélectionné");
  });
});