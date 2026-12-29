import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { StudioWorkspace, type StudioContract, type StudioDeliverable } from "@/components/studio-workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function StudioPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studio");

  const [
    { data: contractsData, error: contractsError },
    { data: deliverablesData, error: deliverablesError },
  ] = await Promise.all([
    supabase
      .from("contracts")
      .select("id, title, client_name, status")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("deliverables")
      .select("id, contract_id, title, description, kind, status, delivery_token, created_at")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const contracts: StudioContract[] = (contractsData ?? []).map((contract) => ({
    id: contract.id,
    title: contract.title,
    client_name: contract.client_name,
    status: contract.status,
  }));
  const contractNames = new Map(contracts.map((contract) => [contract.id, contract.title]));
  const deliverables: StudioDeliverable[] = (deliverablesData ?? []).map((item) => ({
    id: item.id,
    contract_id: item.contract_id,
    contract_title: contractNames.get(item.contract_id) ?? "Contrat",
    title: item.title,
    description: item.description ?? "",
    kind: item.kind,
    status: item.status,
    delivery_url: new URL(
      `/livraison/${item.delivery_token}`,
      process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "https://eagle-saas.vercel.app",
    ).toString(),
    created_at: item.created_at,
  }));

  return (
    <AppShell>
      <StudioWorkspace
        contracts={contracts}
        deliverables={deliverables}
        error={contractsError?.message ?? deliverablesError?.message ?? null}
      />
    </AppShell>
  );
}
