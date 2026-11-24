import { Link } from "@tanstack/react-router";
import { Home, FileText, Settings, ScanLine } from "lucide-react";
import type { ReactNode } from "react";

export const APP_NAME = "Contrôle Tournée";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary shadow-glow-primary">
          <ScanLine className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-semibold leading-tight text-foreground">{APP_NAME}</div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Ronde véhicule
          </div>
        </div>
      </header>
      <main className="flex-1 pb-24">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-border bg-background/95 backdrop-blur">
        <div className="grid grid-cols-3">
          <NavItem to="/" icon={<Home className="h-5 w-5" />} label="Accueil" exact />
          <NavItem to="/reports" icon={<FileText className="h-5 w-5" />} label="Rapports" />
          <NavItem to="/settings" icon={<Settings className="h-5 w-5" />} label="Paramètres" />
        </div>
      </nav>
    </div>
  );
}

function NavItem({
  to,
  icon,
  label,
  exact,
}: {
  to: "/" | "/reports" | "/settings";
  icon: ReactNode;
  label: string;
  exact?: boolean;
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: !!exact }}
      className="flex flex-col items-center gap-1 py-3 text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-primary"
    >
      {icon}
      <span className="font-mono text-[10px] uppercase tracking-wider">{label}</span>
    </Link>
  );
}
