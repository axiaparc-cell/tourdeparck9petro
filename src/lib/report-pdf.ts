import type { Report } from "./queries";
import { countByStatus, formatShortDate, groupByCategory, parseItems, STATUS_LABEL, summarizeReports } from "./inspection";
import { signPhotoUrls } from "./photos";

// PDF palette (print-friendly, independent of the screen theme).
const INK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [100, 116, 139];
const LINE: [number, number, number] = [226, 232, 240];
const ACCENT: [number, number, number] = [6, 182, 212];
const TONE = {
  ok: [16, 150, 100] as [number, number, number],
  issue: [220, 38, 38] as [number, number, number],
  skipped: [148, 163, 184] as [number, number, number],
};

async function loadImage(url: string) {
  const blob = await (await fetch(url)).blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
  const size = await new Promise<{ w: number; h: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = reject;
    img.src = dataUrl;
  });
  return { dataUrl, ...size };
}

export function reportFileName(report: Report) {
  const d = new Date(report.started_date);
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `ronde-${(report.vehicle_plate || report.vehicle_name).replace(/[^\w-]+/g, "")}-${stamp}.pdf`;
}

/** Full report: every checked point grouped by category, notes and photos. */
export async function buildReportPdf(report: Report): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 15;
  const items = parseItems(report.items);
  const counts = countByStatus(items);
  const allPaths = items.flatMap((i) => i.photos ?? []);
  const urls = await signPhotoUrls(allPaths).catch(() => ({}) as Record<string, string>);
  let y = M;

  const ensure = (h: number) => {
    if (y + h > 297 - M) {
      doc.addPage();
      y = M;
    }
  };

  // Header
  doc.setFillColor(...INK);
  doc.rect(0, 0, W, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Check", M, 13);
  doc.setTextColor(...ACCENT);
  doc.text("Truck", M + doc.getTextWidth("Check"), 13);
  doc.setTextColor(200, 210, 225);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("RAPPORT DE RONDE DE SÉCURITÉ", M, 20);
  const verdict = report.overall_status === "issues" ? "ANOMALIES" : report.overall_status === "ok" ? "CONFORME" : "EN COURS";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  const vc = report.overall_status === "issues" ? TONE.issue : report.overall_status === "ok" ? TONE.ok : TONE.skipped;
  doc.setTextColor(...vc);
  doc.text(verdict, W - M, 16, { align: "right" });
  y = 38;

  // Summary
  const info: [string, string][] = [
    ["Véhicule", report.vehicle_name],
    ["Immatriculation", report.vehicle_plate || "-"],
    ["Chauffeur", report.driver_name],
    ["Début", formatShortDate(report.started_date)],
    ["Fin", report.completed_date ? formatShortDate(report.completed_date) : "-"],
    ["Résultat", `${counts.ok} conformes, ${counts.issue} défaut(s), ${counts.skipped} non contrôlé(s) sur ${items.length}`],
  ];
  doc.setFontSize(9);
  for (const [k, v] of info) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(k, M, y);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.text(v, M + 35, y);
    y += 6;
  }
  y += 2;

  if (report.notes) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text("Remarque", M, y);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(report.notes, W - 2 * M - 35);
    doc.text(lines, M + 35, y);
    y += lines.length * 4.5 + 4;
  }

  // Every control point
  for (const group of groupByCategory(items)) {
    ensure(16);
    y += 3;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...ACCENT);
    doc.text(group.category.toUpperCase(), M, y);
    y += 2;
    doc.setDrawColor(...LINE);
    doc.line(M, y, W - M, y);
    y += 5;

    for (const item of group.items) {
      const noteLines = item.note ? doc.splitTextToSize(`Défaut : ${item.note}`, W - 2 * M - 40) : [];
      ensure(7 + noteLines.length * 4.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...INK);
      doc.text(item.label, M, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...TONE[item.status]);
      doc.text(STATUS_LABEL[item.status], W - M, y, { align: "right" });
      y += 5;
      if (noteLines.length) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...TONE.issue);
        doc.text(noteLines, M + 4, y);
        y += noteLines.length * 4.5;
      }

      const photos = (item.photos ?? []).filter((p) => urls[p]);
      if (photos.length) {
        const size = 55;
        let x = M + 4;
        let rowH = 0;
        ensure(size + 4);
        for (const p of photos) {
          try {
            const img = await loadImage(urls[p]!);
            const ratio = img.w / img.h;
            const w = ratio >= 1 ? size : size * ratio;
            const h = ratio >= 1 ? size / ratio : size;
            if (x + w > W - M) {
              x = M + 4;
              y += rowH + 3;
              rowH = 0;
              ensure(size + 4);
            }
            doc.addImage(img.dataUrl, "JPEG", x, y, w, h);
            x += w + 3;
            rowH = Math.max(rowH, h);
          } catch {
            // skip unreadable photo
          }
        }
        y += rowH + 4;
      }
      doc.setDrawColor(...LINE);
      doc.line(M, y - 2, W - M, y - 2);
      y += 2;
    }
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`CheckTruck - ${report.vehicle_name} - page ${i}/${pages}`, W / 2, 290, { align: "center" });
  }
  return doc.output("blob");
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Opens the phone's share sheet (email, WhatsApp...) with the PDF; returns false if unsupported. */
export async function shareBlob(blob: Blob, name: string, title: string) {
  const file = new File([blob], name, { type: "application/pdf" });
  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title, text: title });
    return true;
  }
  return false;
}

