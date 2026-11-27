export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/$/, "");

export type ApiOptions = RequestInit & { token?: string | null };

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const token = "token" in options ? options.token : (typeof window !== "undefined" ? localStorage.getItem("nlpulse_token") : null);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const { token: _token, ...requestOptions } = options;
  const response = await fetch(`${API_URL}${path}`, { ...requestOptions, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof payload.detail === "string" ? payload.detail : `Request failed (${response.status})`;
    throw new Error(detail);
  }
  return payload as T;
}
