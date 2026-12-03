import type { Asset } from "core";
import { describe, expect, it } from "vitest";
import { fromMarkdown, toMarkdown } from "../markdown";

const server: Asset = {
  id: "hardware-redcap-server",
  type: "hardware",
  name: "REDCap Server",
  description: "Virtual machine that hosts **REDCap**.",
  mainContact: { name: "Jane Doe", email: "jane.doe@example.org" },
  responsible: { name: "John Roe" },
  supportContact: { name: "IT Helpdesk", email: "helpdesk@example.org" },
  riskAssessment: "Outage stops data entry for running studies.",
  relatedIds: []
};

describe("toMarkdown and fromMarkdown", () => {
  it("keep attributes in the frontmatter and the description in the body", () => {
    const markdown = toMarkdown(server);
    expect(markdown).toMatch(/^---\nid: hardware-redcap-server\n/);
    expect(markdown).toContain("\n---\n\nVirtual machine that hosts **REDCap**.\n");
    expect(fromMarkdown(markdown)).toEqual(server);
  });

  it("round-trip an asset without description", () => {
    const { description: _, ...withoutDescription } = server;
    expect(fromMarkdown(toMarkdown(withoutDescription))).toEqual(withoutDescription);
  });

  it("round-trip the regulatory assessment", () => {
    const assessed: Asset = {
      ...server,
      regulatory: {
        dataProtection: { level: "pseudonymous", comment: "Study IDs only" },
        contracts: { choices: ["Werkvertrag"], comment: "Hosting by the university IT" }
      }
    };
    const markdown = toMarkdown(assessed);
    expect(markdown).toContain("regulatory:\n  dataProtection:\n    level: pseudonymous\n");
    expect(fromMarkdown(markdown)).toEqual(assessed);
  });

  it("round-trip the assessments, location and review date", () => {
    const assessed: Asset = {
      ...server,
      protection: { availability: { level: "high", comment: "Studies can wait a day" }, authenticity: { comment: "" } },
      criticality: "tier-2",
      lifecycle: "maintenance",
      location: "Data centre, room 2",
      lastReviewed: "2026-12-03"
    };
    expect(fromMarkdown(toMarkdown(assessed))).toEqual(assessed);
  });

  it("drop the regulated flag of older files", () => {
    expect(fromMarkdown(toMarkdown({ ...server, regulated: true } as Asset))).toEqual(server);
  });

  it("reject Markdown without valid frontmatter", () => {
    expect(() => fromMarkdown("# Just a heading")).toThrow("no frontmatter");
    expect(() => fromMarkdown("---\nid: x\ntype: car\nname: Car\n---\n")).toThrow("known type");
  });
});
