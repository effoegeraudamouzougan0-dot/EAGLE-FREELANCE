import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { SasPayApiError, saspayRequest } from "@/lib/saspay";

const requestSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{48,200}$/),
  paymentType: z.enum(["deposit", "balance"]).default("deposit"),
});

type PublicContract = {
  id: string;
  owner_id: string;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  title: string;
  total_fcfa: number;
  deposit_fcfa: number;
  status: string;
  expires_at: string | null;
};

type CheckoutResponse = {
  id: string;
  checkout_url: string;
  status: string;
};

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

function publicCheckoutUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "pay.saspay.me";
  } catch {
    return false;
  }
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
    if (error.status === 403) return "La clé SasPay n’autorise pas les encaissements (scope PAYIN requis).";
    if (error.status === 429) return "SasPay limite temporairement les demandes. Attendez avant de réessayer.";
    if (error.status === 422) return "SasPay ne peut pas créer ce paiement. Vérifiez le compte marchand et le montant.";
    if (error.status === 409) return "SasPay signale un conflit. Vérifiez vos sessions avant de réessayer.";
    return "SasPay n’a pas pu préparer le paiement.";
  }
  if (error instanceof Error && error.message.includes("clé SasPay")) {
    return error.message;
  }
  return "Le service de paiement est indisponible. Réessayez plus tard.";
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "La demande de paiement est invalide." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Le lien de contrat est invalide." }, { status: 400 });
  }

  const apiKey = process.env.SASPAY_API_KEY;
  const configuredAppUrl = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  if (!apiKey) {
    return NextResponse.json(
      { error: "SasPay n’est pas configuré. Ajoutez SASPAY_API_KEY dans les variables d’environnement serveur." },
      { status: 503 },
    );
  }
  if (!configuredAppUrl) {
    return NextResponse.json(
      { error: "Configurez APP_URL pour permettre le retour après paiement." },
      { status: 503 },
    );
  }

  let appUrl: URL;
  try {
    appUrl = new URL(configuredAppUrl);
  } catch {
    return NextResponse.json(
      { error: "APP_URL doit contenir une adresse de site valide." },
      { status: 503 },
    );
  }
  if (
    appUrl.protocol !== "https:" &&
    !(appUrl.protocol === "http:" && appUrl.hostname === "localhost")
  ) {
    return NextResponse.json(
      { error: "APP_URL doit utiliser HTTPS en production." },
      { status: 503 },
    );
  }

  try {
    const supabase = createAdminSupabaseClient();
    const { data: contract, error: contractError } = await supabase
      .from("contracts")
      .select(
        "id, owner_id, client_name, client_email, client_phone, title, total_fcfa, deposit_fcfa, status, expires_at",
      )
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
    if (contract.status !== "validated") {
      return NextResponse.json(
        { error: "Acceptez d’abord le contrat avant de payer l’acompte." },
        { status: 409 },
      );
    }
    if (
      !contract.client_email ||
      !z.string().email().safeParse(contract.client_email).success
    ) {
      return NextResponse.json(
        { error: "Une adresse e-mail valide doit être ajoutée au contrat pour payer avec SasPay." },
        { status: 422 },
      );
    }
    if (
      !Number.isSafeInteger(contract.deposit_fcfa) ||
      contract.deposit_fcfa < 1 ||
      contract.deposit_fcfa > contract.total_fcfa ||
      contract.deposit_fcfa !== Math.ceil(contract.total_fcfa / 2)
    ) {
      return NextResponse.json(
        { error: "Le contrat doit demander un acompte égal à 50 % du montant total." },
        { status: 422 },
      );
    }

    const typedContract = contract as PublicContract;
    const { data: existingPayment, error: existingPaymentError } = await supabase
      .from("payments")
      .select("provider_transaction_id, provider_payload")
      .eq("contract_id", typedContract.id)
      .eq("provider", "saspay")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingPaymentError) {
      return NextResponse.json(
        { error: "Impossible de vérifier les paiements déjà ouverts." },
        { status: 500 },
      );
    }
    if (existingPayment) {
      const savedPayload = existingPayment.provider_payload;
      const savedPaymentType =
        savedPayload &&
        typeof savedPayload === "object" &&
        "payment_type" in savedPayload &&
        savedPayload.payment_type === "balance"
          ? "balance"
          : "deposit";
      const savedUrl =
        savedPayload &&
        typeof savedPayload === "object" &&
        "checkout_url" in savedPayload &&
        typeof savedPayload.checkout_url === "string"
          ? savedPayload.checkout_url
          : "";
      if (publicCheckoutUrl(savedUrl)) {
        if (savedPaymentType !== parsed.data.paymentType) {
          return NextResponse.json(
            { error: "Un autre paiement est déjà en cours pour ce contrat." },
            { status: 409 },
          );
        }
        return NextResponse.json({
          success: true,
          checkoutUrl: savedUrl,
          reused: true,
          paymentType: savedPaymentType,
        });
      }
      return NextResponse.json(
        { error: "Un paiement est déjà en cours. Revenez sur cette page et vérifiez son statut." },
        { status: 409 },
      );
    }

    const { data: paidPayments, error: paidPaymentsError } = await supabase
      .from("payments")
      .select("amount_xof")
      .eq("contract_id", typedContract.id)
      .eq("provider", "saspay")
      .eq("status", "paid");
    if (paidPaymentsError) {
      return NextResponse.json(
        { error: "Impossible de calculer le montant déjà réglé." },
        { status: 500 },
      );
    }
    const paidTotal = (paidPayments ?? []).reduce(
      (sum, payment) => sum + payment.amount_xof,
      0,
    );
    let amountToCharge: number;
    if (parsed.data.paymentType === "deposit") {
      if (paidTotal > 0) {
        return NextResponse.json(
          { error: "L’acompte a déjà été payé. Réglez le solde restant." },
          { status: 409 },
        );
      }
      amountToCharge = typedContract.deposit_fcfa;
    } else {
      if (paidTotal < typedContract.deposit_fcfa) {
        return NextResponse.json(
          { error: "Payez d’abord l’acompte avant de régler le solde." },
          { status: 409 },
        );
      }
      amountToCharge = typedContract.total_fcfa - paidTotal;
      if (amountToCharge <= 0) {
        return NextResponse.json(
          { error: "Ce contrat est déjà intégralement payé." },
          { status: 409 },
        );
      }
    }

    const returnUrl = new URL(`/contrat/${encodeURIComponent(parsed.data.token)}`, appUrl);
    returnUrl.searchParams.set("paiement", "retour");
    const payload: CheckoutResponse = await saspayRequest(
      apiKey,
      "/checkout-sessions/",
      {
        method: "POST",
        body: JSON.stringify({
          amount: `${amountToCharge}.00`,
          currency: "XOF",
          country: "BJ",
          description: `${parsed.data.paymentType === "deposit" ? "Acompte" : "Solde"} contrat : ${typedContract.title}`,
          customer_email: typedContract.client_email,
          customer_name: typedContract.client_name,
          ...(typedContract.client_phone
            ? { customer_phone: typedContract.client_phone }
            : {}),
          return_url: returnUrl.toString(),
          metadata: {
            contract_id: typedContract.id,
            payment_type: parsed.data.paymentType,
          },
        }),
      },
    );

    if (!payload.id || !publicCheckoutUrl(payload.checkout_url)) {
      return NextResponse.json(
        { error: "SasPay n’a pas renvoyé un lien de paiement valide." },
        { status: 502 },
      );
    }

    const { error: insertError } = await supabase.from("payments").insert({
      owner_id: typedContract.owner_id,
      contract_id: typedContract.id,
      provider: "saspay",
      provider_transaction_id: payload.id,
      amount_xof: amountToCharge,
      currency: "XOF",
      status: "pending",
      provider_payload: {
        checkout_session_id: payload.id,
        checkout_url: payload.checkout_url,
        payment_type: parsed.data.paymentType,
      },
    });

    if (insertError) {
      const { data: racedPayment } = await supabase
        .from("payments")
        .select("provider_payload")
        .eq("contract_id", typedContract.id)
        .eq("provider", "saspay")
        .eq("status", "pending")
        .maybeSingle();
      const racedPayload = racedPayment?.provider_payload;
      const racedUrl =
        racedPayload &&
        typeof racedPayload === "object" &&
        "checkout_url" in racedPayload &&
        typeof racedPayload.checkout_url === "string"
          ? racedPayload.checkout_url
          : "";
      if (publicCheckoutUrl(racedUrl)) {
        const racedPaymentType =
          racedPayload &&
          typeof racedPayload === "object" &&
          "payment_type" in racedPayload &&
          racedPayload.payment_type === "balance"
            ? "balance"
            : "deposit";
        if (racedPaymentType !== parsed.data.paymentType) {
          return NextResponse.json(
            { error: "Un autre paiement est déjà en cours pour ce contrat." },
            { status: 409 },
          );
        }
        return NextResponse.json({
          success: true,
          checkoutUrl: racedUrl,
          reused: true,
          paymentType: racedPaymentType,
        });
      }
      return NextResponse.json(
        { error: "Supabase n’a pas pu enregistrer cette session de paiement." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      checkoutUrl: payload.checkout_url,
      reused: false,
      paymentType: parsed.data.paymentType,
      amount: amountToCharge,
    });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: 503 },
    );
  }
}
