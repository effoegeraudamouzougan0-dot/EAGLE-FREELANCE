import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  leadId: z.string().uuid(),
  channel: z.enum(["note", "email", "whatsapp", "call"]),
  message: z.string().trim().min(1).max(4000),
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
    return NextResponse.json({ error: "Le message est invalide." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choisissez un prospect, un canal et un message valide." }, { status: 400 });
  }
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Connectez-vous pour enregistrer cet échange." }, { status: 401 });
  }
  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .select("id")
    .eq("id", parsed.data.leadId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (leadError) {
    return NextResponse.json({ error: "Impossible de vérifier le prospect sélectionné." }, { status: 500 });
  }
  if (!lead) {
    return NextResponse.json({ error: "Ce prospect n’existe pas dans votre espace." }, { status: 404 });
  }
  const { error: saveError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "conversation.logged",
    entity_type: "lead",
    entity_id: lead.id,
    metadata: {
      channel: parsed.data.channel,
      message: parsed.data.message,
    },
  });
  if (saveError) {
    return NextResponse.json({ error: "Supabase n’a pas pu enregistrer cet échange." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
