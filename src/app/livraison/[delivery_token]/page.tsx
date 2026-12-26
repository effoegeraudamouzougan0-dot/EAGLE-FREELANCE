import Link from "next/link";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function DeliveryPage({
  params,
}: {
  params: { delivery_token: string };
}) {
  const token = params.delivery_token;
  if (!/^[A-Za-z0-9_-]{48,200}$/.test(token)) {
    return <DeliveryMessage title="Lien de livraison invalide" message="Demandez à votre prestataire de vérifier le lien." />;
  }

  let title = "";
  let contractTitle = "";
  let content = "";
  let downloadUrl: string | null = null;
  let locked = false;
  try {
    const supabase = createAdminSupabaseClient();
    const { data: item, error: itemError } = await supabase
      .from("deliverables")
      .select("id, owner_id, contract_id, title, description, file_path, status, expires_at")
      .eq("delivery_token", token)
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item || item.status === "revoked") {
      return <DeliveryMessage title="Livrable introuvable" message="Ce lien est invalide ou a été révoqué." />;
    }
    if (item.expires_at && new Date(item.expires_at).getTime() <= Date.now()) {
      return <DeliveryMessage title="Lien expiré" message="Demandez à votre prestataire de créer un nouveau lien de livraison." />;
    }
    const { data: contract, error: contractError } = await supabase
      .from("contracts")
      .select("id, title, status, total_fcfa")
      .eq("id", item.contract_id)
      .eq("owner_id", item.owner_id)
      .maybeSingle();
    if (contractError) throw contractError;
    if (!contract || contract.status === "revoked") {
      return <DeliveryMessage title="Contrat indisponible" message="Ce livrable ne peut plus être partagé." />;
    }
    title = item.title;
    contractTitle = contract.title;

    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("amount_xof")
      .eq("contract_id", contract.id)
      .eq("provider", "saspay")
      .eq("status", "paid");
    if (paymentsError) throw paymentsError;
    const paidTotal = (payments ?? []).reduce((total, payment) => total + payment.amount_xof, 0);
    if (paidTotal < contract.total_fcfa) {
      locked = true;
    } else {
      content = item.description ?? "";
      if (item.file_path) {
        const { data: signedFile, error: signedFileError } = await supabase.storage
          .from("leadpilot-private")
          .createSignedUrl(item.file_path, 300);
        if (signedFileError) throw signedFileError;
        downloadUrl = signedFile.signedUrl;
      }
      if (item.status === "ready") {
        const { error: deliveredError } = await supabase
          .from("deliverables")
          .update({ status: "delivered", delivered_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq("id", item.id)
          .eq("owner_id", item.owner_id)
          .eq("status", "ready");
        if (deliveredError) throw deliveredError;
      }
    }
  } catch {
    return <DeliveryMessage title="Service temporairement indisponible" message="Impossible de vérifier le contrat et le paiement dans Supabase. Réessayez plus tard." />;
  }

  return (
    <main className="public-simple-page">
      <article className="public-simple-card public-delivery-card">
        <p className="eyebrow">LIVRAISON SÉCURISÉE</p>
        <h1>{locked ? "Livrable en attente" : title}</h1>
        <p>{contractTitle}</p>
        {locked ? (
          <p className="public-contract-state" role="status">
            Le téléchargement sera disponible après confirmation du paiement intégral du contrat auprès de SasPay.
          </p>
        ) : (
          <>
            <p className="public-contract-state" role="status">Paiement intégral vérifié. Votre livrable est prêt.</p>
            {content && <pre className="public-delivery-content">{content}</pre>}
            {downloadUrl && (
              <a className="settings-save-button public-delivery-download" href={downloadUrl}>
                Télécharger le fichier
              </a>
            )}
          </>
        )}
        <Link className="section-empty-link" href="/">LeadPilot AI</Link>
      </article>
    </main>
  );
}

function DeliveryMessage({ title, message }: { title: string; message: string }) {
  return (
    <main className="public-simple-page">
      <article className="public-simple-card">
        <p className="eyebrow">LIEN DE LIVRAISON</p>
        <h1>{title}</h1>
        <p>{message}</p>
        <Link className="section-empty-link" href="/">LeadPilot AI</Link>
      </article>
    </main>
  );
}
