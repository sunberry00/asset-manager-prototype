import { describe, expect, it } from "vitest";
import { validateAsset } from "../import";
import { overallProtection, PROTECTION_GOALS, protectionClassOf, validateProtection, type ProtectionGoal } from "../protection";

const goal = (key: string) => PROTECTION_GOALS.find((candidate) => candidate.key === key)! as ProtectionGoal;

describe("protection requirement", () => {
  it("starts required goals at the highest class and leaves authenticity unassessed", () => {
    expect(protectionClassOf(goal("confidentiality"), undefined)?.label).toBe("sehr hoch");
    expect(protectionClassOf(goal("availability"), { availability: { level: "normal" } })?.label).toBe("normal");
    expect(protectionClassOf(goal("authenticity"), undefined)).toBeUndefined();
  });

  it("takes the highest class of all goals as the overall requirement", () => {
    expect(overallProtection(undefined).label).toBe("sehr hoch");
    const lowered = { confidentiality: { level: "normal" }, integrity: { level: "normal" }, availability: { level: "high" } } as const;
    expect(overallProtection(lowered).label).toBe("hoch");
    expect(overallProtection({ ...lowered, availability: { level: "normal" } }).label).toBe("normal");
    expect(overallProtection({ ...lowered, authenticity: { level: "very-high" } }).label).toBe("sehr hoch");
  });

  it("requires a comment below the highest class", () => {
    expect(validateProtection(undefined)).toEqual({});
    expect(validateProtection({ integrity: { level: "very-high" }, authenticity: { comment: "" } })).toEqual({});
    expect(validateProtection({ availability: { level: "high", comment: " " } })).toEqual({
      availability: "A comment is required when Verfügbarkeit is below sehr hoch"
    });
    expect(validateProtection({ availability: { level: "high", comment: "Studies can wait a day" } })).toEqual({});
  });

  it("rejects unknown classes and accepts a cleared one", () => {
    expect(validateProtection({ confidentiality: { level: "extreme" as never } })).toEqual({
      confidentiality: "Unknown protection class for Vertraulichkeit: extreme"
    });
    expect(validateProtection({ authenticity: { level: null as never } })).toEqual({});
  });

  it("is part of the asset validation", () => {
    const contact = { name: "Admin" };
    const asset = {
      type: "software" as const,
      criticality: "tier-2" as const,
      name: "PHP",
      mainContact: contact,
      responsible: contact,
      supportContact: contact,
      riskAssessment: "Low",
      relatedIds: []
    };
    expect(validateAsset({ ...asset, protection: { confidentiality: { level: "normal" } } }, [])).toEqual({
      protection: { confidentiality: "A comment is required when Vertraulichkeit is below sehr hoch" }
    });
  });
});
