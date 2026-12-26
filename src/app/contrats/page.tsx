import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ContractsManager, type ContractItem, type ContractLead } from "@/components/contracts-manager";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ContractsPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/contrats");

  const [
    { data: contractRows, error: contractsError },
    { data: leadRows, error: leadsError },
  ] = await Promise.all([
    supabase
      .from("contracts")
      .select("id, lead_id, client_name, client_email, title, total_fcfa, deposit_fcfa, status, public_token, created_at")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("leads")
      .select("id, name")
      .eq("owner_id", user.id)
      .order("name", { ascending: true })
      .limit(500),
  ]);
  const publicBaseUrl =
    process.env.APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "https://eagle-freelance.netlify.app";
  const contracts: ContractItem[] = (contractRows ?? []).map((contract) => ({
    ...contract,
    public_url: new URL(`/contrat/${contract.public_token}`, publicBaseUrl).toString(),
  }));
  const leads: ContractLead[] = (leadRows ?? []).map((lead) => ({
    id: lead.id,
    name: lead.name,
  }));

  return (
    <AppShell>
      <ContractsManager
        contracts={contracts}
        leads={leads}
        error={contractsError?.message ?? leadsError?.message ?? null}
      />
    </AppShell>
  );
}
