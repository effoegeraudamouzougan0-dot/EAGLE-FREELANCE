import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  recipientEmail: z.string().trim().email().max(254),
});

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { proposal_id: string } },
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }
  const proposalId = z.string().uuid().safeParse(params.proposal_id);
  if (!proposalId.success) {
    return NextResponse.json({ error: "La proposition est invalide." }, { status: 400 });
  }
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "L’adresse du destinataire est invalide." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Saisissez une adresse e-mail valide." }, { status: 400 });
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
    return NextResponse.json({ error: "Connectez-vous pour envoyer cette proposition." }, { status: 401 });
  }
  const { data: proposal, error: proposalError } = await supabase
    .from("proposals")
    .select("id, lead_id, channel, subject, message, status")
    .eq("id", proposalId.data)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (proposalError) {
    return NextResponse.json({ error: "Impossible de charger cette proposition." }, { status: 500 });
  }
  if (!proposal) {
    return NextResponse.json({ error: "Cette proposition n’existe pas dans votre espace." }, { status: 404 });
  }
  if (proposal.channel !== "email") {
    return NextResponse.json({ error: "Cette proposition n’a pas été préparée pour un envoi par e-mail." }, { status: 409 });
  }
  if (proposal.status !== "draft") {
    return NextResponse.json({ error: "Cette proposition a déjà été envoyée ou est en cours d’envoi." }, { status: 409 });
  }
  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .select("id, name")
    .eq("id", proposal.lead_id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (leadError || !lead) {
    return NextResponse.json({ error: "Impossible de vérifier le prospect associé." }, { status: 500 });
  }

  const { data: claimed, error: claimError } = await supabase
    .from("proposals")
    .update({ status: "ready", updated_at: new Date().toISOString() })
    .eq("id", proposal.id)
    .eq("owner_id", user.id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (claimError) {
    return NextResponse.json({ error: "Impossible de réserver l’envoi de cette proposition." }, { status: 500 });
  }
  if (!claimed) {
    return NextResponse.json({ error: "Cette proposition a déjà été envoyée ou est en cours d’envoi." }, { status: 409 });
  }

  let providerError: string | null = null;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `leadpilot-proposal-${proposal.id}`,
      },
      body: JSON.stringify({
        from: sender,
        to: [parsed.data.recipientEmail],
        subject: proposal.subject || `Proposition pour ${lead.name}`,
        text: proposal.message,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      providerError =
        response.status === 401
          ? "La clé Resend est refusée. Vérifiez RESEND_API_KEY."
          : response.status === 403
            ? "Resend refuse l’expéditeur. Vérifiez le domaine validé dans RESEND_FROM."
            : response.status === 429
              ? "Resend limite temporairement les envois. Réessayez plus tard."
              : "Resend n’a pas pu envoyer cet e-mail.";
    }
  } catch {
    providerError = "Resend est momentanément inaccessible. Vérifiez son tableau de bord avant de réessayer.";
  }

  if (providerError) {
    const { error: releaseError } = await supabase
      .from("proposals")
      .update({ status: "draft", updated_at: new Date().toISOString() })
      .eq("id", proposal.id)
      .eq("owner_id", user.id)
      .eq("status", "ready");
    if (releaseError) {
      return NextResponse.json(
        { error: `${providerError} L’état de la proposition n’a pas pu être réinitialisé.` },
        { status: 500 },
      );
    }
    return NextResponse.json({ error: providerError }, { status: 502 });
  }

  const sentAt = new Date().toISOString();
  const { error: sentError } = await supabase
    .from("proposals")
    .update({ status: "sent", sent_at: sentAt, updated_at: sentAt })
    .eq("id", proposal.id)
    .eq("owner_id", user.id)
    .eq("status", "ready");
  if (sentError) {
    return NextResponse.json(
      { error: "L’e-mail a été envoyé, mais son statut n’a pas pu être enregistré dans Supabase." },
      { status: 500 },
    );
  }

  const { error: leadUpdateError } = await supabase
    .from("leads")
    .update({ status: "contacted", last_contacted_at: sentAt })
    .eq("id", lead.id)
    .eq("owner_id", user.id)
    .in("status", ["detected", "contacted"]);
  const { error: auditError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "proposal.emailed",
    entity_type: "proposal",
    entity_id: proposal.id,
    metadata: { lead_id: lead.id, recipient_email: parsed.data.recipientEmail },
  });
  if (leadUpdateError || auditError) {
    return NextResponse.json(
      { error: "L’e-mail est envoyé, mais le suivi du prospect ou le journal d’audit est incomplet." },
      { status: 500 },
    );
  }
  return NextResponse.json({ success: true, status: "sent" });
}
