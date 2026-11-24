import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — Contrôle Tournée" },
      { name: "description", content: "Choisissez un nouveau mot de passe pour votre compte Contrôle Tournée." },
      { property: "og:title", content: "Nouveau mot de passe — Contrôle Tournée" },
      { property: "og:description", content: "Choisissez un nouveau mot de passe pour votre compte Contrôle Tournée." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Le lien a expiré. Redemandez un email de réinitialisation.");
      return;
    }
    toast.success("Mot de passe mis à jour.");
    navigate({ to: "/", replace: true });
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5">
      <h1 className="mb-1 text-xl font-semibold text-foreground">Nouveau mot de passe</h1>
      <p className="mb-6 text-sm text-muted-foreground">Choisissez le mot de passe de votre compte.</p>
      <form onSubmit={submit} className="space-y-3">
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          aria-label="Nouveau mot de passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
        />
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-primary py-3.5 font-semibold text-primary-foreground enabled:hover:bg-primary-hover disabled:opacity-50"
        >
          {busy ? "Patientez…" : "Enregistrer"}
        </button>
      </form>
    </div>
  );
}
