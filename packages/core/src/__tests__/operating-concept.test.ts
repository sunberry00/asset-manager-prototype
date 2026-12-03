import { describe, expect, it } from "vitest";
import { requiresOperatingConcept, validateOperatingConcept } from "../operating-concept";

describe("operating concept", () => {
  it("is required for software in Tier 1 only, the default tier", () => {
    expect(requiresOperatingConcept({ type: "software" })).toBe(true);
    expect(requiresOperatingConcept({ type: "software", criticality: "tier-2" })).toBe(false);
    expect(requiresOperatingConcept({ type: "service" })).toBe(false);
  });

  it("needs backup and disaster recovery where it is required", () => {
    expect(validateOperatingConcept({ type: "software", operatingConcept: { backup: " " } })).toEqual({
      backup: "Backup is required for business-critical software",
      disasterRecovery: "Disaster recovery is required for business-critical software"
    });
    expect(
      validateOperatingConcept({ type: "software", operatingConcept: { backup: "Nightly dump", disasterRecovery: "Restore on the test VM" } })
    ).toEqual({});
    expect(validateOperatingConcept({ type: "hardware" })).toEqual({});
  });

  it("accepts web links only", () => {
    expect(validateOperatingConcept({ type: "hardware", operatingConcept: { link: "https://wiki.example.org/atlas" } })).toEqual({});
    expect(validateOperatingConcept({ type: "hardware", operatingConcept: { link: "javascript:alert(1)" } })).toEqual({
      operatingConceptLink: "Link must start with http:// or https://"
    });
  });
});
