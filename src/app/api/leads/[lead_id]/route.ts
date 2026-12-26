import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const paramsSchema = z.string().uuid();
const requestSchema = z.object({
  status: z.enum(["contacted", "ignored"]),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: { lead_id: string } },
) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }
  const leadId = paramsSchema.safeParse(params.lead_id);
  if (!leadId.success) {
    return NextResponse.json({ error: "Le prospect demandé est invalide." }, { status: 400 });
  }
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Le nouveau statut est invalide." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choisissez un statut valide." }, { status: 400 });
  }
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Connectez-vous pour modifier ce prospect." }, { status: 401 });
  }
  const now = new Date().toISOString();
  const { data: lead, error: updateError } = await supabase
    .from("leads")
    .update({
      status: parsed.data.status,
      ...(parsed.data.status === "contacted" ? { last_contacted_at: now } : {}),
      updated_at: now,
    })
    .eq("id", leadId.data)
    .eq("owner_id", user.id)
    .select("id, status")
    .maybeSingle();
  if (updateError) {
    return NextResponse.json({ error: "Supabase n’a pas pu modifier ce prospect." }, { status: 500 });
  }
  if (!lead) {
    return NextResponse.json({ error: "Ce prospect n’existe pas dans votre espace." }, { status: 404 });
  }
  const { error: auditError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "lead.status_changed",
    entity_type: "lead",
    entity_id: lead.id,
    metadata: { status: lead.status },
  });
  if (auditError) {
    return NextResponse.json(
      { error: "Le statut du prospect est modifié, mais le journal d’audit est incomplet." },
      { status: 500 },
    );
  }
  return NextResponse.json({ success: true, lead });
}
