"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Download, Sparkles } from "lucide-react";

export type StudioContract = {
  id: string;
  title: string;
  client_name: string;
  status: string;
};

export type StudioDeliverable = {
  id: string;
  contract_id: string;
  contract_title: string;
  title: string;
  description: string;
  kind: string;
  status: string;
  delivery_url: string;
  created_at: string;
};

function kindLabel(kind: string) {
  const labels: Record<string, string> = {
    text: "Texte",
    logo: "Brief de logo",
    poster: "Contenu d’affiche",
    website: "Contenu web",
    other: "Autre",
  };
  return labels[kind] ?? kind;
}

export function StudioWorkspace({
  contracts,
  deliverables,
  error,
}: {
  contracts: StudioContract[];
  deliverables: StudioDeliverable[];
  error: string | null;
}) {
  const router = useRouter();
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [createdUrl, setCreatedUrl] = useState("");

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setGenerating(true);
    setErrorMessage("");
    setNotice("");
    setCreatedUrl("");
    const data = new FormData(form);
    try {
      const response = await fetch("/api/studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId: data.get("contractId"),
          title: data.get("title"),
          kind: data.get("kind"),
          brief: data.get("brief"),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "Le contenu n’a pas pu être généré.",
        );
        return;
      }
      const url =
        result && typeof result === "object" && "publicUrl" in result && typeof result.publicUrl === "string"
          ? result.publicUrl
          : "";
      setCreatedUrl(url);
      setNotice("Contenu généré et enregistré dans le stockage privé Supabase.");
      form.reset();
      router.refresh();
    } catch {
      setErrorMessage("Impossible de joindre le service IA. Réessayez.");
    } finally {
      setGenerating(false);
    }
  }

  async function copyContent(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setNotice("Contenu copié.");
    } catch {
      setErrorMessage("Copie impossible dans ce navigateur. Sélectionnez le contenu manuellement.");
    }
  }

  async function uploadFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setUploading(true);
    setErrorMessage("");
    setNotice("");
    setCreatedUrl("");
    try {
      const response = await fetch("/api/studio/upload", {
        method: "POST",
        body: new FormData(form),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "Le fichier n’a pas pu être chargé.",
        );
        return;
      }
      const url =
        result && typeof result === "object" && "publicUrl" in result && typeof result.publicUrl === "string"
          ? result.publicUrl
          : "";
      setCreatedUrl(url);
      setNotice("Fichier chargé dans le stockage privé Supabase.");
      form.reset();
      router.refresh();
    } catch {
      setErrorMessage("Impossible de joindre Supabase Storage. Réessayez.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="studio-page">
      <header className="studio-heading">
        <div>
          <p className="eyebrow">CRÉATION ET LIVRAISON</p>
          <h1>AI Studio</h1>
          <p>Générez du contenu écrit pour un contrat, puis partagez le lien de livraison sécurisé après paiement intégral.</p>
        </div>
        <Sparkles size={20} aria-hidden="true" />
      </header>
      {error && <section className="prospects-empty" role="alert">Impossible de charger AI Studio : {error}</section>}
      {errorMessage && <p className="prospects-action-message" role="alert">{errorMessage}</p>}
      {notice && <p className="prospects-action-message" role="status">{notice}</p>}
      {createdUrl && <p className="contract-created-link">Lien de livraison : <a href={createdUrl} target="_blank" rel="noreferrer">{createdUrl}</a></p>}

      <section className="studio-create-card">
        <div>
          <p className="eyebrow">NOUVEAU CONTENU</p>
          <h2>Créer un livrable écrit avec l’IA</h2>
        </div>
        {contracts.length === 0 ? (
          <p>
            Créez d’abord un <Link href="/contrats">contrat</Link> pour associer le contenu à un client.
          </p>
        ) : (
          <form className="studio-create-form" onSubmit={generate}>
            <label>
              Contrat
              <select name="contractId" required defaultValue="">
                <option value="" disabled>Choisir un contrat</option>
                {contracts.map((contract) => (
                  <option value={contract.id} key={contract.id}>
                    {contract.client_name} — {contract.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select name="kind" defaultValue="text">
                <option value="text">Texte</option>
                <option value="website">Contenu de site web</option>
                <option value="poster">Texte d’affiche</option>
                <option value="logo">Brief de création de logo</option>
                <option value="other">Autre contenu</option>
              </select>
            </label>
            <label className="studio-field-wide">
              Titre du livrable
              <input name="title" required minLength={2} maxLength={120} />
            </label>
            <label className="studio-field-wide">
              Brief
              <textarea name="brief" required minLength={10} maxLength={1800} rows={5} placeholder="Décrivez le résultat attendu, le ton et les informations exactes à utiliser." />
            </label>
            <p className="studio-field-wide studio-hint">Cette intégration produit du contenu écrit, pas des images ou des fichiers graphiques.</p>
            <button type="submit" disabled={generating}>
              <Sparkles size={15} /> {generating ? "Création…" : "Générer et enregistrer"}
            </button>
          </form>
        )}
      </section>

      <section className="studio-create-card">
        <div>
          <p className="eyebrow">FICHIER CLIENT</p>
          <h2>Charger un fichier à livrer</h2>
        </div>
        {contracts.length === 0 ? (
          <p>
            Créez d’abord un <Link href="/contrats">contrat</Link> pour associer un fichier au client.
          </p>
        ) : (
          <form className="studio-create-form" onSubmit={uploadFile}>
            <label>
              Contrat
              <select name="contractId" required defaultValue="">
                <option value="" disabled>Choisir un contrat</option>
                {contracts.map((contract) => (
                  <option value={contract.id} key={contract.id}>
                    {contract.client_name} — {contract.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select name="kind" defaultValue="other">
                <option value="other">Autre fichier</option>
                <option value="logo">Logo</option>
                <option value="poster">Affiche</option>
                <option value="website">Site web</option>
                <option value="text">Texte ou document</option>
              </select>
            </label>
            <label className="studio-field-wide">
              Titre du livrable
              <input name="title" required minLength={2} maxLength={120} />
            </label>
            <label className="studio-field-wide">
              Fichier (PDF, DOCX, XLSX, PNG, JPEG, WebP ou TXT ; 5 Mo max.)
              <input
                name="file"
                type="file"
                accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/png,image/jpeg,image/webp,text/plain"
                required
              />
            </label>
            <button type="submit" disabled={uploading}>
              <Download size={15} /> {uploading ? "Chargement…" : "Charger dans Supabase"}
            </button>
          </form>
        )}
      </section>

      <section className="studio-deliverables" aria-label="Livrables enregistrés">
        {deliverables.length === 0 ? (
          <div className="prospects-empty"><h2>Aucun livrable</h2><p>Les contenus enregistrés s’afficheront ici.</p></div>
        ) : deliverables.map((item) => (
          <article className="studio-deliverable-card" key={item.id}>
            <header>
              <div><p className="eyebrow">{kindLabel(item.kind)} · {item.contract_title}</p><h2>{item.title}</h2></div>
              <span className={`prospect-status status-${item.status}`}>{item.status === "ready" ? "Prêt" : item.status}</span>
            </header>
            <textarea aria-label={`Contenu ${item.title}`} readOnly value={item.description} rows={7} />
            <div className="contract-card-actions">
              <button type="button" onClick={() => copyContent(item.description)}><Copy size={14} /> Copier le contenu</button>
              <a href={item.delivery_url} target="_blank" rel="noreferrer"><Download size={14} /> Ouvrir le lien de livraison</a>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
