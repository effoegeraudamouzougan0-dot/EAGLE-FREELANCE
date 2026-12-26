import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const currency = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

function formatFcfa(amount: number) {
  return `${currency.format(amount)} FCFA`;
}

export default async function AnalyticsPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/analytics");

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);
  const since = thirtyDaysAgo.toISOString();

  const [
    { count: leadCount, error: leadError },
    { data: leadsByStatus, error: statusError },
    { data: recentLeads, error: recentLeadError },
    { data: proposals, error: proposalError },
    { data: contracts, error: contractError },
    { data: payments, error: paymentError },
    { data: detectionRuns, error: detectionError },
  ] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
    supabase.from("leads").select("status").eq("owner_id", user.id).limit(5000),
    supabase.from("leads").select("id, detected_at, estimated_budget").eq("owner_id", user.id).gte("detected_at", since).limit(5000),
    supabase.from("proposals").select("id, status, created_at").eq("owner_id", user.id).gte("created_at", since).limit(5000),
    supabase.from("contracts").select("id, status, total_fcfa, created_at").eq("owner_id", user.id).gte("created_at", since).limit(5000),
    supabase.from("payments").select("amount_xof, status, paid_at").eq("owner_id", user.id).gte("created_at", since).limit(5000),
    supabase.from("detection_runs").select("started_at, leads_created").eq("owner_id", user.id).eq("status", "completed").gte("started_at", since).limit(5000),
  ]);
  const queryError = leadError || statusError || recentLeadError || proposalError || contractError || paymentError || detectionError;
  const statuses = leadsByStatus ?? [];
  const recent = recentLeads ?? [];
  const sentProposals = (proposals ?? []).filter((item) => item.status === "sent").length;
  const validatedContracts = (contracts ?? []).filter((item) => item.status === "validated").length;
  const paidPayments = (payments ?? []).filter((item) => item.status === "paid");
  const revenue = paidPayments.reduce((sum, item) => sum + (item.amount_xof ?? 0), 0);

  const dailyCounts = Array.from({ length: 30 }, (_, index) => {
    const day = new Date(thirtyDaysAgo);
    day.setDate(day.getDate() + index);
    const dateKey = day.toISOString().slice(0, 10);
    return {
      date: day.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }),
      count: (detectionRuns ?? []).reduce(
        (sum, run) => sum + (run.started_at.slice(0, 10) === dateKey ? run.leads_created : 0),
        0,
      ),
    };
  });
  const maxDaily = Math.max(1, ...dailyCounts.map((day) => day.count));
  const statusLabels: Record<string, string> = {
    detected: "Détecté",
    contacted: "Contacté",
    contract_sent: "Contrat envoyé",
    validated: "Validé",
    deposit_paid: "Acompte payé",
    in_production: "En production",
    delivered: "Livré",
    settled: "Soldé",
    ignored: "Ignoré",
  };
  const statusCounts = Object.entries(statusLabels)
    .map(([status, label]) => ({
      status,
      label,
      count: statuses.filter((lead) => lead.status === status).length,
    }))
    .filter((entry) => entry.count > 0);

  return (
    <AppShell>
      <main className="analytics-page">
        <header className="analytics-heading">
          <div>
            <p className="eyebrow">MESURE DE L’ACTIVITÉ</p>
            <h1>Analytique</h1>
            <p>Indicateurs calculés à partir des données réelles de Supabase.</p>
          </div>
          <span className="analytics-period">30 derniers jours</span>
        </header>
        {queryError ? (
          <section className="prospects-empty" role="alert">
            Les rapports n’ont pas pu être chargés depuis Supabase. Vérifiez la connexion puis réessayez.
          </section>
        ) : (
          <>
            <section className="analytics-metrics" aria-label="Indicateurs principaux">
              <article><span>Prospects total</span><strong>{currency.format(leadCount ?? 0)}</strong></article>
              <article><span>Nouveaux prospects</span><strong>{currency.format(recent.length)}</strong></article>
              <article><span>Propositions envoyées</span><strong>{currency.format(sentProposals)}</strong></article>
              <article><span>Contrats acceptés</span><strong>{currency.format(validatedContracts)}</strong></article>
              <article><span>Paiements confirmés</span><strong>{formatFcfa(revenue)}</strong></article>
            </section>

            <section className="analytics-grid">
              <article className="analytics-card">
                <h2>Prospects détectés par jour</h2>
                <p>Détections terminées, selon le journal Supabase.</p>
                {dailyCounts.some((day) => day.count > 0) ? (
                  <div className="analytics-bars" role="img" aria-label="Nombre de prospects détectés chaque jour sur les 30 derniers jours">
                    {dailyCounts.map((day, index) => (
                      <div className="analytics-bar-column" key={`${day.date}-${index}`} title={`${day.date} : ${day.count} prospect(s)`}>
                        <span style={{ height: `${Math.max(3, (day.count / maxDaily) * 100)}%` }} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="analytics-empty">Aucune détection terminée sur cette période.</div>
                )}
              </article>
              <article className="analytics-card">
                <h2>Étapes des prospects</h2>
                <p>Répartition actuelle de votre portefeuille.</p>
                {statusCounts.length ? (
                  <ul className="analytics-status-list">
                    {statusCounts.map((entry) => (
                      <li key={entry.status}>
                        <span>{entry.label}</span><strong>{currency.format(entry.count)}</strong>
                      </li>
                    ))}
                  </ul>
                ) : <div className="analytics-empty">Aucun prospect enregistré.</div>}
              </article>
            </section>
            <p className="analytics-note">
              Les paiements affichés sont ceux dont le statut a été confirmé côté serveur auprès de SasPay.
            </p>
          </>
        )}
      </main>
    </AppShell>
  );
}
