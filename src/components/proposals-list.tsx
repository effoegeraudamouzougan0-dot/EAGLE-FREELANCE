"use client";

import { useState } from "react";
import { Copy, Mail, Sparkles } from "lucide-react";

export type ProposalItem = {
  id: string;
  lead_id: string;
  lead_name: string;
  channel: string;
  subject: string | null;
  message: string;
  price_fcfa: number;
  deposit_fcfa: number;
  status: string;
  created_at: string;
};

function formatFcfa(amount: number) {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount)} FCFA`;
}

export function ProposalsList({
  proposals,
  error,
}: {
  proposals: ProposalItem[];
  error: string | null;
}) {
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});

  async function sendProposal(proposal: ProposalItem) {
    setBusyId(proposal.id);
    setMessages((current) => ({ ...current, [proposal.id]: "" }));
    try {
      const response = await fetch(`/api/proposals/${proposal.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientEmail: emails[proposal.id] ?? "" }),
      });
      const result: unknown = await response.json();
      const errorMessage =
        result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "L’e-mail n’a pas pu être envoyé.";
      if (!response.ok) {
        setMessages((current) => ({ ...current, [proposal.id]: errorMessage }));
        return;
      }
      setMessages((current) => ({ ...current, [proposal.id]: "E-mail envoyé." }));
      window.location.reload();
    } catch {
      setMessages((current) => ({
        ...current,
        [proposal.id]: "Impossible de joindre le service d’envoi. Vérifiez le statut avant de réessayer.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function copyProposal(proposal: ProposalItem) {
    try {
      await navigator.clipboard.writeText(proposal.message);
      setMessages((current) => ({ ...current, [proposal.id]: "Proposition copiée." }));
    } catch {
      setMessages((current) => ({
        ...current,
        [proposal.id]: "Copie impossible dans ce navigateur. Sélectionnez le texte manuellement.",
      }));
    }
  }

  return (
    <main className="proposals-page">
      <header className="proposals-heading">
        <div>
          <p className="eyebrow">VOTRE ESPACE LEADPILOT</p>
          <h1>Propositions</h1>
          <p>Relisez les brouillons générés avant de les envoyer.</p>
        </div>
        <Sparkles size={20} aria-hidden="true" />
      </header>
      {error ? (
        <section className="prospects-empty" role="alert">
          <p>Impossible de charger les propositions.</p>
          <span>{error}</span>
        </section>
      ) : proposals.length === 0 ? (
        <section className="prospects-empty">
          <h2>Aucune proposition enregistrée</h2>
          <p>Générez un brouillon depuis la fiche d’un prospect.</p>
        </section>
      ) : (
        <section className="proposals-list" aria-label="Propositions enregistrées">
          {proposals.map((proposal) => (
            <article className="proposal-card" key={proposal.id}>
              <header>
                <div>
                  <p className="eyebrow">{proposal.channel === "email" ? "E-MAIL" : "WHATSAPP"}</p>
                  <h2>{proposal.lead_name}</h2>
                </div>
                <span className={`prospect-status status-${proposal.status}`}>
                  {proposal.status === "sent" ? "Envoyée" : proposal.status === "ready" ? "En cours" : "Brouillon"}
                </span>
              </header>
              {proposal.subject && <strong className="proposal-subject">{proposal.subject}</strong>}
              <p className="proposal-meta">
                {formatFcfa(proposal.price_fcfa)} · acompte {formatFcfa(proposal.deposit_fcfa)}
              </p>
              <textarea aria-label={`Proposition pour ${proposal.lead_name}`} readOnly value={proposal.message} rows={7} />
              {proposal.channel === "email" && proposal.status === "draft" ? (
                <div className="proposal-send-controls">
                  <label>
                    Adresse e-mail du prospect
                    <input
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      value={emails[proposal.id] ?? ""}
                      onChange={(event) =>
                        setEmails((current) => ({ ...current, [proposal.id]: event.target.value }))
                      }
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busyId === proposal.id || !emails[proposal.id]?.trim()}
                    onClick={() => sendProposal(proposal)}
                  >
                    <Mail size={15} />
                    {busyId === proposal.id ? "Envoi…" : "Envoyer avec Resend"}
                  </button>
                </div>
              ) : (
                <button
                  className="proposal-copy-button"
                  type="button"
                  onClick={() => copyProposal(proposal)}
                >
                  <Copy size={15} /> Copier le texte
                </button>
              )}
              {messages[proposal.id] && (
                <p className="prospects-action-message" role="status">
                  {messages[proposal.id]}
                </p>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
