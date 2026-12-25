import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{48,200}$/);

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { public_token: string } },
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }

  const tokenResult = tokenSchema.safeParse(params.public_token);
  if (!tokenResult.success) {
    return NextResponse.json({ error: "Ce lien de contrat est invalide." }, { status: 404 });
  }

  try {
    const supabase = createAdminSupabaseClient();
    const { data: contract, error: contractError } = await supabase
      .from("contracts")
      .select("id, owner_id, lead_id, status, expires_at")
      .eq("public_token", tokenResult.data)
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
    if (contract.status === "validated") {
      return NextResponse.json({ success: true, status: "validated" });
    }
    if (contract.status !== "sent") {
      return NextResponse.json(
        { error: "Ce contrat n’est pas encore prêt à être accepté." },
        { status: 409 },
      );
    }

    const { data: updatedContract, error: updateError } = await supabase
      .from("contracts")
      .update({
        status: "validated",
        validated_at: new Date().toISOString(),
      })
      .eq("id", contract.id)
      .eq("status", "sent")
      .select("id")
      .maybeSingle();

    if (updateError) {
      return NextResponse.json(
        { error: "Supabase n’a pas pu enregistrer l’acceptation du contrat." },
        { status: 500 },
      );
    }
    if (!updatedContract) {
      return NextResponse.json(
        { error: "Le contrat vient d’être modifié. Rechargez cette page." },
        { status: 409 },
      );
    }

    const { error: leadError } = await supabase
      .from("leads")
      .update({ status: "validated" })
      .eq("owner_id", contract.owner_id)
      .eq("id", contract.lead_id)
      .in("status", ["contacted", "contract_sent"]);

    if (leadError) {
      return NextResponse.json(
        { error: "Contrat accepté, mais la mise à jour du prospect a échoué." },
        { status: 500 },
      );
    }

    const { error: auditError } = await supabase.from("audit_logs").insert({
      owner_id: contract.owner_id,
      action: "contract.validated_by_client",
      entity_type: "contract",
      entity_id: contract.id,
    });

    if (auditError) {
      return NextResponse.json(
        { error: "Contrat accepté, mais son journal d’audit n’a pas pu être écrit." },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, status: "validated" });
  } catch {
    return NextResponse.json(
      { error: "Service Supabase indisponible. Vérifiez la configuration serveur." },
      { status: 503 },
    );
  }
}
