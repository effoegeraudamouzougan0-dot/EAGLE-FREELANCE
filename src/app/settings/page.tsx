import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { SettingsForm } from "@/components/settings-form";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Service = {
  name: string;
  priceFcfa: number;
};

type Preferences = {
  services: Service[];
  cities: string[];
  categories: string[];
  minimumScore: number;
  detectionHour: string;
};

function readPreferences(value: unknown): Preferences {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {
      services: [],
      cities: [],
      categories: [],
      minimumScore: 60,
      detectionHour: "05:00",
    };
  }

  const settings = value as Record<string, unknown>;
  const saved =
    settings.leadpilot && typeof settings.leadpilot === "object"
      ? (settings.leadpilot as Record<string, unknown>)
      : {};
  const services = Array.isArray(saved.services)
    ? saved.services.filter(
        (service): service is Service =>
          Boolean(service) &&
          typeof service === "object" &&
          typeof (service as Service).name === "string" &&
          typeof (service as Service).priceFcfa === "number",
      )
    : [];
  const readList = (list: unknown) =>
    Array.isArray(list)
      ? list.filter((entry): entry is string => typeof entry === "string")
      : [];

  return {
    services,
    cities: readList(saved.cities),
    categories: readList(saved.categories),
    minimumScore:
      typeof saved.minimumScore === "number" &&
      saved.minimumScore >= 0 &&
      saved.minimumScore <= 100
        ? saved.minimumScore
        : 60,
    detectionHour:
      typeof saved.detectionHour === "string" &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.detectionHour)
        ? saved.detectionHour
        : "05:00",
  };
}

export default async function SettingsPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/settings");

  const todayInBenin = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Porto-Novo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [
    { data: profile, error: profileError },
    { count: manualRunsToday, error: runsError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, company_name, phone, settings")
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("detection_runs")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id)
      .eq("source", "manual")
      .gte("started_at", `${todayInBenin}T00:00:00+01:00`),
  ]);

  const configurationError = profileError || runsError;
  const apiStatuses = [
    {
      label: "Google Places",
      configured: Boolean(process.env.GOOGLE_PLACES_API_KEY),
      requiredKeys: ["GOOGLE_PLACES_API_KEY"],
    },
    {
      label: "IA (Groq, Gemini ou OpenRouter)",
      configured: Boolean(
        process.env.GROQ_API_KEY ||
          process.env.GEMINI_API_KEY ||
          process.env.OPENROUTER_API_KEY,
      ),
      requiredKeys: ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY"],
    },
    {
      label: "Envoi d’e-mails (Resend)",
      configured: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM),
      requiredKeys: ["RESEND_API_KEY", "RESEND_FROM"],
    },
    {
      label: "Paiement (SasPay)",
      configured: Boolean(
        process.env.SASPAY_API_KEY &&
          process.env.SUPABASE_SERVICE_ROLE_KEY &&
          (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL),
      ),
      requiredKeys: [
        "SASPAY_API_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
        "APP_URL",
      ],
    },
  ];

  return (
    <AppShell>
      <main className="settings-page">
        <div className="settings-heading">
          <div>
            <p className="eyebrow">VOTRE ESPACE LEADPILOT</p>
            <h1>Paramètres</h1>
            <p>Configurez votre profil et les critères de votre prospection.</p>
          </div>
        </div>

        {configurationError ? (
          <div className="settings-error" role="alert">
            Impossible de charger vos paramètres depuis Supabase. Vérifiez la
            connexion, puis réessayez.
          </div>
        ) : (
          <>
            <SettingsForm
              email={user.email ?? ""}
              fullName={profile?.full_name ?? ""}
              companyName={profile?.company_name ?? ""}
              phone={profile?.phone ?? ""}
              preferences={readPreferences(profile?.settings)}
            />

            <section className="settings-card" aria-labelledby="integrations-title">
              <div className="settings-card-heading">
                <div>
                  <p className="eyebrow">CONNEXIONS SERVEUR</p>
                  <h2 id="integrations-title">État des intégrations</h2>
                </div>
                <span className="settings-private-note">
                  Les clés ne sont jamais affichées
                </span>
              </div>
              <div className="integration-list">
                {apiStatuses.map(({ label, configured, requiredKeys }) => (
                  <div className="integration-row" key={label}>
                    <span className="integration-name">{label}</span>
                    <div className="integration-info">
                      <span
                        className={`integration-status ${configured ? "integration-configured" : ""}`}
                      >
                        <span className="status-dot" aria-hidden="true" />
                        {configured ? "Clé présente" : "Clé manquante"}
                      </span>
                      {!configured && (
                        <span className="integration-key-names">
                          {label.startsWith("IA")
                            ? "Configurez au moins une de ces clés : "
                            : "À configurer : "}
                          {requiredKeys.join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="settings-hint">
                Cet état vérifie la présence des variables ; la validité de la clé,
                les autorisations du fournisseur et le quota sont vérifiés lors de
                l’appel du service.
              </p>
              <p className="settings-hint">
                Ajoutez les clés nécessaires dans <code>.env.local</code> en
                local et dans les variables d’environnement Vercel en production.
              </p>
            </section>

            <section className="settings-card settings-quota" aria-labelledby="quota-title">
              <div>
                <p className="eyebrow">AUJOURD’HUI · BÉNIN</p>
                <h2 id="quota-title">Détections manuelles</h2>
                <p>
                  L’historique Supabase indique{" "}
                  <strong>{manualRunsToday ?? 0} / 3</strong> lancement(s)
                  manuel(s) aujourd’hui.
                </p>
              </div>
              <span className="quota-counter" aria-label={`${manualRunsToday ?? 0} sur 3`}>
                {manualRunsToday ?? 0}<span> / 3</span>
              </span>
            </section>
          </>
        )}
      </main>
    </AppShell>
  );
}
