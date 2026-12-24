import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Dashboard } from "@/components/dashboard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/dashboard");

  const since = new Date();
  since.setDate(since.getDate() - 30);

  const [
    { count: leadsCount, data: leadData },
    { count: validatedCount },
    { count: paidCount },
    { data: paidData },
    { data: topLeads },
  ] = await Promise.all([
    supabase
      .from("leads")
      .select("id, estimated_budget, detected_at", { count: "exact" })
      .eq("owner_id", user.id),
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id)
      .eq("status", "validated"),
    supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id)
      .eq("status", "paid"),
    supabase
      .from("payments")
      .select("amount_xof")
      .eq("owner_id", user.id)
      .eq("status", "paid"),
    supabase
      .from("leads")
      .select("id, name, city, category, opportunity_score, estimated_budget, status")
      .eq("owner_id", user.id)
      .order("opportunity_score", { ascending: false })
      .limit(5),
  ]);

  const estimatedBudget =
    leadData?.reduce((sum, lead) => sum + (lead.estimated_budget ?? 0), 0) ?? 0;
  const paidAmount =
    paidData?.reduce((sum, payment) => sum + (payment.amount_xof ?? 0), 0) ?? 0;
  const recentBudget =
    leadData
      ?.filter((lead) => lead.detected_at && new Date(lead.detected_at) >= since)
      .reduce((sum, lead) => sum + (lead.estimated_budget ?? 0), 0) ?? 0;

  return (
    <AppShell>
      <Dashboard
        leadsCount={leadsCount ?? 0}
        validatedCount={validatedCount ?? 0}
        paidCount={paidCount ?? 0}
        estimatedBudget={estimatedBudget}
        paidAmount={paidAmount}
        recentBudget={recentBudget}
        topLeads={topLeads ?? []}
      />
    </AppShell>
  );
}
