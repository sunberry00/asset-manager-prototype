import { describe, expect, it } from "vitest";
import { validateAsset } from "../import";
import { defaultLevel, levelOf, REGULATORY_AREAS, validateRegulatory, type RegulatoryArea } from "../regulatory";

const area = (key: string) => REGULATORY_AREAS.find((candidate) => candidate.key === key)! as RegulatoryArea;

describe("regulatory assessment", () => {
  it("starts every area with levels at its highest risk", () => {
    for (const candidate of REGULATORY_AREAS as readonly RegulatoryArea[]) {
      if (candidate.levels.length) expect(defaultLevel(candidate)?.risk).toBe("high");
    }
    expect(levelOf(area("dataProtection"), undefined)?.label).toBe("Art. 9 Daten");
    expect(levelOf(area("dataProtection"), { dataProtection: { level: "anonymous" } })?.label).toBe("Anonyme Daten");
  });

  it("accepts no assessment and the defaults without a comment", () => {
    expect(validateRegulatory(undefined)).toEqual({});
    expect(validateRegulatory({ security: { level: "kritis-software" }, mdr: { comment: "" } })).toEqual({});
  });

  it("requires a comment when a level differs from the default", () => {
    expect(validateRegulatory({ dataProtection: { level: "anonymous", comment: " " } })).toEqual({
      dataProtection: "A comment is required when Datenschutz differs from Art. 9 Daten"
    });
    expect(validateRegulatory({ dataProtection: { level: "anonymous", comment: "Only aggregated counts" } })).toEqual({});
  });

  it("rejects unknown levels and choices", () => {
    expect(Object.keys(validateRegulatory({ gcp: { level: "fda" }, contracts: { choices: ["Kaufvertrag"] } }))).toEqual(["gcp", "contracts"]);
    expect(validateRegulatory({ contracts: { choices: ["Werkvertrag"] } })).toEqual({});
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
    expect(validateAsset({ ...asset, regulatory: { aiAct: { level: "no-ai" } } }, [])).toEqual({
      regulatory: { aiAct: "A comment is required when AI-Act differs from KI - hohes Risiko" }
    });
  });
});
