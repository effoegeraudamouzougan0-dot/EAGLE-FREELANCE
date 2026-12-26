import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { contract_id: string } },
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }
  const contractId = z.string().uuid().safeParse(params.contract_id);
  if (!contractId.success) {
    return NextResponse.json({ error: "Le contrat est invalide." }, { status: 400 });
  }
  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.RESEND_FROM;
  if (!apiKey || !sender) {
    return NextResponse.json(
      { error: "Configurez RESEND_API_KEY et RESEND_FROM dans les variables Netlify." },
      { status: 503 },
    );
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Connectez-vous pour envoyer ce contrat." }, { status: 401 });
  }
  const { data: contract, error: contractError } = await supabase
    .from("contracts")
    .select("id, lead_id, public_token, client_name, client_email, title, description, total_fcfa, deposit_fcfa, status, expires_at")
    .eq("id", contractId.data)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (contractError) {
    return NextResponse.json({ error: "Impossible de charger ce contrat." }, { status: 500 });
  }
  if (!contract) {
    return NextResponse.json({ error: "Ce contrat n’existe pas dans votre espace." }, { status: 404 });
  }
  if (contract.status !== "draft") {
    return NextResponse.json({ error: "Ce contrat a déjà été envoyé ou traité." }, { status: 409 });
  }
  if (!contract.client_email) {
    return NextResponse.json({ error: "Ajoutez une adresse e-mail au contrat avant l’envoi." }, { status: 422 });
  }
  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .select("id")
    .eq("id", contract.lead_id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (leadError || !lead) {
    return NextResponse.json({ error: "Impossible de vérifier le prospect associé au contrat." }, { status: 500 });
  }

  const { data: claimed, error: claimError } = await supabase
    .from("contracts")
    .update({ status: "sent", updated_at: new Date().toISOString() })
    .eq("id", contract.id)
    .eq("owner_id", user.id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (claimError) {
    return NextResponse.json({ error: "Impossible de réserver l’envoi du contrat." }, { status: 500 });
  }
  if (!claimed) {
    return NextResponse.json({ error: "Ce contrat a déjà été envoyé ou traité." }, { status: 409 });
  }

  const publicUrl = new URL(`/contrat/${contract.public_token}`, request.nextUrl.origin).toString();
  const text = [
    `Bonjour ${contract.client_name},`,
    "",
    `Veuillez consulter et accepter le contrat « ${contract.title} » ici :`,
    publicUrl,
    "",
    `Montant total : ${contract.total_fcfa} FCFA.`,
    `Acompte demandé : ${contract.deposit_fcfa} FCFA.`,
    contract.description ? `\nDétails : ${contract.description}` : "",
    "",
    "Après acceptation, le lien permettra de régler l’acompte via SasPay.",
  ].filter(Boolean).join("\n");

  let sendError: string | null = null;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `leadpilot-contract-${contract.id}`,
      },
      body: JSON.stringify({
        from: sender,
        to: [contract.client_email],
        subject: `Contrat à consulter : ${contract.title}`,
        text,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      sendError =
        response.status === 401
          ? "La clé Resend est refusée. Vérifiez RESEND_API_KEY."
          : response.status === 403
            ? "Resend refuse l’expéditeur. Vérifiez le domaine validé dans RESEND_FROM."
            : response.status === 429
              ? "Resend limite temporairement les envois. Réessayez plus tard."
              : "Resend n’a pas pu envoyer ce contrat.";
    }
  } catch {
    sendError = "Resend est momentanément inaccessible. Vérifiez son tableau de bord avant de réessayer.";
  }

  if (sendError) {
    const { error: releaseError } = await supabase
      .from("contracts")
      .update({ status: "draft", updated_at: new Date().toISOString() })
      .eq("id", contract.id)
      .eq("owner_id", user.id)
      .eq("status", "sent");
    if (releaseError) {
      return NextResponse.json(
        { error: `${sendError} Le statut du contrat n’a pas pu être réinitialisé.` },
        { status: 500 },
      );
    }
    return NextResponse.json({ error: sendError }, { status: 502 });
  }

  const now = new Date().toISOString();
  const { error: leadUpdateError } = await supabase
    .from("leads")
    .update({ status: "contract_sent", last_contacted_at: now })
    .eq("id", lead.id)
    .eq("owner_id", user.id)
    .in("status", ["detected", "contacted", "contract_sent"]);
  const { error: auditError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "contract.emailed",
    entity_type: "contract",
    entity_id: contract.id,
    metadata: { lead_id: lead.id, recipient_email: contract.client_email },
  });
  if (leadUpdateError || auditError) {
    return NextResponse.json(
      { error: "Le contrat est envoyé, mais le suivi du prospect ou le journal d’audit est incomplet." },
      { status: 500 },
    );
  }
  return NextResponse.json({ success: true, status: "sent", publicUrl });
}
