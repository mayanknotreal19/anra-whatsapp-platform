import { describe, expect, it } from "vitest";
import { selectRelevantChunks } from "../src/ai/service.js";

describe("knowledge selection", () => {
  const chunks = ["Opening hours", "Delivery details", "Return policy", "Our team", "Wedding cake pricing", "Custom cake delivery"].map((content) => ({ content }));
  it("ranks relevant chunks beyond the first four by matching terms", () => {
    expect(selectRelevantChunks(chunks, "What is your CAKE pricing?").map((chunk) => chunk.content)).toEqual(["Wedding cake pricing", "Custom cake delivery"]);
  });
  it("falls back to the first four for unmatched or generic questions", () => {
    expect(selectRelevantChunks(chunks, "What can you tell me?")).toEqual(chunks.slice(0, 4));
    expect(selectRelevantChunks(chunks, "unmatched term")).toEqual(chunks.slice(0, 4));
  });
  it("preserves order for ties and returns at most four", () => {
    const matching = Array.from({ length: 6 }, (_, index) => ({ content: `mango ${index}` }));
    expect(selectRelevantChunks(matching, "mango")).toEqual(matching.slice(0, 4));
  });
});
