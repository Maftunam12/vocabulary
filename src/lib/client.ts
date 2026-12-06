export type ApiError = Error & { code?: string; status?: number };

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error ?? res.statusText) as ApiError;
    e.code = data.code;
    e.status = res.status;
    throw e;
  }
  return data as T;
}

export function send<T>(url: string, body: unknown, method = "POST") {
  return api<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
