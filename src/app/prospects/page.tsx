import { redirect } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/app-shell";
import { ProspectsTable } from "@/components/prospects-table";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const searchSchema = z.object({
  search: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  status: z
    .enum([
      "detected",
      "contacted",
      "contract_sent",
      "validated",
      "deposit_paid",
      "in_production",
      "delivered",
      "settled",
      "ignored",
    ])
    .optional(),
  category: z.string().trim().max(100).optional(),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
});

export default async function ProspectsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/prospects");

  const parsed = searchSchema.safeParse(searchParams);
  const filters = parsed.success ? parsed.data : {};

  let query = supabase
    .from("leads")
    .select(
      "id, name, category, city, address, phone, website_uri, rating, user_rating_count, opportunity_score, estimated_budget, status, score_explanation, detected_at",
    )
    .eq("owner_id", user.id)
    .order("opportunity_score", { ascending: false });

  if (filters.search) {
    query = query.or(
      `name.ilike.%${filters.search}%,address.ilike.%${filters.search}%,category.ilike.%${filters.search}%`,
    );
  }
  if (filters.city) query = query.ilike("city", `%${filters.city}%`);
  if (filters.category) query = query.ilike("category", `%${filters.category}%`);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.minScore !== undefined) {
    query = query.gte("opportunity_score", filters.minScore);
  }

  const { data, error } = await query.limit(100);
  const leads = data ?? [];

  const { data: citiesData } = await supabase
    .from("leads")
    .select("city")
    .eq("owner_id", user.id)
    .not("city", "is", null);
  const cities = Array.from(
    new Set((citiesData ?? []).map((item) => item.city).filter(Boolean)),
  ).sort() as string[];

  return (
    <AppShell>
      <ProspectsTable
        leads={leads}
        cities={cities}
        error={error?.message ?? null}
        initialFilters={{
          search: filters.search ?? "",
          city: filters.city ?? "",
          category: filters.category ?? "",
          status: filters.status ?? "",
          minScore: filters.minScore?.toString() ?? "",
        }}
      />
    </AppShell>
  );
}
