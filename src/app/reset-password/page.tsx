"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Activity, ArrowRight, LockKeyhole } from "lucide-react";

const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Les deux mots de passe doivent être identiques.",
    path: ["confirmPassword"],
  });

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Vérifiez les deux champs.");
      return;
    }

    setLoading(true);
    const { error: updateError } = await createClient().auth.updateUser({
      password: parsed.data.password,
    });
    setLoading(false);

    if (updateError) {
      setError(
        "Le lien est invalide ou expiré. Demandez un nouveau lien de réinitialisation.",
      );
      return;
    }

    window.location.assign("/dashboard");
  }

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <Link className="auth-brand" href="/">
          <span className="brand-mark">
            <Activity size={19} strokeWidth={2.5} />
          </span>
          <span className="brand-name">LeadPilot <span>AI</span></span>
        </Link>
        <div className="auth-brand-copy">
          <p className="eyebrow">SÉCURITÉ DU COMPTE</p>
          <h1>Choisissez un nouveau mot de passe.</h1>
          <p>Votre mot de passe sera mis à jour de façon sécurisée.</p>
        </div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-card">
          <p className="eyebrow">NOUVEAU MOT DE PASSE</p>
          <h2>Récupération du compte</h2>
          <p className="auth-form-description">
            Créez un mot de passe d’au moins 8 caractères.
          </p>
          <form onSubmit={submit} noValidate>
            <label className="auth-label" htmlFor="password">Nouveau mot de passe</label>
            <div className="auth-input-wrap">
              <LockKeyhole size={16} aria-hidden="true" />
              <input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>
            <label className="auth-label" htmlFor="confirmPassword">
              Confirmer le mot de passe
            </label>
            <div className="auth-input-wrap">
              <LockKeyhole size={16} aria-hidden="true" />
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Mise à jour…" : "Enregistrer le mot de passe"}
              {!loading && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </form>
          <div className="auth-links">
            <Link href="/forgot-password">Demander un nouveau lien</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
