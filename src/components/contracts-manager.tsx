"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, FilePlus2, Mail } from "lucide-react";

export type ContractLead = {
  id: string;
  name: string;
};

export type ContractItem = {
  id: string;
  lead_id: string;
  client_name: string;
  client_email: string | null;
  title: string;
  total_fcfa: number;
  deposit_fcfa: number;
  status: string;
  public_token: string;
  public_url: string;
  created_at: string;
};

function formatFcfa(amount: number) {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount)} FCFA`;
}

const labels: Record<string, string> = {
  draft: "Brouillon",
  sent: "Envoyé",
  validated: "Accepté",
  revoked: "Révoqué",
  expired: "Expiré",
};

export function ContractsManager({
  contracts,
  leads,
  error,
}: {
  contracts: ContractItem[];
  leads: ContractLead[];
  error: string | null;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [createdUrl, setCreatedUrl] = useState("");

  async function createContract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setCreating(true);
    setMessage("");
    setErrorMessage("");
    setCreatedUrl("");
    const formData = new FormData(event.currentTarget);
    const totalFcfa = Number(formData.get("totalFcfa"));
    try {
      const response = await fetch("/api/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: formData.get("leadId"),
          clientName: formData.get("clientName"),
          clientEmail: formData.get("clientEmail"),
          clientPhone: formData.get("clientPhone"),
          title: formData.get("title"),
          description: formData.get("description"),
          totalFcfa,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "Le contrat n’a pas pu être créé.",
        );
        return;
      }
      const url =
        result && typeof result === "object" && "publicUrl" in result && typeof result.publicUrl === "string"
          ? result.publicUrl
          : "";
      setCreatedUrl(url);
      setMessage(`Brouillon créé. Acompte proposé : ${formatFcfa(Math.ceil(totalFcfa / 2))}.`);
      form.reset();
      router.refresh();
    } catch {
      setErrorMessage("Impossible de joindre le serveur. Le contrat n’a pas été créé.");
    } finally {
      setCreating(false);
    }
  }

  async function sendContract(contract: ContractItem) {
    setSendingId(contract.id);
    setMessage("");
    setErrorMessage("");
    try {
      const response = await fetch(`/api/managed-contracts/${contract.id}/send`, {
        method: "POST",
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "Le contrat n’a pas pu être envoyé.",
        );
        return;
      }
      setMessage(`Contrat envoyé à ${contract.client_email}.`);
      router.refresh();
    } catch {
      setErrorMessage("Impossible de vérifier l’envoi. Consultez le tableau de bord Resend avant de réessayer.");
    } finally {
      setSendingId(null);
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Lien public du contrat copié.");
    } catch {
      setErrorMessage("Copie impossible dans ce navigateur. Ouvrez le lien depuis le bouton du contrat.");
    }
  }

  return (
    <main className="contracts-page">
      <header className="contracts-heading">
        <div>
          <p className="eyebrow">GESTION COMMERCIALE</p>
          <h1>Contrats</h1>
          <p>Créez un contrat, envoyez son lien au client et suivez l’acceptation et l’acompte.</p>
        </div>
        <FilePlus2 size={20} aria-hidden="true" />
      </header>

      {error && <section className="prospects-empty" role="alert">Impossible de charger les contrats : {error}</section>}
      {errorMessage && <p className="prospects-action-message" role="alert">{errorMessage}</p>}
      {message && <p className="prospects-action-message" role="status">{message}</p>}
      {createdUrl && (
        <p className="contract-created-link">
          Lien public : <a href={createdUrl} target="_blank" rel="noreferrer">{createdUrl}</a>
        </p>
      )}

      <section className="contract-create-card" aria-labelledby="create-contract-title">
        <div>
          <p className="eyebrow">NOUVEAU DOCUMENT</p>
          <h2 id="create-contract-title">Créer un contrat</h2>
        </div>
        {leads.length === 0 ? (
          <p>
            Ajoutez d’abord un prospect depuis{" "}
            <Link href="/prospects">la page Prospects</Link> avant de créer un contrat.
          </p>
        ) : (
          <form className="contract-create-form" onSubmit={createContract}>
            <label>
              Prospect
              <select name="leadId" required defaultValue="">
                <option value="" disabled>Choisir un prospect</option>
                {leads.map((lead) => <option value={lead.id} key={lead.id}>{lead.name}</option>)}
              </select>
            </label>
            <label>
              Nom du client
              <input name="clientName" required minLength={2} maxLength={120} />
            </label>
            <label>
              E-mail du client
              <input name="clientEmail" type="email" autoComplete="email" required maxLength={254} />
            </label>
            <label>
              Téléphone (facultatif)
              <input name="clientPhone" type="tel" maxLength={30} />
            </label>
            <label className="contract-field-wide">
              Titre du contrat
              <input name="title" required minLength={3} maxLength={160} placeholder="Ex. Création d’un site vitrine" />
            </label>
            <label>
              Montant total (FCFA)
              <input name="totalFcfa" type="number" min={1} max={100000000} step={1} required />
            </label>
            <label className="contract-field-wide">
              Description et livrables
              <textarea name="description" rows={4} maxLength={3000} />
            </label>
            <p className="contract-deposit-note">L’acompte du contrat est fixé à 50 % du montant total.</p>
            <button type="submit" disabled={creating}>
              {creating ? "Création…" : "Créer le brouillon"}
            </button>
          </form>
        )}
      </section>

      <section className="contracts-list" aria-label="Contrats enregistrés">
        {contracts.length === 0 ? (
          <div className="prospects-empty"><h2>Aucun contrat enregistré</h2><p>Les contrats créés apparaîtront ici.</p></div>
        ) : contracts.map((contract) => (
          <article className="contract-card" key={contract.id}>
            <header>
              <div>
                <p className="eyebrow">{contract.client_name}</p>
                <h2>{contract.title}</h2>
              </div>
              <span className={`prospect-status status-${contract.status}`}>{labels[contract.status] ?? contract.status}</span>
            </header>
            <p className="proposal-meta">
              Total {formatFcfa(contract.total_fcfa)} · acompte {formatFcfa(contract.deposit_fcfa)}
            </p>
            <p className="proposal-meta">{contract.client_email ?? "Aucun e-mail client"}</p>
            <div className="contract-card-actions">
              {contract.status === "draft" && (
                <button type="button" disabled={sendingId === contract.id} onClick={() => sendContract(contract)}>
                  <Mail size={15} /> {sendingId === contract.id ? "Envoi…" : "Envoyer au client"}
                </button>
              )}
              <button className="proposal-copy-button" type="button" onClick={() => copyLink(contract.public_url)}>
                <Copy size={15} /> Copier le lien
              </button>
              <a href={contract.public_url} target="_blank" rel="noreferrer">Ouvrir le contrat</a>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
