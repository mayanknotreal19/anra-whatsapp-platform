import { describe, expect, it } from "vitest";
import { toolCallSchema } from "../src/ai/tools.js";
describe("AI tool calls", () => { it("accepts declared tools and rejects undeclared calls", () => { expect(toolCallSchema.parse({ name: "tag_contact", arguments: { tag: "hot-lead" } }).name).toBe("tag_contact"); expect(() => toolCallSchema.parse({ name: "delete_contact", arguments: {} })).toThrow(); }); });
