import { NextRequest } from "next/server";

/** Builds a NextRequest for calling a route handler directly in tests. */
export function makeRequest(
  path: string,
  opts: { method?: string; body?: unknown; cookies?: Record<string, string>; headers?: Record<string, string>; ip?: string } = {}
) {
  const headers = new Headers(opts.headers);
  if (opts.body !== undefined) headers.set("content-type", "application/json");
  if (opts.cookies) headers.set("cookie", Object.entries(opts.cookies).map(([k, v]) => `${k}=${v}`).join("; "));
  if (opts.ip) headers.set("x-forwarded-for", opts.ip);
  return new NextRequest(`http://localhost:3001${path}`, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

/** Cookie values a response sets, as { name: value } (cleared cookies come back as empty strings). */
export function setCookies(res: Response): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(";");
    const i = pair.indexOf("=");
    out[pair.slice(0, i)] = decodeURIComponent(pair.slice(i + 1));
  }
  return out;
}

export const json = async (res: Response) => (await res.json()) as any;
export const idParams = (id: string) => ({ params: Promise.resolve({ id }) });
