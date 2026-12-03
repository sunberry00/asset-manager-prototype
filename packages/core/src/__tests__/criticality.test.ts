import { describe, expect, it } from "vitest";
import { criticalityOf, validateCriticality } from "../criticality";

describe("criticality", () => {
  it("counts an asset without a tier as Tier 1", () => {
    expect(criticalityOf({}).value).toBe("tier-1");
    expect(criticalityOf({ criticality: "tier-3" }).label).toBe("Tier 3");
  });

  it("accepts the tiers of the policy only", () => {
    expect(validateCriticality(undefined)).toBeUndefined();
    expect(validateCriticality("tier-2")).toBeUndefined();
    expect(validateCriticality("tier-0")).toBe("Unknown criticality tier: tier-0");
  });
});
