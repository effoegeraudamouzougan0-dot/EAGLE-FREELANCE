import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { SasPayApiError, saspayRequest } from "@/lib/saspay";

const requestSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{48,200}$/),
});

type CheckoutStatus = {
  id: string;
  status: string;
  transaction_id: string | null;
  transaction_status: string | null;
};

type VerifiedPayment = {
  id: string;
  status: string;
  requested_amount: string;
  debited_amount: string;
  net_amount: string;
  currency: string;
};

function paidAmount(payments: Array<{ amount_xof: number }>) {
  return payments.reduce((total, payment) => total + payment.amount_xof, 0);
}

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

function xofInteger(value: string) {
  if (!/^(?:0|[1-9]\d*)(?:\.00)?$/.test(value)) return null;
  const whole = Number(value.replace(/\.00$/, ""));
  return Number.isSafeInteger(whole) ? whole : null;
}

function apiErrorMessage(error: unknown) {
  if (
    error instanceof Error &&
    error.message.includes("SUPABASE_SERVICE_ROLE_KEY")
  ) {
    return "La clé serveur Supabase manque. Ajoutez SUPABASE_SERVICE_ROLE_KEY dans les variables serveur.";
  }
  if (error instanceof SasPayApiError) {
    if (error.status === 401) return "La clé SasPay est refusée. Vérifiez SASPAY_API_KEY.";
    if (error.status === 403) return "La clé SasPay n’autorise pas la vérification des paiements.";
    if (error.status === 429) return "SasPay limite temporairement les vérifications. Attendez avant de réessayer.";
    if (error.status === 404) return "SasPay ne trouve pas cette session de paiement.";
  }
  return "Impossible de vérifier le paiement auprès de SasPay pour le moment.";
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "La demande de vérification est invalide." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Le lien de contrat est invalide." }, { status: 400 });
  }

  const apiKey = process.env.SASPAY_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "SasPay n’est pas configuré. Ajoutez SASPAY_API_KEY dans les variables d’environnement serveur." },
      { status: 503 },
    );
  }

  try {
    const supabase = createAdminSupabaseClient();
    const { data: contract, error: contractError } = await supabase
      .from("contracts")
      .select("id, owner_id, lead_id, status, expires_at, deposit_fcfa, total_fcfa")
      .eq("public_token", parsed.data.token)
      .maybeSingle();

    if (contractError) {
      return NextResponse.json(
        { error: "Impossible de vérifier le contrat dans Supabase." },
        { status: 500 },
      );
    }
    if (!contract || contract.status === "revoked") {
      return NextResponse.json({ error: "Ce lien de contrat n’est plus valide." }, { status: 404 });
    }
    if (contract.expires_at && new Date(contract.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "Ce contrat a expiré." }, { status: 410 });
    }

    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("id, provider_transaction_id, amount_xof, status, provider_payload")
      .eq("contract_id", contract.id)
      .eq("provider", "saspay")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (paymentError) {
      return NextResponse.json(
        { error: "Impossible de lire l’état du paiement dans Supabase." },
        { status: 500 },
      );
    }
    if (!payment) {
      return NextResponse.json(
        { error: "Aucun paiement SasPay n’a encore été lancé pour ce contrat." },
        { status: 404 },
      );
    }

    if (payment.status === "paid") {
      const { data: paidPayments, error: paidTotalError } = await supabase
        .from("payments")
        .select("amount_xof")
        .eq("contract_id", contract.id)
        .eq("provider", "saspay")
        .eq("status", "paid");
      if (paidTotalError) {
        return NextResponse.json({ error: "Impossible de calculer le total payé." }, { status: 500 });
      }
      const totalPaid = paidAmount(paidPayments ?? []);
      const nextLeadStatus =
        totalPaid >= contract.total_fcfa ? "settled" : "deposit_paid";
      const { error: leadError } = await supabase
        .from("leads")
        .update({ status: nextLeadStatus })
        .eq("id", contract.lead_id)
        .eq("owner_id", contract.owner_id)
        .in("status", ["validated", "contract_sent", "deposit_paid", "settled"]);
      if (leadError) {
        return NextResponse.json(
          { error: "Le paiement est confirmé, mais le statut du prospect n’a pas pu être actualisé." },
          { status: 500 },
        );
      }
      return NextResponse.json({
        status: "paid",
        paidTotal: totalPaid,
        remainingAmount: Math.max(contract.total_fcfa - totalPaid, 0),
      });
    }
    if (payment.status !== "pending") {
      return NextResponse.json({ status: payment.status });
    }
    const savedPaymentType =
      payment.provider_payload &&
      typeof payment.provider_payload === "object" &&
      "payment_type" in payment.provider_payload &&
      payment.provider_payload.payment_type === "balance"
        ? "balance"
        : "deposit";
    const { data: priorPaidPayments, error: priorPaidError } = await supabase
      .from("payments")
      .select("amount_xof")
      .eq("contract_id", contract.id)
      .eq("provider", "saspay")
      .eq("status", "paid");
    if (priorPaidError) {
      return NextResponse.json({ error: "Impossible de calculer le solde avant vérification." }, { status: 500 });
    }
    const priorPaidTotal = paidAmount(priorPaidPayments ?? []);
    const expectedAmount =
      savedPaymentType === "deposit"
        ? priorPaidTotal === 0
          ? contract.deposit_fcfa
          : null
        : priorPaidTotal >= contract.deposit_fcfa
          ? contract.total_fcfa - priorPaidTotal
          : null;
    if (expectedAmount === null || expectedAmount <= 0 || payment.amount_xof !== expectedAmount) {
      return NextResponse.json(
        { error: "Le montant de cette session SasPay ne correspond plus au solde du contrat." },
        { status: 409 },
      );
    }

    const checkout = await saspayRequest<CheckoutStatus>(
      apiKey,
      `/checkout-sessions/${encodeURIComponent(payment.provider_transaction_id)}/status/`,
      { method: "GET" },
    );

    if (
      checkout.transaction_status !== "SUCCESS" ||
      typeof checkout.transaction_id !== "string"
    ) {
      const finalStatus =
        checkout.status === "CANCELLED" || checkout.status === "EXPIRED"
          ? "cancelled"
          : checkout.transaction_status === "FAILED"
            ? "failed"
            : "pending";
      if (finalStatus !== "pending") {
        const { error: paymentUpdateError } = await supabase
          .from("payments")
          .update({
            status: finalStatus,
            provider_payload: {
              checkout_session_id: payment.provider_transaction_id,
              payment_type: savedPaymentType,
              checkout_status: checkout.status,
              transaction_status: checkout.transaction_status,
            },
            updated_at: new Date().toISOString(),
          })
          .eq("id", payment.id)
          .eq("status", "pending");
        if (paymentUpdateError) {
          return NextResponse.json(
            { error: "SasPay a terminé la session, mais Supabase n’a pas pu enregistrer son statut." },
            { status: 500 },
          );
        }
      }
      return NextResponse.json({ status: finalStatus });
    }

    const verified = await saspayRequest<VerifiedPayment>(
      apiKey,
      `/payments/${encodeURIComponent(checkout.transaction_id)}/verify/`,
      { method: "GET" },
    );
    const requestedAmount = xofInteger(verified.requested_amount);
    const chargedAmount = xofInteger(verified.debited_amount);
    const netAmount = xofInteger(verified.net_amount);

    if (
      verified.status !== "SUCCESS" ||
      verified.id !== checkout.transaction_id ||
      verified.currency !== "XOF" ||
      requestedAmount !== payment.amount_xof ||
      requestedAmount !== expectedAmount ||
      chargedAmount === null ||
      netAmount === null
    ) {
      return NextResponse.json(
        { error: "La vérification SasPay ne correspond pas au montant prévu du contrat." },
        { status: 409 },
      );
    }

    const { data: updatedPayment, error: updatePaymentError } = await supabase
      .from("payments")
      .update({
        status: "paid",
        paid_at: new Date().toISOString(),
        charged_xof: chargedAmount,
        net_amount_xof: netAmount,
        provider_payload: {
          checkout_session_id: payment.provider_transaction_id,
          payment_type: savedPaymentType,
          transaction_id: verified.id,
          requested_amount: verified.requested_amount,
          debited_amount: verified.debited_amount,
          net_amount: verified.net_amount,
          currency: verified.currency,
          status: verified.status,
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", payment.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (updatePaymentError) {
      return NextResponse.json(
        { error: "Le paiement est confirmé par SasPay, mais Supabase n’a pas pu l’enregistrer." },
        { status: 500 },
      );
    }
    if (!updatedPayment) {
      const { data: latestPayment } = await supabase
        .from("payments")
        .select("status")
        .eq("id", payment.id)
        .maybeSingle();
      const { data: completedPayments } = await supabase
        .from("payments")
        .select("amount_xof")
        .eq("contract_id", contract.id)
        .eq("provider", "saspay")
        .eq("status", "paid");
      const completedTotal = paidAmount(completedPayments ?? []);
      return NextResponse.json({
        status: latestPayment?.status === "paid" ? "paid" : "pending",
        paidTotal: completedTotal,
        remainingAmount: Math.max(contract.total_fcfa - completedTotal, 0),
      });
    }

    const nextPaidTotal = priorPaidTotal + payment.amount_xof;
    const nextLeadStatus =
      nextPaidTotal >= contract.total_fcfa ? "settled" : "deposit_paid";
    const { error: leadError } = await supabase
      .from("leads")
      .update({ status: nextLeadStatus })
      .eq("id", contract.lead_id)
      .eq("owner_id", contract.owner_id)
      .in("status", ["validated", "contract_sent", "deposit_paid", "settled"]);
    const { error: auditError } = await supabase.from("audit_logs").insert({
      owner_id: contract.owner_id,
      action: "payment.saspay.deposit_paid",
      entity_type: "contract",
      entity_id: contract.id,
      metadata: {
        payment_id: payment.id,
        charged_xof: chargedAmount,
        net_amount_xof: netAmount,
      },
    });

    if (leadError || auditError) {
      return NextResponse.json(
        { error: "Paiement confirmé, mais la mise à jour du suivi Supabase est incomplète." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      status: "paid",
      chargedAmount,
      netAmount,
      paidTotal: nextPaidTotal,
      remainingAmount: Math.max(contract.total_fcfa - nextPaidTotal, 0),
    });
  } catch (error) {
    return NextResponse.json({ error: apiErrorMessage(error) }, { status: 503 });
  }
}
