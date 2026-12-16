import { describe, expect, it } from "vitest";

const scopeWorkspace = <T extends { workspaceId: string }>(workspaceId: string, records: T[]) => records.filter((record) => record.workspaceId === workspaceId);

describe("tenant scoping", () => {
  it("never returns records belonging to another workspace", () => {
    const workspaceA = "workspace-a";
    const records = [{ workspaceId: workspaceA, id: "a" }, { workspaceId: "workspace-b", id: "b" }];
    expect(scopeWorkspace(workspaceA, records)).toEqual([{ workspaceId: workspaceA, id: "a" }]);
  });
});
