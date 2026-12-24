import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="public-simple-page">
      <article className="public-simple-card">
        <p className="eyebrow">DOCUMENT LÉGAL</p>
        <h1>Conditions d’utilisation</h1>
        <p>
          LeadPilot prépare des propositions et des contrats à partir de vos
          données réelles. L’utilisateur reste responsable de la vérification,
          de l’envoi et du suivi de chaque communication.
        </p>
        <p>
          Aucun envoi automatisé en masse n’est effectué par défaut.
        </p>
        <Link className="section-empty-link" href="/login">Retour à la connexion</Link>
      </article>
    </main>
  );
}
