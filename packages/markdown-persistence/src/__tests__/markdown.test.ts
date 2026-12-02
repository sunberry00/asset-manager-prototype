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
  regulated: false,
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

  it("reject Markdown without valid frontmatter", () => {
    expect(() => fromMarkdown("# Just a heading")).toThrow("no frontmatter");
    expect(() => fromMarkdown("---\nid: x\ntype: car\nname: Car\n---\n")).toThrow("known type");
  });
});
