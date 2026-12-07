import type { Report } from "./queries";
import { buildReportPdf, buildSummaryPdf, reportFileName } from "./report-pdf";

/** One summary and every selected full report; sequential generation limits photo memory use. */
export async function buildReportArchive(reports: Report[]): Promise<Blob> {
  if (!reports.length) throw new Error("Aucun rapport sélectionné");
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const summary = await buildSummaryPdf(reports);
  zip.file("resume-rondes.pdf", await summary.arrayBuffer());
  for (const [index, report] of reports.entries()) {
    const pdf = await buildReportPdf(report);
    zip.file(`rapports/${String(index + 1).padStart(3, "0")}-${reportFileName(report)}`, await pdf.arrayBuffer());
  }
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}