"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import {
  CAPTCHA_CONFIGURATION_MESSAGE,
  isCaptchaAuthError,
} from "@/lib/supabase/auth-errors";
import { Activity, ArrowRight, LockKeyhole, Mail } from "lucide-react";

const loginSchema = z.object({
  email: z.string().trim().email("Entrez une adresse e-mail valide."),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères."),
});

function LoginContent() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    searchParams.get("error") === "email_link_expired"
      ? "Ce lien e-mail a expiré ou a déjà été utilisé. Demandez un nouveau lien, puis réessayez."
      : searchParams.get("error") === "auth_callback"
        ? "La confirmation n’a pas abouti. Demandez un nouveau lien de confirmation."
        : "",
  );
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Informations invalides.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
    setLoading(false);

    if (signInError) {
      if (isCaptchaAuthError(signInError)) {
        setError(CAPTCHA_CONFIGURATION_MESSAGE);
      } else if (
        signInError.message.toLowerCase().includes("invalid login credentials")
        || signInError.code === "invalid_credentials"
      ) {
        setError(
          "Aucun compte ne correspond à ces identifiants. Créez votre compte ou vérifiez votre mot de passe.",
        );
      } else if (
        signInError.message.toLowerCase().includes("email not confirmed")
      ) {
        setError(
          "Votre adresse e-mail n’est pas encore confirmée. Ouvrez le lien reçu par e-mail.",
        );
      } else {
        setError(
          "Connexion impossible. Vérifiez votre connexion Internet puis vos identifiants.",
        );
      }
      return;
    }

    const next = searchParams.get("next");
    const safeNext =
      next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
        ? next
        : "/dashboard";
    window.location.assign(safeNext);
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
          <p className="eyebrow">PROSPECTION LOCALE</p>
          <h1>Vos prochaines opportunités, avec des données réelles.</h1>
          <p>
            Connectez votre espace, configurez vos sources et suivez chaque
            étape vers la livraison.
          </p>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-card">
          <p className="eyebrow">ESPACE SÉCURISÉ</p>
          <h2>Connexion</h2>
          <p className="auth-form-description">
            Entrez vos identifiants pour accéder à votre tableau de bord.
          </p>
          <form onSubmit={submit} noValidate>
            <label className="auth-label" htmlFor="email">
              Adresse e-mail
            </label>
            <div className="auth-input-wrap">
              <Mail size={16} aria-hidden="true" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="vous@entreprise.bj"
              />
            </div>

            <label className="auth-label" htmlFor="password">
              Mot de passe
            </label>
            <div className="auth-input-wrap">
              <LockKeyhole size={16} aria-hidden="true" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Votre mot de passe"
              />
            </div>

            {error && <p className="auth-error" role="alert">{error}</p>}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Connexion…" : "Se connecter"}
              {!loading && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </form>

          <div className="auth-links">
            <Link href="/forgot-password">Mot de passe oublié ?</Link>
            <Link href="/register">Créer un compte</Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="auth-page" aria-busy="true" />}>
      <LoginContent />
    </Suspense>
  );
}
