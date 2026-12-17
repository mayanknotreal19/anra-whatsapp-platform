import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ values: new Map<string, string>(), set: vi.fn(), eval: vi.fn() }));
vi.mock("ioredis", () => ({ Redis: class {
  on() { return this; }
  set = fake.set;
  eval = fake.eval;
  disconnect() {}
} }));
import { closeSignupStateStore, consumeSignupState, issueSignupState } from "../src/whatsapp/signup-state.js";

beforeEach(() => {
  closeSignupStateStore(); fake.values.clear(); fake.set.mockReset(); fake.eval.mockReset();
  fake.set.mockImplementation(async (key: string, value: string) => { fake.values.set(key, value); return "OK"; });
  fake.eval.mockImplementation(async (_script: string, _keys: number, key: string, value: string) => { if (fake.values.get(key) !== value) return 0; fake.values.delete(key); return 1; });
});

describe("guided setup state", () => {
  it("stores a hashed, expiring state and consumes it only once for the original user and workspace", async () => {
    const owner = { userId: "user-a", workspaceId: "workspace-a", mode: "live" as const };
    const state = await issueSignupState("redis://localhost:1", owner);
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(fake.set).toHaveBeenCalledWith(expect.not.stringContaining(state), JSON.stringify(owner), "EX", 600, "NX");
    expect(await consumeSignupState("redis://localhost:1", state, { ...owner, workspaceId: "workspace-b" })).toBe(false);
    expect(await consumeSignupState("redis://localhost:1", state, { ...owner, userId: "user-b" })).toBe(false);
    expect(await consumeSignupState("redis://localhost:1", state, owner)).toBe(true);
    expect(await consumeSignupState("redis://localhost:1", state, owner)).toBe(false);
  });
});
