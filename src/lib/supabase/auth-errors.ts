type SupabaseAuthError = {
  code?: string;
  message: string;
  status?: number;
};

export function isCaptchaAuthError(error: SupabaseAuthError) {
  return error.code === "captcha_failed" || /captcha/i.test(error.message);
}

export function getAuthRequestErrorMessage(error: unknown, fallback: string) {
  if (
    error instanceof Error &&
    error.message.includes("variables publiques Supabase sont absentes")
  ) {
    return error.message;
  }
  if (error instanceof Error && error.name === "AbortError") {
    return "Supabase ne répond pas. Vérifiez les variables Vercel et la connexion, puis réessayez.";
  }
  return fallback;
}

export function getAuthEmailErrorMessage(
  error: SupabaseAuthError,
  fallback: string,
) {
  if (isCaptchaAuthError(error)) {
    return CAPTCHA_CONFIGURATION_MESSAGE;
  }

  if (error.code === "over_email_send_rate_limit" || error.status === 429) {
    return "Supabase a temporairement limité l’envoi des e-mails après plusieurs demandes. N’en demandez plus pour le moment. Configurez un fournisseur SMTP personnalisé dans Supabase > Authentication > SMTP Settings, puis réessayez plus tard.";
  }

  return fallback;
}

export const CAPTCHA_CONFIGURATION_MESSAGE =
  "La vérification anti-robot bloque cette action. Dans Supabase, ouvrez Authentication > Bot and Abuse Protection, puis désactivez CAPTCHA : l’application n’intègre pas encore de widget CAPTCHA.";
