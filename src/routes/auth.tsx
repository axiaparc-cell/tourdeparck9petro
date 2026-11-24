import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ScanLine } from "lucide-react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { cn } from "@/lib/utils";

type AuthSearch = { redirect?: string };

function safeRedirect(value: string | undefined) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): AuthSearch =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  beforeLoad: async ({ search }) => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: safeRedirect(search.redirect) });
  },
  head: () => ({
    meta: [
      { title: "Connexion — Contrôle Tournée" },
      { name: "description", content: "Connectez-vous pour effectuer vos rondes de contrôle véhicule." },
      { property: "og:title", content: "Connexion — Contrôle Tournée" },
      { property: "og:description", content: "Connectez-vous pour effectuer vos rondes de contrôle véhicule." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");
  const target = safeRedirect(search.redirect);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setInfo("");
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: target, replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (data.session) navigate({ to: target, replace: true });
        else setInfo("Compte créé. Ouvrez l'email de confirmation pour activer votre accès.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setInfo("Si un compte existe, un email de réinitialisation vient d'être envoyé.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      toast.error(
        msg.includes("Invalid login") ? "Email ou mot de passe incorrect." : "Une erreur est survenue. Réessayez.",
      );
    } finally {
      setBusy(false);
    }
  };

  const social = async (provider: "google" | "lovable") => {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) {
      toast.error("Connexion impossible. Réessayez.");
      return;
    }
    if (result.redirected) return;
    navigate({ to: target, replace: true });
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-primary shadow-glow-primary">
          <ScanLine className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-foreground">Contrôle Tournée</h1>
          <p className="eyebrow">Ronde véhicule</p>
        </div>
      </div>

      {mode !== "forgot" && (
        <div className="panel mb-4 grid grid-cols-2 p-1">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setInfo("");
              }}
              className={cn(
                "rounded-lg py-2 text-sm font-medium transition-colors",
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "signin" ? "Connexion" : "Créer un compte"}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="space-y-3">
        {mode === "signup" && (
          <div>
            <label htmlFor="name" className="eyebrow mb-1.5 block">Nom</label>
            <input id="name" required value={name} onChange={(e) => setName(e.target.value)} className="field" placeholder="Prénom Nom" />
          </div>
        )}
        <div>
          <label htmlFor="email" className="eyebrow mb-1.5 block">Email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" placeholder="vous@entreprise.fr" />
        </div>
        {mode !== "forgot" && (
          <div>
            <label htmlFor="password" className="eyebrow mb-1.5 block">Mot de passe</label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
            />
          </div>
        )}
        {info && <p className="rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm text-foreground">{info}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-primary py-3.5 font-semibold text-primary-foreground transition-all enabled:hover:bg-primary-hover enabled:hover:shadow-glow-primary disabled:opacity-50"
        >
          {busy ? "Patientez…" : mode === "signin" ? "Se connecter" : mode === "signup" ? "Créer mon compte" : "Envoyer le lien"}
        </button>
      </form>

      <div className="mt-3 text-center">
        {mode === "signin" ? (
          <button type="button" onClick={() => setMode("forgot")} className="text-xs text-muted-foreground hover:text-foreground">
            Mot de passe oublié ?
          </button>
        ) : mode === "forgot" ? (
          <button type="button" onClick={() => setMode("signin")} className="text-xs text-muted-foreground hover:text-foreground">
            Retour à la connexion
          </button>
        ) : null}
      </div>

      {mode !== "forgot" && (
        <>
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="eyebrow">ou</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => social("google")}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-google-border bg-google-bg px-3 py-3 text-sm font-medium text-google-text"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
              Continuer avec Google
            </button>
            <button
              type="button"
              onClick={() => social("lovable")}
              className="panel flex w-full items-center justify-center gap-2.5 px-3 py-3 text-sm font-medium text-foreground hover:border-border-strong [&_svg]:h-[18px] [&_svg]:w-[18px]"
            >
              <LovableMark />
              Continuer avec Lovable
            </button>
          </div>
        </>
      )}
    </div>
  );
}
