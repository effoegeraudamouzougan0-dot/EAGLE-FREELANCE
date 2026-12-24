import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="public-simple-page">
      <article className="public-simple-card">
        <p className="eyebrow">DOCUMENT LÉGAL</p>
        <h1>Politique de confidentialité</h1>
        <p>
          LeadPilot traite uniquement les informations nécessaires à la gestion
          de votre compte, de vos prospects, de vos contrats et de vos livrables.
          Les données sont protégées par les règles d’accès de Supabase.
        </p>
        <p>
          Nous ne vendons aucune donnée personnelle. Les droits d’accès,
          de correction et de suppression peuvent être exercés depuis votre espace.
        </p>
        <Link className="section-empty-link" href="/login">Retour à la connexion</Link>
      </article>
    </main>
  );
}
