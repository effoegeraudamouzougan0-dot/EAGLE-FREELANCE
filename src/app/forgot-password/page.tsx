"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import {
  getAuthEmailErrorMessage,
  getAuthRequestErrorMessage,
} from "@/lib/supabase/auth-errors";
import { Activity, ArrowRight, Mail } from "lucide-react";

const forgotSchema = z.object({
  email: z.string().trim().email("Entrez une adresse e-mail valide."),
});

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const parsed = forgotSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Adresse e-mail invalide.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = new URL("/auth/callback", window.location.origin);
      redirectTo.searchParams.set("next", "/reset-password");
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        { redirectTo: redirectTo.toString() },
      );
      if (resetError) {
        setError(
          getAuthEmailErrorMessage(
            resetError,
            "Impossible d’envoyer le lien. Vérifiez la configuration e-mail de Supabase et réessayez.",
          ),
        );
        return;
      }
      setSuccess("Si ce compte existe, un lien de réinitialisation vient d’être envoyé.");
    } catch (requestError) {
      setError(
        getAuthRequestErrorMessage(
          requestError,
          "Impossible d’envoyer le lien. Vérifiez la configuration e-mail de Supabase et réessayez.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <Link className="auth-brand" href="/">
          <span className="brand-mark"><Activity size={19} strokeWidth={2.5} /></span>
          <span className="brand-name">LeadPilot <span>AI</span></span>
        </Link>
        <div className="auth-brand-copy">
          <p className="eyebrow">RÉCUPÉRATION</p>
          <h1>Reprenez l’accès à votre espace.</h1>
          <p>Nous vous enverrons un lien sécurisé par e-mail.</p>
        </div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-card">
          <p className="eyebrow">MOT DE PASSE OUBLIÉ</p>
          <h2>Réinitialisation</h2>
          <p className="auth-form-description">Entrez l’adresse associée à votre compte.</p>
          <form onSubmit={submit} noValidate>
            <label className="auth-label" htmlFor="email">Adresse e-mail</label>
            <div className="auth-input-wrap">
              <Mail size={16} aria-hidden="true" />
              <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            {success && <p className="auth-success" role="status">{success}</p>}
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Envoi…" : "Envoyer le lien"}
              {!loading && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </form>
          <div className="auth-links"><Link href="/login">Retour à la connexion</Link></div>
        </div>
      </section>
    </main>
  );
}
