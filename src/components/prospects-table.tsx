"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Eye,
  Filter,
  Mail,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";

type Lead = {
  id: string;
  name: string;
  category: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  website_uri: string | null;
  rating: number | null;
  user_rating_count: number;
  opportunity_score: number;
  estimated_budget: number;
  status: string;
  score_explanation: Record<string, unknown> | null;
  detected_at: string;
};

type Filters = {
  search: string;
  city: string;
  category: string;
  status: string;
  minScore: string;
};

type GeneratedProposal = {
  id: string;
  message: string;
  price_fcfa: number;
  deposit_fcfa: number;
};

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

function formatFcfa(amount: number) {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount)} FCFA`;
}

function isGeneratedProposal(value: unknown): value is GeneratedProposal {
  if (!value || typeof value !== "object") return false;
  return (
    "id" in value &&
    typeof value.id === "string" &&
    "message" in value &&
    typeof value.message === "string" &&
    "price_fcfa" in value &&
    typeof value.price_fcfa === "number" &&
    "deposit_fcfa" in value &&
    typeof value.deposit_fcfa === "number"
  );
}

export function ProspectsTable({
  leads,
  cities,
  error,
  initialFilters,
}: {
  leads: Lead[];
  cities: string[];
  error: string | null;
  initialFilters: Filters;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectionMessage, setDetectionMessage] = useState("");
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [isSavingLead, setIsSavingLead] = useState(false);
  const [manualLeadMessage, setManualLeadMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingChannel, setGeneratingChannel] = useState<"whatsapp" | "email" | null>(null);
  const [proposalMessage, setProposalMessage] = useState("");
  const [proposal, setProposal] = useState<GeneratedProposal | null>(null);
  const router = useRouter();
  const selectedLead = useMemo(
    () => leads.find((lead) => lead.id === selected) ?? null,
    [leads, selected],
  );

  async function addManualLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setIsSavingLead(true);
    setManualLeadMessage("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          category: data.get("category"),
          city: data.get("city"),
          phone: data.get("phone"),
          website: data.get("website"),
          estimatedBudget: Number(data.get("estimatedBudget") || 0),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setManualLeadMessage(
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "Le prospect n’a pas pu être enregistré.",
        );
        return;
      }
      const warning =
        result && typeof result === "object" && "warning" in result && typeof result.warning === "string"
          ? ` ${result.warning}`
          : "";
      setManualLeadMessage(`Prospect ajouté. Vous pouvez maintenant créer son contrat.${warning}`);
      form.reset();
      setIsAddingLead(false);
      router.refresh();
    } catch {
      setManualLeadMessage("Impossible de joindre le serveur. Le prospect n’a pas été ajouté.");
    } finally {
      setIsSavingLead(false);
    }
  }

  async function runDetection() {
    setIsDetecting(true);
    setDetectionMessage("");
    try {
      const response = await fetch("/api/detections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const result: unknown = await response.json();
      const error =
        result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "La détection n’a pas pu aboutir.";
      if (!response.ok) {
        setDetectionMessage(error);
        return;
      }
      const created =
        result && typeof result === "object" && "created" in result && typeof result.created === "number"
          ? result.created
          : 0;
      const notice =
        result && typeof result === "object" && "notice" in result && typeof result.notice === "string"
          ? ` ${result.notice}`
          : "";
      setDetectionMessage(
        created > 0
          ? `${created} prospect(s) réel(s) ajouté(s).${notice}`
          : `Aucun nouveau prospect trouvé pour ces critères.${notice}`,
      );
      if (created > 0) router.refresh();
    } catch {
      setDetectionMessage("Impossible de joindre le service de détection. Réessayez.");
    } finally {
      setIsDetecting(false);
    }
  }

  async function generateProposal(leadId: string, channel: "whatsapp" | "email") {
    setIsGenerating(true);
    setGeneratingChannel(channel);
    setProposalMessage("");
    setProposal(null);
    try {
      const response = await fetch("/api/proposals/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, channel }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const error =
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "La proposition n’a pas pu être générée.";
        setProposalMessage(error);
        return;
      }
      const generated =
        result && typeof result === "object" && "proposal" in result
          ? result.proposal
          : null;
      if (!isGeneratedProposal(generated)) {
        setProposalMessage("Le serveur a renvoyé une proposition illisible.");
        return;
      }
      setProposal(generated);
      setProposalMessage("Brouillon enregistré. Relisez-le avant tout envoi.");
    } catch {
      setProposalMessage("Impossible de joindre le service d’IA. Réessayez.");
    } finally {
      setIsGenerating(false);
      setGeneratingChannel(null);
    }
  }

  async function copyProposal() {
    if (!proposal) return;
    try {
      await navigator.clipboard.writeText(proposal.message);
      setProposalMessage("Proposition copiée. Vérifiez-la avant de l’envoyer.");
    } catch {
      setProposalMessage("Copie impossible dans ce navigateur. Sélectionnez le texte manuellement.");
    }
  }

  async function markContacted(leadId: string) {
    setProposalMessage("");
    try {
      const response = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "contacted" }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setProposalMessage(
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "Le statut du prospect n’a pas pu être modifié.",
        );
        return;
      }
      setProposalMessage("Prospect marqué comme contacté.");
      router.refresh();
    } catch {
      setProposalMessage("Impossible de joindre Supabase. Le statut n’a pas été modifié.");
    }
  }

  function openWhatsApp(phone: string, message: string) {
    let digits = phone.replace(/\D/g, "");
    if (digits.startsWith("00")) digits = digits.slice(2);
    if (digits.startsWith("0")) digits = `229${digits.slice(1)}`;
    if (!digits) {
      setProposalMessage("Ce prospect n’a pas de numéro de téléphone exploitable.");
      return;
    }
    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div className="prospects-page">
      <section className="prospects-heading">
        <div>
          <p className="eyebrow welcome-eyebrow">OPPORTUNITÉS LOCALES</p>
          <h1>Prospects</h1>
          <p>Les entreprises enregistrées dans votre espace Supabase.</p>
        </div>
        <div className="prospects-heading-actions">
          <button
            className="prospects-detect-button"
            onClick={() => {
              setManualLeadMessage("");
              setIsAddingLead(!isAddingLead);
            }}
            type="button"
          >
            <UserPlus size={16} aria-hidden="true" />
            {isAddingLead ? "Fermer le formulaire" : "Ajouter un prospect"}
          </button>
          <button
            className="prospects-detect-button"
            disabled={isDetecting}
            onClick={runDetection}
            type="button"
          >
            <Sparkles size={16} aria-hidden="true" />
            {isDetecting ? "Détection en cours…" : "Lancer une détection"}
          </button>
        </div>
      </section>
      {detectionMessage && <p className="prospects-action-message" role="status">{detectionMessage}</p>}
      {manualLeadMessage && <p className="prospects-action-message" role="status">{manualLeadMessage}</p>}
      {isAddingLead && (
        <section className="contract-create-card" aria-labelledby="manual-lead-title">
          <div>
            <p className="eyebrow">AJOUT DIRECT</p>
            <h2 id="manual-lead-title">Ajouter un prospect</h2>
          </div>
          <form className="contract-create-form" onSubmit={addManualLead}>
            <label>
              Nom de l’entreprise ou du client
              <input name="name" required minLength={2} maxLength={160} />
            </label>
            <label>
              Catégorie
              <input name="category" maxLength={100} placeholder="Ex. Restaurant" />
            </label>
            <label>
              Ville
              <input name="city" maxLength={100} placeholder="Ex. Cotonou" />
            </label>
            <label>
              Téléphone
              <input name="phone" type="tel" maxLength={30} />
            </label>
            <label className="contract-field-wide">
              Site web
              <input name="website" type="url" maxLength={500} placeholder="https://…" />
            </label>
            <label>
              Budget estimé (FCFA)
              <input name="estimatedBudget" type="number" min={0} max={100000000} step={1} defaultValue={0} />
            </label>
            <button type="submit" disabled={isSavingLead}>
              {isSavingLead ? "Enregistrement…" : "Enregistrer le prospect"}
            </button>
          </form>
        </section>
      )}

      <section className="prospects-toolbar" aria-label="Filtres des prospects">
        <form className="prospects-filter-form" method="get">
          <label className="prospects-search">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Rechercher un prospect</span>
            <input
              name="search"
              defaultValue={initialFilters.search}
              placeholder="Rechercher une entreprise, une ville…"
            />
          </label>
          <label className="prospects-select">
            <span>Ville</span>
            <select name="city" defaultValue={initialFilters.city}>
              <option value="">Toutes</option>
              {cities.map((city) => (
                <option value={city} key={city}>{city}</option>
              ))}
            </select>
          </label>
          <label className="prospects-select">
            <span>Score</span>
            <input
              name="minScore"
              type="number"
              min="0"
              max="100"
              defaultValue={initialFilters.minScore}
              placeholder="≥ 60"
            />
          </label>
          <label className="prospects-select">
            <span>Statut</span>
            <select name="status" defaultValue={initialFilters.status}>
              <option value="">Tous</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
          </label>
          <button
            className="prospects-filter-toggle"
            type="button"
            onClick={() => setFiltersOpen(!filtersOpen)}
            aria-expanded={filtersOpen}
          >
            <Filter size={15} aria-hidden="true" />
            Plus
          </button>
          {filtersOpen && (
            <label className="prospects-select prospects-category">
              <span>Catégorie</span>
              <input
                name="category"
                defaultValue={initialFilters.category}
                placeholder="Ex. restaurant"
              />
            </label>
          )}
          <button className="prospects-apply" type="submit">Appliquer</button>
        </form>
      </section>

      {error ? (
        <section className="prospects-empty" role="alert">
          <p>Impossible de charger les prospects.</p>
          <span>{error}</span>
        </section>
      ) : leads.length === 0 ? (
        <section className="prospects-empty">
          <span className="prospects-empty-icon"><UsersRound size={22} /></span>
          <h2>Aucun prospect trouvé</h2>
          <p>Cette liste restera vide jusqu’à une détection réelle ou un ajout depuis l’application.</p>
          <Link href="/settings">Configurer une source de détection <ArrowRight size={14} /></Link>
        </section>
      ) : (
        <section className="prospects-table-wrap">
          <table className="prospects-table">
            <thead>
              <tr>
                <th>Entreprise</th>
                <th>Localisation</th>
                <th>Besoin détecté</th>
                <th>Score</th>
                <th>Budget estimé</th>
                <th>Statut</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <div className="prospect-name">
                      <span>{lead.name.slice(0, 2).toUpperCase()}</span>
                      <div>
                        <strong>{lead.name}</strong>
                        <small>{lead.website_uri ? "Site enregistré" : "Sans site détecté"}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="prospect-location">
                      <MapPin size={13} />
                      <span>{lead.city ?? lead.address ?? "Ville non renseignée"}</span>
                    </div>
                  </td>
                  <td>
                    <div className="prospect-needs">
                      {lead.website_uri ? null : <span>Site web</span>}
                      {(lead.user_rating_count ?? 0) < 10 ? <span>Affiche à améliorer</span> : null}
                      {!lead.phone ? <span>Téléphone manquant</span> : null}
                      {lead.website_uri && (lead.user_rating_count ?? 0) >= 10 ? <span>{lead.category ?? "Établissement"}</span> : null}
                    </div>
                  </td>
                  <td>
                    <div className="prospect-score">
                      <span>{lead.opportunity_score}</span>
                      <small>/100</small>
                    </div>
                  </td>
                  <td className="prospect-budget">{formatFcfa(lead.estimated_budget)}</td>
                  <td>
                    <span className={`prospect-status status-${lead.status}`}>
                      {statusLabels[lead.status] ?? lead.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className="prospect-action"
                      type="button"
                      onClick={() => setSelected(selected === lead.id ? null : lead.id)}
                      aria-label={`Voir ${lead.name}`}
                    >
                      <Eye size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {selectedLead && (
        <aside className="prospect-detail" aria-label={`Détails de ${selectedLead.name}`}>
          <button className="prospect-detail-close" type="button" onClick={() => setSelected(null)} aria-label="Fermer">
            <X size={16} />
          </button>
          <p className="eyebrow">FICHE PROSPECT</p>
          <h2>{selectedLead.name}</h2>
          <p className="prospect-detail-location"><MapPin size={14} /> {selectedLead.address ?? selectedLead.city ?? "Adresse non renseignée"}</p>
          <div className="prospect-detail-score">
            <strong>{selectedLead.opportunity_score}</strong>
            <span>/100</span>
          </div>
          <dl>
            <div><dt>Catégorie</dt><dd>{selectedLead.category ?? "Non renseignée"}</dd></div>
            <div><dt>Téléphone</dt><dd>{selectedLead.phone ?? "Non renseigné"}</dd></div>
            <div><dt>Site web</dt><dd>{selectedLead.website_uri ?? "Non détecté"}</dd></div>
            <div><dt>Note</dt><dd>{selectedLead.rating ?? "—"} / 5</dd></div>
            <div><dt>Nombre d’avis</dt><dd>{selectedLead.user_rating_count}</dd></div>
            <div><dt>Budget estimé</dt><dd>{formatFcfa(selectedLead.estimated_budget)}</dd></div>
          </dl>
          <div className="prospect-detail-actions">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => generateProposal(selectedLead.id, "whatsapp")}
            >
              <Sparkles size={15} />
              {generatingChannel === "whatsapp" ? "Génération…" : "Brouillon WhatsApp"}
            </button>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => generateProposal(selectedLead.id, "email")}
            >
              <Mail size={15} />
              {generatingChannel === "email" ? "Génération…" : "Brouillon e-mail"}
            </button>
            {proposal && selectedLead.phone && (
              <button
                type="button"
                onClick={() => {
                  if (selectedLead.phone) openWhatsApp(selectedLead.phone, proposal.message);
                }}
              >
                <MessageCircle size={15} /> Ouvrir dans WhatsApp
              </button>
            )}
            {selectedLead.status === "detected" && (
              <button
                type="button"
                onClick={() => void markContacted(selectedLead.id)}
              >
                Marquer contacté
              </button>
            )}
          </div>
          {proposalMessage && <p className="prospects-action-message" role="status">{proposalMessage}</p>}
          {proposal && (
            <div className="prospect-proposal-draft">
              <p>
                Offre : {formatFcfa(proposal.price_fcfa)} · acompte proposé : {formatFcfa(proposal.deposit_fcfa)}
              </p>
              <textarea aria-label="Brouillon de proposition" readOnly value={proposal.message} rows={8} />
              <button type="button" onClick={copyProposal}>Copier le brouillon</button>
              <Link className="prospect-proposals-link" href="/propositions">
                Voir toutes les propositions <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
