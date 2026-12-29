import "server-only";

function responseText(payload: unknown, provider: "gemini" | "openai"): string | null {
  if (!payload || typeof payload !== "object") return null;
  if (provider === "gemini" && "candidates" in payload) {
    const candidates = (payload as { candidates?: unknown }).candidates;
    if (!Array.isArray(candidates) || !candidates[0] || typeof candidates[0] !== "object") {
      return null;
    }
    const content = (candidates[0] as Record<string, unknown>).content;
    if (!content || typeof content !== "object" || !("parts" in content)) return null;
    const parts = (content as { parts?: unknown }).parts;
    if (!Array.isArray(parts)) return null;
    return parts
      .map((part) =>
        part && typeof part === "object" && "text" in part && typeof part.text === "string"
          ? part.text
          : "",
      )
      .join("")
      .trim();
  }
  if (!("choices" in payload)) return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return null;
  const message = (choices[0] as Record<string, unknown>).message;
  if (!message || typeof message !== "object" || !("content" in message)) return null;
  const content = (message as { content?: unknown }).content;
  return typeof content === "string" ? content.trim() : null;
}

export async function generateText(prompt: string) {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  let url: string;
  let headers: Record<string, string>;
  let body: Record<string, unknown>;
  let provider: "gemini" | "openai";

  if (geminiKey) {
    provider = "gemini";
    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
    headers = { "Content-Type": "application/json", "x-goog-api-key": geminiKey };
    body = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 1000 },
    };
  } else if (groqKey) {
    provider = "openai";
    url = "https://api.groq.com/openai/v1/chat/completions";
    headers = { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` };
    body = {
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      max_tokens: 1000,
    };
  } else if (openRouterKey) {
    provider = "openai";
    url = "https://openrouter.ai/api/v1/chat/completions";
    headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openRouterKey}`,
      "X-Title": "LeadPilot AI",
    };
    body = {
      model: "openai/gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      max_tokens: 1000,
    };
  } else {
    throw new Error("Configurez GEMINI_API_KEY, GROQ_API_KEY ou OPENROUTER_API_KEY dans les variables Vercel.");
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(
      response.status === 401 || response.status === 403
        ? "La clé IA est refusée ou le service n’est pas activé pour ce projet."
        : response.status === 402
          ? "Le compte du fournisseur d’IA nécessite un moyen de paiement ou un crédit."
        : response.status === 429
          ? "Le fournisseur d’IA limite les demandes ou le quota disponible est épuisé."
          : response.status === 400 || response.status === 404
            ? "Le modèle ou la requête IA est refusé. Vérifiez le fournisseur et le modèle configurés."
            : `Le fournisseur d’IA a échoué (HTTP ${response.status}).`,
    );
  }
  const payload: unknown = await response.json();
  const text = responseText(payload, provider);
  if (!text) {
    throw new Error("Le fournisseur d’IA a renvoyé une réponse vide ou illisible.");
  }
  return text.slice(0, 8000);
}