/** One document summarising several rounds: totals, one line per round, every defect. */
export async function buildSummaryPdf(reports: Report[]): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 15;
  const sorted = [...reports].sort((a, b) => a.started_date.localeCompare(b.started_date));
  const sum = summarizeReports(sorted);
  let y = 0;
  const ensure = (h: number) => {
    if (y + h > 297 - M) {
      doc.addPage();
      y = M;
    }
  };

  doc.setFillColor(...INK);
  doc.rect(0, 0, W, 28, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text("Check", M, 13);
  doc.setTextColor(...ACCENT);
  doc.text("Truck", M + doc.getTextWidth("Check"), 13);
  doc.setTextColor(200, 210, 225);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("RÉSUMÉ DES RONDES DE SÉCURITÉ", M, 20);
  if (sorted.length) {
    doc.text(
      `${formatShortDate(sorted[0]!.started_date)} → ${formatShortDate(sorted[sorted.length - 1]!.started_date)}`,
      W - M,
      20,
      { align: "right" },
    );
  }
  y = 40;

  const stats: [string, string, [number, number, number]][] = [
    ["RONDES", String(sum.total), INK],
    ["CONFORMES", String(sum.ok), TONE.ok],
    ["AVEC ANOMALIES", String(sum.issues), TONE.issue],
    ["DÉFAUTS", String(sum.defects), TONE.issue],
  ];
  const cw = (W - 2 * M) / 4;
  stats.forEach(([label, value, color], i) => {
    const x = M + i * cw;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(...color);
    doc.text(value, x, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(label, x, y + 5);
  });
  y += 14;

  const cols = [M, M + 28, M + 82, M + 110, M + 150];
  const head = ["DATE", "VÉHICULE", "PLAQUE", "CHAUFFEUR", "RÉSULTAT"];
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  head.forEach((h, i) => doc.text(h, cols[i]!, y));
  y += 2;
  doc.setDrawColor(...LINE);
  doc.line(M, y, W - M, y);
  y += 5;
  doc.setFontSize(9);
  for (const r of sorted) {
    ensure(7);
    const n = countByStatus(parseItems(r.items)).issue;
    doc.setTextColor(...INK);
    doc.text(formatShortDate(r.started_date), cols[0]!, y);
    doc.text(doc.splitTextToSize(r.vehicle_name, 52)[0] ?? "", cols[1]!, y);
    doc.text(r.vehicle_plate, cols[2]!, y);
    doc.text(doc.splitTextToSize(r.driver_name, 38)[0] ?? "", cols[3]!, y);
    const res = r.overall_status === "issues" ? `${n} défaut${n > 1 ? "s" : ""}` : r.overall_status === "ok" ? "Conforme" : "En cours";
    doc.setTextColor(...(r.overall_status === "issues" ? TONE.issue : r.overall_status === "ok" ? TONE.ok : TONE.skipped));
    doc.text(res, cols[4]!, y);
    y += 3;
    doc.line(M, y, W - M, y);
    y += 4;
  }

  const withDefects = sorted.filter((r) => parseItems(r.items).some((i) => i.status === "issue") || r.notes);
  if (withDefects.length) {
    y += 4;
    ensure(10);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text("Anomalies et remarques", M, y);
    y += 7;
    for (const r of withDefects) {
      ensure(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      doc.text(`${r.vehicle_name} · ${r.vehicle_plate} · ${formatShortDate(r.started_date)}`, M, y);
      y += 5;
      doc.setFont("helvetica", "normal");
      for (const i of parseItems(r.items).filter((x) => x.status === "issue")) {
        const lines = doc.splitTextToSize(`• ${i.category} — ${i.label}${i.note ? ` : ${i.note}` : ""}`, W - 2 * M - 4);
        ensure(lines.length * 4.5);
        doc.setTextColor(...TONE.issue);
        doc.text(lines, M + 2, y);
        y += lines.length * 4.5;
      }
      if (r.notes) {
        const lines = doc.splitTextToSize(`Remarque : ${r.notes}`, W - 2 * M - 4);
        ensure(lines.length * 4.5);
        doc.setTextColor(...MUTED);
        doc.text(lines, M + 2, y);
        y += lines.length * 4.5;
      }
      y += 3;
    }
  }
  return doc.output("blob");
}
