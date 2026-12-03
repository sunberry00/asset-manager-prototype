import { describe, expect, it } from "vitest";
import { missingRoles, SOFTWARE_ROLES } from "../roles";

describe("software roles", () => {
  it("lists the policy roles a software asset has no contact for, ignoring case", () => {
    expect(missingRoles({ type: "software" })).toEqual([...SOFTWARE_ROLES]);
    const additionalContacts = [
      { role: "product owner", name: "PO" },
      { role: " Security ", name: "CISO" }
    ];
    expect(missingRoles({ type: "software", additionalContacts })).toEqual(["Architekt", "Entwicklung", "Regulatory"]);
  });

  it("asks no roles of other asset types", () => {
    expect(missingRoles({ type: "service" })).toEqual([]);
  });
});
