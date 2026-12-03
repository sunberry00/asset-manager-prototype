import { describe, expect, it } from "vitest";
import type { Asset, NewAsset } from "../asset";
import { createImport, validateAsset, ValidationError } from "../import";
import type { Persistence } from "../persistence";

const contact = { name: "Server admin" };
const base: NewAsset = {
  type: "software",
  name: "PHP 8.4",
  mainContact: contact,
  responsible: contact,
  supportContact: contact,
  riskAssessment: "Medium",
  operatingConcept: { backup: "Nightly snapshot", disasterRecovery: "Restore the snapshot" },
  relatedIds: []
};
const vm: Asset = { ...base, id: "hardware-vm", type: "hardware", name: "VM" };
const procedure: Asset = { ...base, id: "procedure-export", type: "procedure", name: "Export" };

function memoryPersistence(assets: Asset[]): Persistence {
  return {
    create: async (asset) => ({ ...asset, id: "new" }),
    update: async (asset) => asset,
    load: async (id) => assets.find((asset) => asset.id === id),
    list: async () => assets
  };
}

describe("validateAsset", () => {
  it("accepts a complete asset related to a neighbouring level", () => {
    expect(validateAsset({ ...base, relatedIds: [vm.id] }, [vm])).toEqual({});
  });

  it("reports empty required fields", () => {
    const errors = validateAsset({ ...base, name: " ", mainContact: { name: "" }, riskAssessment: "" }, []);
    expect(Object.keys(errors)).toEqual(["name", "mainContact", "riskAssessment"]);
  });

  it("requires a role and a name for every further contact", () => {
    const additionalContacts = [
      { role: "Data protection officer", name: "DPO" },
      { role: "", name: "Vendor", email: "support@vendor.example" }
    ];
    expect(validateAsset({ ...base, additionalContacts }, [])).toEqual({ additionalContacts: "Further contact 2 needs a role and a name" });
    expect(validateAsset({ ...base, additionalContacts: additionalContacts.slice(0, 1) }, [])).toEqual({});
  });

  it("rejects relations to unknown assets, distant levels and itself", () => {
    const errors = validateAsset({ ...base, id: "software-php", relatedIds: ["missing", procedure.id, "software-php"] }, [procedure]);
    expect(errors.relatedIds).toContain("missing, procedure-export, software-php");
  });
});

describe("createImport", () => {
  it("saves valid assets through Persistence", async () => {
    const importer = createImport(memoryPersistence([vm]));
    expect((await importer.create({ ...base, relatedIds: [vm.id] })).id).toBe("new");
    expect((await importer.update({ ...base, id: "software-php" })).name).toBe("PHP 8.4");
  });

  it("rejects invalid assets with all errors", async () => {
    const importer = createImport(memoryPersistence([]));
    const error = await importer.create({ ...base, name: "" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).errors).toEqual({ name: "Name is required" });
  });
});
