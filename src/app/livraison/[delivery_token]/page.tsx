import Link from "next/link";

export default function DeliveryPage({
  params,
}: {
  params: { delivery_token: string };
}) {
  return (
    <main className="public-simple-page">
      <article className="public-simple-card">
        <p className="eyebrow">LIEN DE LIVRAISON</p>
        <h1>Livraison sécurisée</h1>
        <p>
          Le téléchargement sera proposé uniquement après paiement intégral
          vérifié par le webhook sécurisé FedaPay.
        </p>
        <p>Référence : {params.delivery_token.slice(0, 8)}••••</p>
        <Link className="section-empty-link" href="/login">Accéder à LeadPilot</Link>
      </article>
    </main>
  );
}
