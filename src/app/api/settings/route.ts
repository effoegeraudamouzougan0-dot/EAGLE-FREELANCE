import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const serviceSchema = z.object({
  name: z.string().trim().min(1).max(100),
  priceFcfa: z.number().int().min(1).max(100_000_000),
});

const settingsSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  companyName: z.string().trim().max(120),
  phone: z.string().trim().max(30),
  services: z.array(serviceSchema).max(30),
  cities: z.array(z.string().trim().min(1).max(80)).max(50),
  categories: z.array(z.string().trim().min(1).max(80)).max(50),
  minimumScore: z.number().int().min(0).max(100),
  detectionHour: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

export async function POST(request: NextRequest) {
  let input: unknown;

  try {
    input = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Le formulaire envoyé est invalide." },
      { status: 400 },
    );
  }

  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Vérifiez les champs et les tarifs saisis, puis réessayez." },
      { status: 400 },
    );
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Votre session a expiré. Reconnectez-vous pour enregistrer." },
      { status: 401 },
    );
  }

  const { data: profile, error: readError } = await supabase
    .from("profiles")
    .select("settings")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (readError) {
    return NextResponse.json(
      { error: "Impossible de lire votre profil dans Supabase." },
      { status: 500 },
    );
  }

  const existingSettings =
    profile?.settings &&
    typeof profile.settings === "object" &&
    !Array.isArray(profile.settings)
      ? profile.settings
      : {};
  const { error: saveError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      owner_id: user.id,
      email: user.email ?? null,
      full_name: parsed.data.fullName,
      company_name: parsed.data.companyName,
      phone: parsed.data.phone,
      settings: {
        ...existingSettings,
        leadpilot: {
          services: parsed.data.services,
          cities: parsed.data.cities,
          categories: parsed.data.categories,
          minimumScore: parsed.data.minimumScore,
          detectionHour: parsed.data.detectionHour,
        },
      },
    },
    { onConflict: "id" },
  );

  if (saveError) {
    return NextResponse.json(
      { error: "Supabase n’a pas pu enregistrer vos paramètres. Réessayez." },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
