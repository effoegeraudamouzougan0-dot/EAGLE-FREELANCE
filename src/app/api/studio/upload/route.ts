import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const contractIdSchema = z.string().uuid();
const titleSchema = z.string().trim().min(2).max(120);
const kindSchema = z.enum(["text", "logo", "poster", "website", "other"]);
const maxFileSize = 5 * 1024 * 1024;
const allowedTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

function safeFileName(name: string) {
  const cleaned = name
    .normalize("NFKC")
    .replace(/[^\w.-]+/g, "_")
    .replace(/^\.+/, "")
    .slice(-120);
  return cleaned || "livrable";
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Le formulaire de fichier est invalide." }, { status: 400 });
  }
  const contractId = contractIdSchema.safeParse(form.get("contractId"));
  const title = titleSchema.safeParse(form.get("title"));
  const kind = kindSchema.safeParse(form.get("kind"));
  const file = form.get("file");
  if (!contractId.success || !title.success || !kind.success || !(file instanceof File)) {
    return NextResponse.json({ error: "Sélectionnez un contrat, un titre et un fichier valide." }, { status: 400 });
  }
  if (file.size < 1 || file.size > maxFileSize) {
    return NextResponse.json({ error: "Le fichier doit peser entre 1 octet et 5 Mo." }, { status: 413 });
  }
  if (!allowedTypes.has(file.type)) {
    return NextResponse.json(
      { error: "Types acceptés : PDF, DOCX, XLSX, PNG, JPEG, WebP et texte brut." },
      { status: 415 },
    );
  }
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Connectez-vous pour charger un livrable." }, { status: 401 });
  }
  const { data: contract, error: contractError } = await supabase
    .from("contracts")
    .select("id")
    .eq("id", contractId.data)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (contractError) {
    return NextResponse.json({ error: "Impossible de vérifier le contrat sélectionné." }, { status: 500 });
  }
  if (!contract) {
    return NextResponse.json({ error: "Ce contrat n’existe pas dans votre espace." }, { status: 404 });
  }

  const deliverableId = randomUUID();
  const deliveryToken = randomBytes(36).toString("base64url");
  const filePath = `${user.id}/${contract.id}/${deliverableId}/${safeFileName(file.name)}`;
  const { error: uploadError } = await supabase.storage
    .from("leadpilot-private")
    .upload(filePath, file, {
      contentType: file.type,
      upsert: false,
    });
  if (uploadError) {
    return NextResponse.json({ error: "Supabase Storage n’a pas pu enregistrer ce fichier privé." }, { status: 500 });
  }

  const { data: deliverable, error: saveError } = await supabase
    .from("deliverables")
    .insert({
      id: deliverableId,
      owner_id: user.id,
      contract_id: contract.id,
      delivery_token: deliveryToken,
      title: title.data,
      description: `Fichier : ${safeFileName(file.name)} (${Math.ceil(file.size / 1024)} Ko).`,
      file_path: filePath,
      kind: kind.data,
      status: "ready",
    })
    .select("id, contract_id, title, kind, status, created_at")
    .single();
  if (saveError || !deliverable) {
    const { error: cleanupError } = await supabase.storage
      .from("leadpilot-private")
      .remove([filePath]);
    return NextResponse.json(
      {
        error: cleanupError
          ? "Le livrable n’a pas été enregistré et son fichier privé nécessite une vérification Storage."
          : "Le fichier est chargé, mais Supabase n’a pas pu créer le livrable.",
      },
      { status: 500 },
    );
  }
  const { error: auditError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "deliverable.uploaded",
    entity_type: "deliverable",
    entity_id: deliverable.id,
    metadata: {
      contract_id: contract.id,
      kind: deliverable.kind,
      file_size: file.size,
    },
  });
  if (auditError) {
    return NextResponse.json({ error: "Le fichier est stocké, mais son journal d’audit est incomplet." }, { status: 500 });
  }
  return NextResponse.json({
    success: true,
    deliverable,
    publicUrl: new URL(`/livraison/${deliveryToken}`, request.nextUrl.origin).toString(),
  });
}
