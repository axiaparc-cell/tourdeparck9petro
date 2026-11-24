import { cn } from "@/lib/utils";

const MAP: Record<string, string> = {
  ok: "bg-success shadow-glow-success",
  issues: "bg-destructive shadow-glow-destructive",
  pending: "bg-warning shadow-glow-warning",
};

export function StatusDot({ status }: { status: string }) {
  return <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", MAP[status] ?? "bg-subtle-foreground")} />;
}

export function StatusLabel({ status }: { status: string }) {
  const label = status === "ok" ? "Conforme" : status === "issues" ? "Anomalies" : "En cours";
  const tone =
    status === "ok"
      ? "text-success border-success/40 bg-success/10"
      : status === "issues"
        ? "text-destructive border-destructive/40 bg-destructive/10"
        : "text-warning border-warning/40 bg-warning/10";
  return (
    <span className={cn("rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider", tone)}>
      {label}
    </span>
  );
}
