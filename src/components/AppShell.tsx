import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Home, FileText, Settings, Truck, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { ReactNode } from "react";

export const APP_NAME = "CheckTruck";

export function AppShell({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: {}, replace: true });
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary shadow-glow-primary">
          <Truck className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <div className="text-sm font-semibold leading-tight text-foreground">Check<span className="text-primary">Truck</span></div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Ronde de sécurité
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          aria-label="Se déconnecter"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
        </button>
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
