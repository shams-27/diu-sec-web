import { describe, expect, it } from "vitest";
import { studentIdSchema } from "@diu-sec/contracts";

describe("shared contracts", () => {
  it("reuses the single student ID validator", () => {
    expect(studentIdSchema.safeParse("221-35-123").success).toBe(true);
    expect(studentIdSchema.safeParse("221-36-123").success).toBe(false);
  });
});
