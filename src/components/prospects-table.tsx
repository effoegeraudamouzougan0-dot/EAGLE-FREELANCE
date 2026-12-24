"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Eye,
  Filter,
  Mail,
  MapPin,
  Search,
  Sparkles,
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
  const selectedLead = useMemo(
    () => leads.find((lead) => lead.id === selected) ?? null,
    [leads, selected],
  );

  return (
    <div className="prospects-page">
      <section className="prospects-heading">
        <div>
          <p className="eyebrow welcome-eyebrow">OPPORTUNITÉS LOCALES</p>
          <h1>Prospects</h1>
          <p>Les entreprises enregistrées dans votre espace Supabase.</p>
        </div>
        <Link className="prospects-detect-button" href="/settings">
          <Sparkles size={16} aria-hidden="true" />
          Configurer la détection
        </Link>
      </section>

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
            <button type="button" disabled><Sparkles size={15} /> Générer proposition</button>
            <button type="button" disabled><Mail size={15} /> Marquer contacté</button>
          </div>
        </aside>
      )}
    </div>
  );
}
