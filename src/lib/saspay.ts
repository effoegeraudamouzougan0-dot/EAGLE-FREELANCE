import "server-only";

const API_PATH = "/api/v1";

export function getSasPayApiBase(apiKey: string) {
  if (apiKey.startsWith("sk_test_")) {
    return `https://sandbox-api.saspay.me${API_PATH}`;
  }
  if (apiKey.startsWith("sk_live_")) {
    return `https://api.saspay.me${API_PATH}`;
  }
  throw new Error(
    "La clé SasPay est invalide. Utilisez une clé sk_test_ ou sk_live_.",
  );
}

export async function saspayRequest<T>(
  apiKey: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${getSasPayApiBase(apiKey)}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("SasPay a renvoyé une réponse illisible.");
  }

  if (!response.ok) {
    const message =
      payload &&
      typeof payload === "object" &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : "La requête de paiement SasPay a échoué.";
    throw new SasPayApiError(response.status, message);
  }

  return payload as T;
}

export class SasPayApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "SasPayApiError";
  }
}
