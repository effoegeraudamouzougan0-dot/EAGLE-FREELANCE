import Link from "next/link";

export default function ContractPage({
  params,
}: {
  params: { public_token: string };
}) {
  return (
    <main className="public-simple-page">
      <article className="public-simple-card">
        <p className="eyebrow">LIEN CONTRAT</p>
        <h1>Contrat sécurisé</h1>
        <p>
          Ce lien est préparé pour afficher uniquement le contrat associé au
          jeton. La validation publique sera activée à l’étape contrats.
        </p>
        <p>Référence : {params.public_token.slice(0, 8)}••••</p>
        <Link className="section-empty-link" href="/login">Accéder à LeadPilot</Link>
      </article>
    </main>
  );
}
