import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyAccountPhone } from "../src/whatsapp/meta-signup.js";

afterEach(() => vi.unstubAllGlobals());
describe("Meta account verification", () => {
  it("paginates only on the fixed Graph host and does not follow an untrusted next URL", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ data: [], paging: { cursors: { after: "next-page" }, next: "http://127.0.0.1/private" } }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await verifyAccountPhone("v27.0", "67890", "12345", "test-token")).id).toBe("12345");
    expect(fetchMock.mock.calls.map((call) => new URL(call[0]).hostname)).toEqual(["graph.facebook.com", "graph.facebook.com"]);
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get("after")).toBe("next-page");
  });
});
