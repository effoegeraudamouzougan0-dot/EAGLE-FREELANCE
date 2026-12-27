"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import {
  getAuthEmailErrorMessage,
  getAuthRequestErrorMessage,
} from "@/lib/supabase/auth-errors";
import { Activity, ArrowRight, LockKeyhole, Mail, UserRound } from "lucide-react";

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Entrez votre nom complet."),
    email: z.string().trim().email("Entrez une adresse e-mail valide."),
    password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Les deux mots de passe doivent être identiques.",
    path: ["confirmPassword"],
  });

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const parsed = registerSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Informations invalides.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { full_name: parsed.data.fullName },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (signUpError) {
        setError(
          getAuthEmailErrorMessage(
            signUpError,
            "Impossible de créer le compte. Vérifiez la configuration e-mail de Supabase puis réessayez.",
          ),
        );
        return;
      }

      if (data.session && !data.user?.email_confirmed_at) {
        await supabase.auth.signOut();
        setError(
          "Supabase a créé une session sans confirmer l’adresse. Activez la confirmation des e-mails dans Authentication > Providers > Email avant d’utiliser l’espace.",
        );
        return;
      }
      setSuccess("Compte créé. Vérifiez votre boîte Gmail, ainsi que les dossiers Spam et Promotions, puis confirmez l’adresse avant la connexion.");
    } catch (requestError) {
      setError(
        getAuthRequestErrorMessage(
          requestError,
          "Impossible de créer le compte. Vérifiez la configuration e-mail de Supabase puis réessayez.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function resendConfirmation() {
    const parsedEmail = z.string().trim().email().safeParse(email);
    if (!parsedEmail.success) {
      setError("Saisissez d’abord une adresse e-mail valide.");
      return;
    }
    setResending(true);
    setError("");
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
            "Impossible de renvoyer le lien. Vérifiez le SMTP et les URL autorisées dans Supabase.",
          ),
        );
        return;
      }
      setSuccess("Nouveau lien envoyé. Vérifiez votre boîte Gmail, ainsi que les dossiers Spam et Promotions.");
    } catch (requestError) {
      setError(
        getAuthRequestErrorMessage(
          requestError,
          "Impossible de renvoyer le lien. Vérifiez le SMTP et les URL autorisées dans Supabase.",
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
          <span className="brand-mark"><Activity size={19} strokeWidth={2.5} /></span>
          <span className="brand-name">LeadPilot <span>AI</span></span>
        </Link>
        <div className="auth-brand-copy">
          <p className="eyebrow">CRÉER MON ESPACE</p>
          <h1>Un espace de prospection sécurisé pour votre activité.</h1>
          <p>Vos données restent liées à votre compte Supabase.</p>
        </div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-card">
          <p className="eyebrow">NOUVEAU COMPTE</p>
          <h2>Inscription</h2>
          <p className="auth-form-description">Créez votre accès LeadPilot en quelques secondes.</p>
          <form onSubmit={submit} noValidate>
            <label className="auth-label" htmlFor="fullName">Nom complet</label>
            <div className="auth-input-wrap">
              <UserRound size={16} aria-hidden="true" />
              <input id="fullName" value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" />
            </div>
            <label className="auth-label" htmlFor="email">Adresse e-mail</label>
            <div className="auth-input-wrap">
              <Mail size={16} aria-hidden="true" />
              <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
            </div>
            <label className="auth-label" htmlFor="password">Mot de passe</label>
            <div className="auth-input-wrap">
              <LockKeyhole size={16} aria-hidden="true" />
              <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
            </div>
            <label className="auth-label" htmlFor="confirmPassword">Confirmer le mot de passe</label>
            <div className="auth-input-wrap">
              <LockKeyhole size={16} aria-hidden="true" />
              <input id="confirmPassword" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" />
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            {success && <p className="auth-success" role="status">{success}</p>}
            {success && (
              <button
                className="auth-resend"
                type="button"
                onClick={resendConfirmation}
                disabled={resending}
              >
                {resending ? "Envoi…" : "Renvoyer l’e-mail de confirmation"}
              </button>
            )}
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Création…" : "Créer mon compte"}
              {!loading && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </form>
          <div className="auth-links"><Link href="/login">J’ai déjà un compte</Link></div>
        </div>
      </section>
    </main>
  );
}
