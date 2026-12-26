import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  city: z.string().trim().min(1).max(80).optional(),
});

const GOOGLE_FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.primaryTypeDisplayName";

type Preferences = {
  cities: string[];
  categories: string[];
  services: Array<{ name: string; priceFcfa: number }>;
};

type LeadCandidate = {
  place_id: string;
  name: string;
  category: string | null;
  address: string | null;
  city: string;
  phone: string | null;
  website_uri: string | null;
  rating: number | null;
  user_rating_count: number;
  opportunity_score: number;
  estimated_budget: number;
  source: "google_places" | "openstreetmap";
  score_explanation: { reasons: string[] };
};

function readPreferences(value: unknown): Preferences {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { cities: [], categories: [], services: [] };
  }
  const saved = (value as Record<string, unknown>).leadpilot;
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    return { cities: [], categories: [], services: [] };
  }
  const settings = saved as Record<string, unknown>;
  const strings = (input: unknown) =>
    Array.isArray(input)
      ? input.filter((entry): entry is string => typeof entry === "string").slice(0, 20)
      : [];
  const services = Array.isArray(settings.services)
    ? settings.services.filter(
        (service): service is { name: string; priceFcfa: number } =>
          Boolean(service) &&
          typeof service === "object" &&
          typeof (service as { name?: unknown }).name === "string" &&
          typeof (service as { priceFcfa?: unknown }).priceFcfa === "number",
      )
    : [];
  return {
    cities: strings(settings.cities),
    categories: strings(settings.categories),
    services,
  };
}

function scoreLead(
  place: Omit<LeadCandidate, "opportunity_score" | "estimated_budget" | "score_explanation">,
  minimumServicePrice: number,
) {
  const reasons: string[] = [];
  let score = 0;
  if (!place.website_uri) {
    score += 40;
    reasons.push("Aucun site web recensé par la source.");
  }
  if (place.rating !== null && place.rating < 3.5) {
    score += 25;
    reasons.push("La note publique est inférieure à 3,5/5.");
  }
  if (place.user_rating_count > 0 && place.user_rating_count < 10) {
    score += 15;
    reasons.push("Moins de dix avis publics sont recensés.");
  }
  if (!place.phone) {
    score += 10;
    reasons.push("Aucun téléphone public n’est recensé.");
  }
  if (reasons.length === 0) {
    reasons.push("Les informations publiques disponibles ne révèlent pas de besoin évident.");
  }
  return {
    opportunity_score: Math.min(score, 100),
    estimated_budget: !place.website_uri ? minimumServicePrice : 0,
    score_explanation: { reasons },
  };
}

async function fetchGooglePlaces(
  apiKey: string,
  fieldMask: string,
  city: string,
  categories: string[],
  minimumServicePrice: number,
): Promise<LeadCandidate[]> {
  const candidates: LeadCandidate[] = [];
  for (const category of categories.slice(0, 3)) {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": fieldMask || GOOGLE_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery: `${category} à ${city}, Bénin`,
        languageCode: "fr",
        regionCode: "BJ",
        pageSize: 20,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      throw new Error(
        response.status === 401 || response.status === 403
          ? "La clé Google Places est refusée ou son API n’est pas activée."
          : `Google Places a répondu avec le statut ${response.status}.`,
      );
    }
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object" || !("places" in payload)) continue;
    const places = (payload as { places?: unknown }).places;
    if (!Array.isArray(places)) continue;
    for (const value of places) {
      if (!value || typeof value !== "object") continue;
      const item = value as Record<string, unknown>;
      if (typeof item.id !== "string" || !item.id) continue;
      const displayName = item.displayName;
      const categoryName = item.primaryTypeDisplayName;
      if (
        !displayName ||
        typeof displayName !== "object" ||
        !("text" in displayName) ||
        typeof displayName.text !== "string" ||
        !displayName.text.trim()
      ) {
        continue;
      }
      const rating = typeof item.rating === "number" ? item.rating : null;
      const userRatingCount =
        typeof item.userRatingCount === "number" ? item.userRatingCount : 0;
      const place = {
        place_id: `google:${item.id}`,
        name: displayName.text,
        category:
          categoryName &&
          typeof categoryName === "object" &&
          "text" in categoryName &&
          typeof categoryName.text === "string"
            ? categoryName.text
            : category,
        address: typeof item.formattedAddress === "string" ? item.formattedAddress : null,
        city,
        phone: typeof item.nationalPhoneNumber === "string" ? item.nationalPhoneNumber : null,
        website_uri: typeof item.websiteUri === "string" ? item.websiteUri : null,
        rating,
        user_rating_count: userRatingCount,
        source: "google_places" as const,
      };
      candidates.push({ ...place, ...scoreLead(place, minimumServicePrice) });
    }
  }
  return candidates;
}

