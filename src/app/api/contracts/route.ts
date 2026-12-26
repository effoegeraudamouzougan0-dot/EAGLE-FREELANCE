import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  leadId: z.string().uuid(),
  clientName: z.string().trim().min(2).max(120),
  clientEmail: z.string().trim().email().max(254),
  clientPhone: z.string().trim().max(30).optional().default(""),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(3000).default(""),
  totalFcfa: z.number().int().min(1).max(100_000_000),
});

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Le contrat envoyé est invalide." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Vérifiez les coordonnées du client, le titre et le montant du contrat." },
      { status: 400 },
    );
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Connectez-vous pour créer un contrat." }, { status: 401 });
  }

  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .select("id, name")
    .eq("id", parsed.data.leadId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (leadError) {
    return NextResponse.json({ error: "Impossible de vérifier le prospect sélectionné." }, { status: 500 });
  }
  if (!lead) {
    return NextResponse.json({ error: "Ce prospect n’existe pas dans votre espace." }, { status: 404 });
  }

  const publicToken = randomBytes(36).toString("base64url");
  const depositFcfa = Math.ceil(parsed.data.totalFcfa / 2);
  const { data: contract, error: contractError } = await supabase
    .from("contracts")
    .insert({
      owner_id: user.id,
      lead_id: lead.id,
      public_token: publicToken,
      client_name: parsed.data.clientName,
      client_email: parsed.data.clientEmail,
      client_phone: parsed.data.clientPhone || null,
      title: parsed.data.title,
      description: parsed.data.description,
      total_fcfa: parsed.data.totalFcfa,
      deposit_fcfa: depositFcfa,
      status: "draft",
    })
    .select("id, lead_id, title, client_name, client_email, total_fcfa, deposit_fcfa, status, created_at")
    .single();
  if (contractError || !contract) {
    return NextResponse.json({ error: "Supabase n’a pas pu enregistrer le contrat." }, { status: 500 });
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "contract.created",
    entity_type: "contract",
    entity_id: contract.id,
    metadata: { lead_id: lead.id, total_fcfa: contract.total_fcfa },
  });
  if (auditError) {
    return NextResponse.json(
      { error: "Le contrat est enregistré, mais son journal d’audit est incomplet." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    success: true,
    contract,
    publicUrl: new URL(`/contrat/${publicToken}`, request.nextUrl.origin).toString(),
  });
}
