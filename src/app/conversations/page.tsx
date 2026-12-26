import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ConversationsView, type ConversationEntry, type ConversationLead } from "@/components/conversations-view";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ConversationsPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/conversations");

  const [
    { data: leadsData, error: leadsError },
    { data: proposalData, error: proposalError },
    { data: contractData, error: contractError },
    { data: interactionData, error: interactionError },
  ] = await Promise.all([
    supabase.from("leads").select("id, name, phone").eq("owner_id", user.id).order("name").limit(500),
    supabase.from("proposals").select("id, lead_id, channel, subject, message, status, created_at").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("contracts").select("id, lead_id, title, status, created_at").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("audit_logs").select("id, entity_id, metadata, created_at").eq("owner_id", user.id).eq("action", "conversation.logged").order("created_at", { ascending: false }).limit(200),
  ]);
  const error =
    leadsError?.message ??
    proposalError?.message ??
    contractError?.message ??
    interactionError?.message ??
    null;
  const leads: ConversationLead[] = (leadsData ?? []).map((lead) => ({
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
  }));
  const leadNames = new Map(leads.map((lead) => [lead.id, lead.name]));
  const entries: ConversationEntry[] = [
    ...(proposalData ?? []).map((item) => ({
      id: `proposal-${item.id}`,
      lead_id: item.lead_id,
      lead_name: leadNames.get(item.lead_id) ?? "Prospect",
      channel: item.channel,
      title: item.subject ?? (item.channel === "email" ? "Proposition e-mail" : "Proposition WhatsApp"),
      message: item.message,
      status: item.status,
      created_at: item.created_at,
      kind: "proposal" as const,
    })),
    ...(contractData ?? []).map((item) => ({
      id: `contract-${item.id}`,
      lead_id: item.lead_id,
      lead_name: leadNames.get(item.lead_id) ?? "Prospect",
      channel: "contract",
      title: item.title,
      message: "Suivi du contrat client.",
      status: item.status,
      created_at: item.created_at,
      kind: "contract" as const,
    })),
    ...(interactionData ?? []).flatMap((item) => {
      const metadata = item.metadata;
      if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return [];
      const channel = "channel" in metadata && typeof metadata.channel === "string" ? metadata.channel : "note";
      const message = "message" in metadata && typeof metadata.message === "string" ? metadata.message : "";
      if (!item.entity_id || !message) return [];
      return [{
        id: `interaction-${item.id}`,
        lead_id: item.entity_id,
        lead_name: leadNames.get(item.entity_id) ?? "Prospect",
        channel,
        title: channel === "note" ? "Note" : `Échange ${channel}`,
        message,
        status: "logged",
        created_at: item.created_at,
        kind: "interaction" as const,
      }];
    }),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <AppShell>
      <ConversationsView leads={leads} entries={entries} error={error} />
    </AppShell>
  );
}