async function fetchOpenStreetMap(
  city: string,
  categories: string[],
  minimumServicePrice: number,
): Promise<LeadCandidate[]> {
  const query = `${city}, Bénin`;
  const geocodeResponse = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=bj&q=${encodeURIComponent(query)}`,
    {
      headers: { "User-Agent": "LeadPilotAI/1.0 (https://eagle-freelance.netlify.app)" },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    },
  );
  if (!geocodeResponse.ok) {
    throw new Error("OpenStreetMap n’a pas pu localiser la ville demandée.");
  }
  const locations: unknown = await geocodeResponse.json();
  if (!Array.isArray(locations) || !locations[0] || typeof locations[0] !== "object") {
    throw new Error(`La ville « ${city} » n’a pas été trouvée dans OpenStreetMap.`);
  }
  const location = locations[0] as Record<string, unknown>;
  const latitude = Number(location.lat);
  const longitude = Number(location.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error("OpenStreetMap a renvoyé des coordonnées invalides.");
  }
  const overpassQuery = `[out:json][timeout:20];(nwr["name"]["shop"](around:5000,${latitude},${longitude});nwr["name"]["amenity"](around:5000,${latitude},${longitude});nwr["name"]["office"](around:5000,${latitude},${longitude}););out center tags;`;
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      "User-Agent": "LeadPilotAI/1.0 (https://eagle-freelance.netlify.app)",
    },
    body: new URLSearchParams({ data: overpassQuery }),
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    throw new Error("La recherche OpenStreetMap est momentanément indisponible.");
  }
  const payload: unknown = await response.json();
  const elements =
    payload && typeof payload === "object" && "elements" in payload
      ? (payload as { elements?: unknown }).elements
      : null;
  if (!Array.isArray(elements)) return [];

  const normalize = (value: string) =>
    value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const categoryAliases: Record<string, string[]> = {
    restaurant: ["restaurant", "fast_food", "food_court"],
    alimentation: ["supermarket", "convenience", "greengrocer", "bakery"],
    epicerie: ["supermarket", "convenience", "greengrocer"],
    hotel: ["hotel", "guest_house", "motel"],
    pharmacie: ["pharmacy", "chemist"],
    coiffure: ["hairdresser", "beauty"],
    salon: ["hairdresser", "beauty"],
    cafe: ["cafe", "coffee_shop"],
    banque: ["bank", "atm"],
    clinique: ["clinic", "doctors", "dentist"],
    ecole: ["school", "college", "university"],
    boutique: ["clothes", "shoes", "jewelry", "electronics"],
    magasin: ["supermarket", "convenience", "department_store"],
    agence: ["company", "advertising_agency", "travel_agent"],
  };
  const categoryTerms = categories.map(normalize);
  return elements
    .filter((element): element is Record<string, unknown> => Boolean(element) && typeof element === "object")
    .filter((element) => {
      const tags = element.tags;
      if (!tags || typeof tags !== "object") return false;
      const tagValues = Object.entries(tags as Record<string, unknown>)
        .filter(([key]) => ["shop", "amenity", "office", "craft", "tourism"].includes(key))
        .map(([, value]) => typeof value === "string" ? normalize(value) : "");
      const name = "name" in tags && typeof tags.name === "string" ? normalize(tags.name) : "";
      return categoryTerms.some((term) => {
        const key = Object.keys(categoryAliases).find((alias) => term.includes(alias));
        const aliases = key ? categoryAliases[key] : [term];
        return tagValues.some((value) => aliases.includes(value)) ||
          (term.length > 2 && name.includes(term));
      });
    })
    .flatMap((element) => {
      const tags = element.tags as Record<string, unknown>;
      const osmType = typeof element.type === "string" ? element.type : "node";
      const osmId = typeof element.id === "number" ? element.id : null;
      if (osmId === null) return [];
      const category =
        typeof tags.shop === "string"
          ? tags.shop
          : typeof tags.amenity === "string"
            ? tags.amenity
            : typeof tags.office === "string"
              ? tags.office
              : null;
      const place = {
        place_id: `osm:${osmType}:${osmId}`,
        name: tags.name as string,
        category,
        address:
          [tags["addr:street"], tags["addr:housenumber"]]
            .filter((part): part is string => typeof part === "string")
            .join(" ") || null,
        city:
          typeof tags["addr:city"] === "string" ? tags["addr:city"] : city,
        phone: typeof tags.phone === "string" ? tags.phone : null,
        website_uri:
          typeof tags.website === "string" ? tags.website : null,
        rating: null,
        user_rating_count: 0,
        source: "openstreetmap" as const,
      };
      return [{ ...place, ...scoreLead(place, minimumServicePrice) }];
    })
    .slice(0, 50);
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  }
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    input = {};
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "La ville demandée est invalide." }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Connectez-vous pour lancer une détection." }, { status: 401 });
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("settings")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (profileError) {
    return NextResponse.json({ error: "Impossible de lire vos préférences de détection." }, { status: 500 });
  }
  const preferences = readPreferences(profile?.settings);
  const city = parsed.data.city ?? preferences.cities[0];
  const categories = preferences.categories.slice(0, 3);
  if (!city || categories.length === 0) {
    return NextResponse.json(
      { error: "Ajoutez au moins une ville et une catégorie dans Paramètres avant de détecter des prospects." },
      { status: 422 },
    );
  }

  const dayStart = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Porto-Novo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const { count, error: quotaError } = await supabase
    .from("detection_runs")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .in("status", ["running", "completed"])
    .gte("started_at", `${dayStart}T00:00:00+01:00`);
  if (quotaError) {
    return NextResponse.json({ error: "Impossible de vérifier votre quota de détection." }, { status: 500 });
  }
  if ((count ?? 0) >= 3) {
    return NextResponse.json(
      { error: "Vous avez atteint la limite de trois détections aujourd’hui." },
      { status: 429 },
    );
  }

  const { data: run, error: runError } = await supabase
    .from("detection_runs")
    .insert({
      owner_id: user.id,
      source: "manual",
      status: "running",
    })
    .select("id")
    .single();
  if (runError || !run) {
    return NextResponse.json({ error: "Impossible d’enregistrer cette détection dans Supabase." }, { status: 500 });
  }
  const markRunFailed = async (message: string) => {
    const { error } = await supabase
      .from("detection_runs")
      .update({
        status: "failed",
        error_message: message,
        completed_at: new Date().toISOString(),
      })
      .eq("id", run.id);
    return error;
  };
  const failRun = async (message: string, status = 503) => {
    const updateError = await markRunFailed(message);
    return NextResponse.json(
      {
        error: updateError
          ? `${message} Le statut de la détection n’a pas pu être enregistré.`
          : message,
      },
      { status: updateError ? 500 : status },
    );
  };

  const minimumServicePrice =
    preferences.services.length > 0
      ? Math.min(...preferences.services.map((service) => service.priceFcfa))
      : 0;
  let candidates: LeadCandidate[] = [];
  let source: "google_places" | "openstreetmap" = "openstreetmap";
  let fallbackNotice: string | null = null;
  const googleKey = process.env.GOOGLE_PLACES_API_KEY;

  if (googleKey) {
    try {
      candidates = await fetchGooglePlaces(
        googleKey,
        process.env.GOOGLE_PLACES_FIELD_MASK ?? GOOGLE_FIELD_MASK,
        city,
        categories,
        minimumServicePrice,
      );
      source = "google_places";
    } catch (error) {
      fallbackNotice =
        error instanceof Error
          ? `Google Places indisponible ; recherche de secours OpenStreetMap utilisée.`
          : "Google Places indisponible ; recherche de secours OpenStreetMap utilisée.";
    }
  }

  if (candidates.length === 0) {
    try {
      candidates = await fetchOpenStreetMap(city, categories, minimumServicePrice);
      source = "openstreetmap";
      if (googleKey) {
        fallbackNotice ??= "Aucun résultat Google Places ; recherche OpenStreetMap utilisée.";
      }
    } catch (error) {
      return failRun(
        error instanceof Error ? error.message : "OpenStreetMap est indisponible.",
      );
    }
  }

  const uniqueCandidates = Array.from(
    new Map(candidates.map((candidate) => [candidate.place_id, candidate])).values(),
  );
  const { data: inserted, error: insertError } =
    uniqueCandidates.length > 0
      ? await supabase
          .from("leads")
          .upsert(
            uniqueCandidates.map((candidate) => ({ ...candidate, owner_id: user.id })),
            { onConflict: "place_id", ignoreDuplicates: true },
          )
          .select("id")
      : { data: [], error: null };
  if (insertError) {
    return failRun("Supabase n’a pas pu enregistrer les prospects détectés.", 500);
  }

  const { error: completeError } = await supabase
    .from("detection_runs")
    .update({
      source,
      status: "completed",
      leads_found: uniqueCandidates.length,
      leads_created: inserted?.length ?? 0,
      completed_at: new Date().toISOString(),
    })
    .eq("id", run.id);
  const { error: auditError } = await supabase.from("audit_logs").insert({
    owner_id: user.id,
    action: "leads.detected",
    entity_type: "detection_run",
    entity_id: run.id,
    metadata: {
      source,
      city,
      categories,
      leads_found: uniqueCandidates.length,
      leads_created: inserted?.length ?? 0,
    },
  });
  if (completeError || auditError) {
    return NextResponse.json(
      { error: "Les prospects sont enregistrés, mais le journal de détection est incomplet." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    success: true,
    source,
    city,
    found: uniqueCandidates.length,
    created: inserted?.length ?? 0,
    ...(fallbackNotice ? { notice: fallbackNotice } : {}),
  });
}
