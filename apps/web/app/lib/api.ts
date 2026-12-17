export const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1").replace(/\/$/, "");

function browserApiBaseUrl(): string {
  if (typeof window === "undefined") return apiBaseUrl;
  const url = new URL(apiBaseUrl, window.location.origin);
  const localHosts = ["localhost", "127.0.0.1"];
  // In production the Next.js proxy keeps authentication cookies same-site.
  if (process.env.NODE_ENV === "production" && !localHosts.includes(url.hostname)) return "/api/v1";
  if (localHosts.includes(url.hostname) && localHosts.includes(window.location.hostname)) {
    url.hostname = window.location.hostname;
  }
  return url.toString().replace(/\/$/, "");
}

export class ApiRequestError extends Error {}

let refreshInFlight: Promise<string | null> | null = null;

function refreshSession(baseUrl: string, previousToken: string | null): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${baseUrl}/auth/refresh`, { method: "POST", credentials: "include" });
        if (!response.ok) throw new Error("Refresh failed");
        const payload = await response.json() as { accessToken?: unknown };
        if (typeof payload.accessToken !== "string" || !payload.accessToken) throw new Error("Invalid refresh response");
        if (localStorage.getItem("anra_access_token") !== previousToken) return localStorage.getItem("anra_access_token");
        localStorage.setItem("anra_access_token", payload.accessToken);
        return payload.accessToken;
      } catch {
        if (localStorage.getItem("anra_access_token") === previousToken) localStorage.removeItem("anra_access_token");
        return null;
      }
    })().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = typeof window === "undefined" ? null : localStorage.getItem("anra_access_token");
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
  const baseUrl = browserApiBaseUrl();
  let response: Response;
  try { response = await fetch(`${baseUrl}${path}`, { ...init, headers, credentials: "include" }); }
  catch { throw new ApiRequestError(`Unable to reach the API at ${baseUrl}. Ensure Docker Compose is running and port 4000 is available.`); }
  const isAuthRequest = /^\/auth\/(login|signup|refresh)(?:[/?]|$)/.test(path);
  if (response.status === 401 && typeof window !== "undefined" && !isAuthRequest) {
    const currentToken = localStorage.getItem("anra_access_token");
    const nextToken = currentToken && currentToken !== token ? currentToken : await refreshSession(baseUrl, token);
    if (nextToken) {
      headers.set("Authorization", `Bearer ${nextToken}`);
      try { response = await fetch(`${baseUrl}${path}`, { ...init, headers, credentials: "include" }); }
      catch { throw new ApiRequestError(`Unable to reach the API at ${baseUrl}. Ensure Docker Compose is running and port 4000 is available.`); }
    }
  }
  const payload = await response.json().catch(() => null) as T & { message?: string } | null;
  if (!response.ok) throw new ApiRequestError(payload?.message ?? `Request failed (${response.status}).`);
  return payload as T;
}
