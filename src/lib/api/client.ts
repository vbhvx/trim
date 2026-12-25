export class ApiClientError extends Error {
  constructor(message: string, public code: string, public status: number) {
    super(message);
  }
}

/** Browser-side JSON call to the app's own API. Returns `data`, throws ApiClientError with the server's message. */
export async function api<T = any>(url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
    headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiClientError(json?.error?.message || "Something went wrong. Try again.", json?.error?.code || "ERROR", res.status);
  }
  return json?.data as T;
}
