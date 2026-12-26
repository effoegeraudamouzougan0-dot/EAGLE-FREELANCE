"use client";

import { useState, type FormEvent } from "react";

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

type SettingsFormProps = {
  email: string;
  fullName: string;
  companyName: string;
  phone: string;
  preferences: Preferences;
};

function lines(value: string) {
  return value
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function SettingsForm({
  email,
  fullName,
  companyName,
  phone,
  preferences,
}: SettingsFormProps) {
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSaving(true);

    const formData = new FormData(event.currentTarget);
    const services = String(formData.get("services") ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, ...priceParts] = line.split("|");
        return {
          name: name.trim(),
          priceFcfa: Number(priceParts.join("|").trim()),
        };
      });
    const minimumScore = Number(formData.get("minimumScore"));

    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.get("fullName"),
          companyName: formData.get("companyName"),
          phone: formData.get("phone"),
          services,
          cities: lines(String(formData.get("cities") ?? "")),
          categories: lines(String(formData.get("categories") ?? "")),
          minimumScore,
          detectionHour: formData.get("detectionHour"),
        }),
      });
      const result: unknown = await response.json();
      const errorMessage =
        result &&
        typeof result === "object" &&
        "error" in result &&
        typeof result.error === "string"
          ? result.error
          : "Une erreur est survenue. Vos paramètres n’ont pas été enregistrés.";

      if (!response.ok) {
        setMessage(errorMessage);
        return;
      }

      setMessage("Vos paramètres ont été enregistrés dans Supabase.");
    } catch {
      setMessage(
        "Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={saveSettings}>
      <section className="settings-card" aria-labelledby="profile-title">
        <div className="settings-card-heading">
          <div>
            <p className="eyebrow">VOTRE COMPTE</p>
            <h2 id="profile-title">Profil professionnel</h2>
          </div>
          <span className="settings-readonly-email">{email}</span>
        </div>
        <div className="settings-fields settings-fields-profile">
          <label className="settings-field">
            <span>Nom complet</span>
            <input
              autoComplete="name"
              maxLength={100}
              name="fullName"
              required
              defaultValue={fullName}
            />
          </label>
          <label className="settings-field">
            <span>Nom de l’activité</span>
            <input
              autoComplete="organization"
              maxLength={120}
              name="companyName"
              defaultValue={companyName}
            />
          </label>
          <label className="settings-field">
            <span>Téléphone professionnel</span>
            <input
              autoComplete="tel"
              maxLength={30}
              name="phone"
              type="tel"
              defaultValue={phone}
            />
          </label>
        </div>
      </section>

      <section className="settings-card" aria-labelledby="prospecting-title">
        <div className="settings-card-heading">
          <div>
            <p className="eyebrow">VOS CRITÈRES</p>
            <h2 id="prospecting-title">Préférences de prospection</h2>
          </div>
        </div>
        <div className="settings-fields">
          <label className="settings-field settings-field-wide">
            <span>Services et prix (FCFA)</span>
            <textarea
              name="services"
              placeholder={"Création de logo | 75000\nSite web vitrine | 250000"}
              defaultValue={preferences.services
                .map((service) => `${service.name} | ${service.priceFcfa}`)
                .join("\n")}
              rows={4}
            />
            <span className="settings-hint">
              Une ligne par service, au format <code>Nom | prix en FCFA</code>.
              Ces exemples sont des indications : remplacez-les par vos tarifs.
            </span>
          </label>
          <label className="settings-field">
            <span>Villes ciblées</span>
            <textarea
              name="cities"
              placeholder="Cotonou, Porto-Novo"
              defaultValue={preferences.cities.join(", ")}
              rows={3}
            />
            <span className="settings-hint">Séparez les villes par une virgule ou un retour à la ligne.</span>
          </label>
          <label className="settings-field">
            <span>Catégories d’activité</span>
            <textarea
              name="categories"
              placeholder="Restaurant, commerce, artisan"
              defaultValue={preferences.categories.join(", ")}
              rows={3}
            />
            <span className="settings-hint">Séparez les catégories par une virgule ou un retour à la ligne.</span>
          </label>
          <label className="settings-field">
            <span>Score minimum d’opportunité</span>
            <input
              name="minimumScore"
              type="number"
              min={0}
              max={100}
              required
              defaultValue={preferences.minimumScore}
            />
            <span className="settings-hint">Valeur comprise entre 0 et 100.</span>
          </label>
          <label className="settings-field">
            <span>Heure de détection souhaitée (heure du Bénin)</span>
            <input
              name="detectionHour"
              type="time"
              required
              defaultValue={preferences.detectionHour}
            />
            <span className="settings-hint">
              Le lancement automatique nécessite une tâche planifiée configurée séparément sur Netlify.
            </span>
          </label>
        </div>
      </section>

      <div className="settings-form-footer">
        <p aria-live="polite" className="settings-form-message">
          {message}
        </p>
        <button className="settings-save-button" disabled={isSaving} type="submit">
          {isSaving ? "Enregistrement…" : "Enregistrer les paramètres"}
        </button>
      </div>
    </form>
  );
}
