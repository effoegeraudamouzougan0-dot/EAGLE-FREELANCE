import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().max(100).default(""),
  city: z.string().trim().max(100).default(""),
  phone: z.string().trim().max(30).default(""),
  website: z.string().trim().url().max(500).or(z.literal("")).default(""),
  estimatedBudget: z.number().int().min(0).max(100_000_000).default(0),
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
    return NextResponse.json({ error: "Les informations du prospect sont invalides." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Saisissez un nom valide, une URL correcte et un budget en FCFA valide." },
      { status: 400 },
    );
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Connectez-vous pour ajouter un prospect." }, { status: 401 });
  }

  const { data: lead, error: insertError } = await supabase
    .from("leads")
    .insert({
      owner_id: user.id,
      place_id: `manual:${user.id}:${randomUUID()}`,
      name: parsed.data.name,
      category: parsed.data.category || null,
      city: parsed.data.city || null,
      phone: parsed.data.phone || null,
      website_uri: parsed.data.website || null,
      opportunity_score: 0,
      estimated_budget: parsed.data.estimatedBudget,
      source: "manual",
      score_explanation: { reasons: ["Prospect ajouté manuellement."] },
    })
    .select("id, name")
    .single();

  if (insertError || !lead) {
    return NextResponse.json({ error: "Supabase n’a pas pu enregistrer ce prospect." }, { status: 500 });
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "lead.created",
    entity_type: "lead",
    entity_id: lead.id,
    metadata: { source: "manual" },
  });

  return NextResponse.json(
    {
      success: true,
      lead,
      ...(auditError ? { warning: "Le prospect est enregistré, mais son journal d’audit est incomplet." } : {}),
    },
    { status: 201 },
  );
}
