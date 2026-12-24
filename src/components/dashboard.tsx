import {
  ArrowDownRight,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Compass,
  FileCheck2,
  MapPin,
  Radar,
  Sparkles,
  UsersRound,
} from "lucide-react";
import Link from "next/link";

type DashboardProps = {
  leadsCount: number;
  validatedCount: number;
  paidCount: number;
  estimatedBudget: number;
  paidAmount: number;
  recentBudget: number;
  topLeads: Array<{
    id: string;
    name: string;
    city: string | null;
    category: string | null;
    opportunity_score: number;
    estimated_budget: number;
    status: string;
  }>;
};

export function Dashboard({
  leadsCount,
  validatedCount,
  paidCount,
  estimatedBudget,
  paidAmount,
  recentBudget,
  topLeads,
}: DashboardProps) {
  const metrics = [
    {
      label: "Prospects détectés",
      icon: UsersRound,
      value: new Intl.NumberFormat("fr-FR").format(leadsCount),
      description: "Prospects enregistrés",
      tone: "violet",
    },
    {
      label: "Budget estimé",
      icon: Banknote,
      value: formatFcfa(estimatedBudget),
      description: "Calculé à partir des leads",
      tone: "blue",
    },
    {
      label: "Contrats validés",
      icon: FileCheck2,
      value: new Intl.NumberFormat("fr-FR").format(validatedCount),
      description: "Validations enregistrées",
      tone: "green",
    },
    {
      label: "Acomptes encaissés",
      icon: CheckCircle2,
      value: formatFcfa(paidAmount),
      description: `${paidCount} paiement${paidCount > 1 ? "s" : ""} confirmé${paidCount > 1 ? "s" : ""}`,
      tone: "amber",
    },
  ];

  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <div className="eyebrow welcome-eyebrow">
            <span className="eyebrow-line" />
            VOTRE ESPACE DE TRAVAIL
          </div>
          <h1>Bonjour, bienvenue sur LeadPilot.</h1>
          <p className="welcome-description">
            Votre briefing prendra forme à mesure que vos vraies données seront connectées.
          </p>
        </div>
        <div className="date-chip">
          <Clock3 size={15} aria-hidden="true" />
          <span>Briefing du matin</span>
        </div>
      </section>

      <section aria-label="Indicateurs de votre activité" className="metrics-grid">
        {metrics.map(({ description, icon: Icon, label, tone, value }) => (
          <article className="metric-card" key={label}>
            <div className="metric-card-top">
              <span className={`metric-icon metric-icon-${tone}`}>
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="metric-empty-mark" aria-hidden="true">
                <ArrowDownRight size={14} />
              </span>
            </div>
            <p className="metric-label">{label}</p>
            <p className="metric-value">
              {value}
            </p>
            <p className="metric-description">{description}</p>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row">
                <h2>Activité des prospects</h2>
                <span className="panel-tag">30 derniers jours</span>
              </div>
              <p>Les tendances apparaîtront après vos premières détections.</p>
            </div>
            <span className="panel-heading-icon" aria-hidden="true">
              <Radar size={17} />
            </span>
          </div>
          <div className="chart-empty-state">
            {leadsCount === 0 ? (
              <>
                <div className="chart-orbit chart-orbit-one" />
                <div className="chart-orbit chart-orbit-two" />
                <div className="chart-orbit chart-orbit-three" />
                <div className="chart-center-icon">
                  <ActivityIcon />
                </div>
                <span className="chart-axis chart-axis-left">Aucune donnée</span>
                <span className="chart-axis chart-axis-right">En attente</span>
              </>
            ) : (
              <div className="real-chart-summary">
                <strong>{formatFcfa(recentBudget)}</strong>
                <span>Budget détecté sur les 30 derniers jours</span>
              </div>
            )}
          </div>
          <div className="chart-footer">
            <span>
              <span className="legend-dot" />
              Activité réelle
            </span>
            <span>Le graphique se remplira automatiquement</span>
          </div>
        </article>

        <article className="panel briefing-panel">
          <div className="briefing-glow" aria-hidden="true" />
          <div className="briefing-heading">
            <span className="briefing-icon">
              <Sparkles size={17} aria-hidden="true" />
            </span>
            <span className="briefing-kicker">BRIEFING DU MATIN</span>
          </div>
          <h2>Votre prochaine opportunité commence par une connexion.</h2>
          <p>
            Aucune source n’est encore reliée. Connectez Supabase et vos clés
            d’API pour lancer une détection réelle, sans inventer de prospects.
          </p>
          <Link className="briefing-link" href="/settings">
            Voir la configuration
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <div className="briefing-note">
            <CircleHelp size={14} aria-hidden="true" />
            <span>Rien n’est envoyé automatiquement.</span>
          </div>
        </article>
      </section>

      <section className="dashboard-grid dashboard-grid-bottom">
        <article className="panel leads-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row">
                <h2>Meilleures opportunités</h2>
                <span className="panel-tag">Score le plus élevé</span>
              </div>
              <p>Vos prospects confirmés seront classés ici.</p>
            </div>
            <Link className="text-link" href="/prospects" aria-label="Aller aux prospects">
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          {topLeads.length === 0 ? (
            <div className="empty-table">
              <div className="empty-illustration" aria-hidden="true">
                <Compass size={21} strokeWidth={1.6} />
              </div>
              <p className="empty-title">Aucun prospect pour le moment</p>
              <p className="empty-description">
                Les entreprises ne s’afficheront qu’après une détection réelle.
              </p>
              <Link className="quiet-link" href="/prospects">
                Consulter les prospects
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="top-leads-list">
              {topLeads.map((lead) => (
                <Link className="top-lead-row" href={`/prospects?search=${encodeURIComponent(lead.name)}`} key={lead.id}>
                  <span className="top-lead-monogram">{lead.name.slice(0, 2).toUpperCase()}</span>
                  <span className="top-lead-copy">
                    <strong>{lead.name}</strong>
                    <span>{lead.category ?? "Catégorie non renseignée"} · {lead.city ?? "Ville non renseignée"}</span>
                  </span>
                  <span className="top-lead-score">{lead.opportunity_score}/100</span>
                  <span className="top-lead-budget">{formatFcfa(lead.estimated_budget)}</span>
                </Link>
              ))}
            </div>
          )}
        </article>

        <article className="panel next-steps-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row">
                <h2>Préparer votre espace</h2>
              </div>
              <p>Les étapes avant votre premier briefing.</p>
            </div>
            <span className="panel-heading-icon" aria-hidden="true">
              <MapPin size={17} />
            </span>
          </div>
          <ol className="setup-steps">
            <li>
              <span className="step-number">01</span>
              <span className="step-copy">
                <strong>Relier Supabase</strong>
                <span>Authentification et stockage privé</span>
              </span>
              <span className="step-indicator" aria-label="À configurer" />
            </li>
            <li>
              <span className="step-number">02</span>
              <span className="step-copy">
                <strong>Configurer une source</strong>
                <span>Clé API ou données OpenStreetMap</span>
              </span>
              <span className="step-indicator" aria-label="À configurer" />
            </li>
            <li>
              <span className="step-number">03</span>
              <span className="step-copy">
                <strong>Lancer la première détection</strong>
                <span>Les résultats seront enregistrés dans votre compte</span>
              </span>
              <span className="step-indicator" aria-label="À configurer" />
            </li>
          </ol>
          <Link className="setup-footer-link" href="/settings">
            Commencer la configuration
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </article>
      </section>

      <footer className="dashboard-footer">
        <span>LeadPilot AI</span>
        <span>Les indicateurs s’afficheront uniquement à partir de données réelles.</span>
      </footer>
    </div>
  );
}

function ActivityIcon() {
  return <Radar size={20} strokeWidth={1.5} aria-hidden="true" />;
}

function formatFcfa(amount: number) {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(amount)} FCFA`;
}
