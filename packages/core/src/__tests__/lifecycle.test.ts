import { describe, expect, it } from "vitest";
import { isDecommissioned, lifecycleOf, validateLifecycle } from "../lifecycle";

describe("lifecycle", () => {
  it("counts an asset without a phase as in operation", () => {
    expect(lifecycleOf({}).label).toBe("Betrieb");
    expect(lifecycleOf({ lifecycle: "maintenance" }).label).toBe("Wartung");
    expect(isDecommissioned({})).toBe(false);
    expect(isDecommissioned({ lifecycle: "decommissioned" })).toBe(true);
  });

  it("accepts the phases of the policy only", () => {
    expect(validateLifecycle(undefined)).toBeUndefined();
    expect(validateLifecycle("planning")).toBeUndefined();
    expect(validateLifecycle("retired")).toBe("Unknown lifecycle phase: retired");
  });
});
