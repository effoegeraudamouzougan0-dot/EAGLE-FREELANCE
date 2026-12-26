"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Send } from "lucide-react";

export type ConversationLead = {
  id: string;
  name: string;
  phone: string | null;
};

export type ConversationEntry = {
  id: string;
  lead_id: string;
  lead_name: string;
  channel: string;
  title: string;
  message: string;
  status: string;
  created_at: string;
  kind: "proposal" | "contract" | "interaction";
};

const channelLabels: Record<string, string> = {
  email: "E-mail",
  whatsapp: "WhatsApp",
  call: "Appel",
  note: "Note",
  contract: "Contrat",
};

export function ConversationsView({
  leads,
  entries,
  error,
}: {
  leads: ConversationLead[];
  entries: ConversationEntry[];
  error: string | null;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function addInteraction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setNotice("");
    setErrorMessage("");
    const data = new FormData(form);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: data.get("leadId"),
          channel: data.get("channel"),
          message: data.get("message"),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "L’échange n’a pas pu être enregistré.",
        );
        return;
      }
      form.reset();
      setNotice("Échange enregistré dans votre historique.");
      router.refresh();
    } catch {
      setErrorMessage("Impossible de joindre Supabase. L’échange n’a pas été enregistré.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="conversations-page">
      <header className="conversations-heading">
        <div>
          <p className="eyebrow">SUIVI CLIENT</p>
          <h1>Conversations</h1>
          <p>Historique des brouillons, contrats et échanges consignés pour chaque prospect.</p>
        </div>
        <MessageCircle size={20} aria-hidden="true" />
      </header>
      {error && <section className="prospects-empty" role="alert">Impossible de charger l’historique : {error}</section>}
      {errorMessage && <p className="prospects-action-message" role="alert">{errorMessage}</p>}
      {notice && <p className="prospects-action-message" role="status">{notice}</p>}
      <section className="conversation-note-card">
        <h2>Consigner un échange</h2>
        <p>Enregistrez une note, un appel ou un message envoyé manuellement. Aucun envoi automatique n’est fait ici.</p>
        {leads.length ? (
          <form className="conversation-log-form" onSubmit={addInteraction}>
            <label>
              Prospect
              <select name="leadId" required defaultValue="">
                <option value="" disabled>Choisir</option>
                {leads.map((lead) => <option value={lead.id} key={lead.id}>{lead.name}</option>)}
              </select>
            </label>
            <label>
              Canal
              <select name="channel" defaultValue="note">
                <option value="note">Note interne</option>
                <option value="email">E-mail</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="call">Appel</option>
              </select>
            </label>
            <label className="conversation-message-field">
              Résumé de l’échange
              <textarea name="message" rows={3} maxLength={4000} required placeholder="Notez le contenu ou le résultat de l’échange…" />
            </label>
            <button type="submit" disabled={saving}>
              <Send size={14} /> {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </form>
        ) : <p>Ajoutez des prospects avant de consigner un échange.</p>}
      </section>
      <section className="conversation-timeline" aria-label="Historique des conversations">
        {entries.length === 0 ? (
          <div className="prospects-empty"><h2>Aucun échange à afficher</h2><p>Les propositions, contrats et notes apparaîtront ici.</p></div>
        ) : entries.map((entry) => (
          <article className="conversation-entry" key={entry.id}>
            <div className="conversation-entry-mark" aria-hidden="true"><MessageCircle size={15} /></div>
            <div className="conversation-entry-content">
              <header>
                <div><p className="eyebrow">{channelLabels[entry.channel] ?? entry.channel}</p><h2>{entry.lead_name}</h2></div>
                <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</time>
              </header>
              <strong>{entry.title}</strong>
              <p>{entry.message}</p>
              <span className={`prospect-status status-${entry.status}`}>{entry.kind === "proposal" && entry.status === "draft" ? "Brouillon" : entry.status}</span>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
