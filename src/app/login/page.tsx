"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import {
  CAPTCHA_CONFIGURATION_MESSAGE,
  getAuthEmailErrorMessage,
  getAuthRequestErrorMessage,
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
        : searchParams.get("error") === "email_not_confirmed"
          ? "Confirmez votre adresse avec le lien reçu par e-mail avant d’accéder à votre espace."
        : "",
  );
  const [canResendConfirmation, setCanResendConfirmation] = useState(
    searchParams.get("error") === "email_not_confirmed",
  );
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Informations invalides.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword(parsed.data);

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
          setCanResendConfirmation(true);
        } else {
          setError(
            "Connexion impossible. Vérifiez votre connexion Internet puis vos identifiants.",
          );
        }
        return;
      }

      if (!data.user.email_confirmed_at) {
        await supabase.auth.signOut();
        setError("Confirmez votre adresse avec le lien reçu par e-mail avant d’accéder à votre espace.");
        setCanResendConfirmation(true);
        return;
      }

      const next = searchParams.get("next");
      const safeNext =
        next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
          ? next
          : "/dashboard";
      window.location.assign(safeNext);
    } catch (requestError) {
      setError(
        getAuthRequestErrorMessage(
          requestError,
          "Connexion impossible. Vérifiez la configuration Supabase et réessayez.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function resendConfirmation() {
    const parsedEmail = z.string().trim().email().safeParse(email);
    if (!parsedEmail.success) {
      setError("Saisissez d’abord l’adresse e-mail de votre compte.");
      return;
    }
    setResending(true);
    setError("");
    setConfirmationMessage("");
    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: parsedEmail.data,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (resendError) {
        setError(
          getAuthEmailErrorMessage(
            resendError,
            "Impossible de renvoyer le lien. Vérifiez la configuration e-mail Supabase et réessayez plus tard.",
          ),
        );
        return;
      }
      setConfirmationMessage("Nouveau lien envoyé. Vérifiez votre boîte Gmail, ainsi que les dossiers Spam et Promotions.");
    } catch (requestError) {
      setError(
        getAuthRequestErrorMessage(
          requestError,
          "Impossible de renvoyer le lien. Vérifiez la configuration e-mail Supabase et réessayez plus tard.",
        ),
      );
    } finally {
      setResending(false);
    }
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
            {confirmationMessage && <p className="auth-success" role="status">{confirmationMessage}</p>}
            {canResendConfirmation && (
              <button
                className="auth-resend"
                type="button"
                onClick={resendConfirmation}
                disabled={resending}
              >
                {resending ? "Envoi…" : "Renvoyer le lien de confirmation"}
              </button>
            )}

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
