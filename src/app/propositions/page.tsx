import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ProposalsList, type ProposalItem } from "@/components/proposals-list";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ProposalsPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/propositions");

  const { data, error } = await supabase
    .from("proposals")
    .select("id, lead_id, channel, subject, message, price_fcfa, deposit_fcfa, status, created_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  let proposals: ProposalItem[] = [];
  let loadError = error?.message ?? null;
  if (data?.length) {
    const leadIds = Array.from(new Set(data.map((proposal) => proposal.lead_id)));
    const { data: leads, error: leadsError } = await supabase
      .from("leads")
      .select("id, name")
      .eq("owner_id", user.id)
      .in("id", leadIds);
    if (leadsError) {
      loadError = leadsError.message;
    } else {
      const leadNames = new Map((leads ?? []).map((lead) => [lead.id, lead.name]));
      proposals = data.map((proposal) => ({
        ...proposal,
        lead_name: leadNames.get(proposal.lead_id) ?? "Prospect",
      }));
    }
  }

  return (
    <AppShell>
      <ProposalsList proposals={proposals} error={loadError} />
    </AppShell>
  );
}
