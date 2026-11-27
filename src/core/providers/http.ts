/**
 * Inside the desktop/mobile shell, requests go through the native HTTP client,
 * which is not subject to browser CORS rules. In the browser, the global fetch
 * is used and the provider must allow cross-origin calls.
 */
export function isNativeShell(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const httpFetch: typeof fetch = async (input, init) => {
  if (isNativeShell()) {
    const { fetch: nativeFetch } = await import("@tauri-apps/plugin-http");
    return nativeFetch(input, init);
  }
  return fetch(input, init);
};

export async function postJson<T>(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const res = await httpFetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}
