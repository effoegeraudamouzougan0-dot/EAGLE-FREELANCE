import { createBrowserClient } from "@supabase/ssr";

const requestTimeoutMs = 15_000;

const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const originalSignal = init?.signal;
  const abortFromOriginal = () => controller.abort(originalSignal?.reason);
  if (originalSignal?.aborted) {
    abortFromOriginal();
  } else {
    originalSignal?.addEventListener("abort", abortFromOriginal, { once: true });
  }
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    originalSignal?.removeEventListener("abort", abortFromOriginal);
  }
};

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey) {
    throw new Error(
      "Les variables publiques Supabase sont absentes du build Vercel. Ajoutez-les au scope Production puis redéployez.",
    );
  }

  return createBrowserClient(
    supabaseUrl,
    publishableKey,
    { global: { fetch: fetchWithTimeout } },
  );
}
