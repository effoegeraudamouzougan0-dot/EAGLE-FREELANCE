import Link from "next/link";
import { PublicContractActions } from "@/components/public-contract-actions";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

function formatFcfa(amount: number) {
  return `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
}

export default async function ContractPage({
  params,
  searchParams,
}: {
  params: { public_token: string };
  searchParams: { paiement?: string };
}) {
  const token = params.public_token;
  if (!/^[A-Za-z0-9_-]{48,200}$/.test(token)) {
    return (
      <main className="public-simple-page">
        <article className="public-simple-card">
          <p className="eyebrow">LIEN CONTRAT</p>
          <h1>Ce lien n’est pas valide</h1>
          <p>Demandez à votre prestataire de vérifier le lien du contrat.</p>
        </article>
      </main>
    );
  }

  let contract;
  let latestPayment;
  let paidTotal = 0;
  try {
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase
      .from("contracts")
      .select("id, client_name, title, description, total_fcfa, deposit_fcfa, status, expires_at")
      .eq("public_token", token)
      .maybeSingle();

    if (error) throw error;
    contract = data;
    if (contract) {
      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .select("status, amount_xof")
        .eq("contract_id", contract.id)
        .eq("provider", "saspay")
        .order("created_at", { ascending: false })
        .limit(50);
      if (paymentError) throw paymentError;
      latestPayment = payment?.[0] ?? null;
      paidTotal = (payment ?? [])
        .filter((entry) => entry.status === "paid")
        .reduce((total, entry) => total + entry.amount_xof, 0);
    }
  } catch {
    return (
      <main className="public-simple-page">
        <article className="public-simple-card">
          <p className="eyebrow">LIEN CONTRAT</p>
          <h1>Service temporairement indisponible</h1>
          <p>
            Impossible de vérifier ce contrat dans Supabase. Réessayez plus tard
            ou contactez votre prestataire.
          </p>
        </article>
      </main>
    );
  }

  if (!contract || contract.status === "revoked") {
    return (
      <main className="public-simple-page">
        <article className="public-simple-card">
          <p className="eyebrow">LIEN CONTRAT</p>
          <h1>Contrat introuvable</h1>
          <p>Ce lien est invalide ou a été révoqué. Contactez votre prestataire.</p>
        </article>
      </main>
    );
  }

  const expired =
    Boolean(contract.expires_at) &&
    new Date(contract.expires_at as string).getTime() <= Date.now();

  return (
    <main className="public-simple-page">
      <article className="public-simple-card">
        <p className="eyebrow">CONTRAT SÉCURISÉ</p>
        <h1>{contract.title}</h1>
        <p className="public-contract-client">Pour {contract.client_name}</p>
        {contract.description && <p>{contract.description}</p>}
        <dl className="public-contract-amounts">
          <div>
            <dt>Montant total</dt>
            <dd>{formatFcfa(contract.total_fcfa)}</dd>
          </div>
          <div>
            <dt>Acompte demandé</dt>
            <dd>{formatFcfa(contract.deposit_fcfa)}</dd>
          </div>
        </dl>
        {contract.status !== "sent" && contract.status !== "validated" && (
          <p className="public-contract-state">
            Ce contrat n’est pas encore prêt à être accepté.
          </p>
        )}
        <PublicContractActions
          token={token}
          contractStatus={contract.status}
          latestPaymentStatus={latestPayment?.status ?? null}
          initialPaidTotal={paidTotal}
          totalAmount={contract.total_fcfa}
          depositAmount={contract.deposit_fcfa}
          returningFromPayment={searchParams.paiement === "retour"}
          expired={expired}
        />
        <Link className="section-empty-link" href="/">
          LeadPilot AI
        </Link>
      </article>
    </main>
  );
}
