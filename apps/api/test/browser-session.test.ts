import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "../../web/app/lib/api.js";

afterEach(() => vi.unstubAllGlobals());
describe("browser access token refresh", () => {
  it("deduplicates simultaneous refreshes and retries both requests with the new token", async () => {
    const storage = new Map<string, string>([["anra_access_token", "expired"]]);
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000", hostname: "localhost" } });
    vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) });
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).endsWith("/auth/refresh")) return new Response(JSON.stringify({ accessToken: "renewed" }), { status: 200 });
      return new Headers(init?.headers).get("Authorization") === "Bearer renewed" ? new Response(JSON.stringify({ ok: true }), { status: 200 }) : new Response("{}", { status: 401 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const values = await Promise.all([apiFetch<{ ok: boolean }>("/contacts"), apiFetch<{ ok: boolean }>("/flows")]);
    expect(values).toEqual([{ ok: true }, { ok: true }]);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/auth/refresh"))).toHaveLength(1);
    expect(storage.get("anra_access_token")).toBe("renewed");
  });
  it("clears a failed session without retrying login", async () => {
    const storage = new Map<string, string>([["anra_access_token", "expired"]]);
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000", hostname: "localhost" } });
    vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) });
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiFetch("/contacts")).rejects.toThrow("Unauthorized");
    expect(storage.has("anra_access_token")).toBe(false);
    await expect(apiFetch("/auth/login", { method: "POST" })).rejects.toThrow("Unauthorized");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
