import { describe, expect, it } from "vitest";
import { signUpSchema } from "@anra/shared";

describe("authentication input validation", () => {
  it("requires a secure password when creating a workspace", () => {
    expect(() => signUpSchema.parse({ email: "owner@example.com", name: "Owner", workspaceName: "Acme", password: "too-short" })).toThrow();
  });
});
