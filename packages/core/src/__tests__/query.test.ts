import { describe, expect, it } from "vitest";
import type { Asset, AssetType } from "../asset";
import type { Persistence } from "../persistence";
import { createQuery } from "../query";

function asset(id: string, type: AssetType, name: string, relatedIds: string[] = []): Asset {
  const contact = { name: `${name} admin` };
  return { id, type, name, mainContact: contact, responsible: contact, supportContact: contact, riskAssessment: "", relatedIds };
}

// Relations are stored on either side on purpose, to check that both directions count.
const assets = [
  asset("vm-prod", "hardware", "VM production"),
  asset("php", "software", "PHP 8.4", ["vm-prod"]),
  asset("php-old", "software", "PHP 8.2"),
  asset("redcap", "software", "REDCap", ["vm-prod"]),
  asset("data-management", "service", "Data management", ["php", "redcap"]),
  asset("export", "procedure", "Study export", ["data-management"]),
  asset("backup", "procedure", "Backup")
];
const persistence: Persistence = {
  create: async () => assets[0]!,
  update: async (asset) => asset,
  load: async () => undefined,
  list: async () => assets
};
const query = createQuery(persistence);
const names = (list: Asset[]) => list.map((asset) => asset.name);

describe("createQuery", () => {
  it("finds assets whose name contains all terms, ignoring case", async () => {
    expect((await query.search("php 8.4")).map((result) => result.match.name)).toEqual(["PHP 8.4"]);
    expect((await query.search("PHP")).map((result) => result.match.name)).toEqual(["PHP 8.4", "PHP 8.2"]);
    expect(await query.search("  ")).toEqual([]);
  });

  it("follows relations up to the affected services and procedures", async () => {
    const [result] = await query.search("PHP 8.4");
    expect(names(result!.affected)).toEqual(["Data management", "Study export"]);
  });

  it("follows relations upwards only, never down to lower levels", async () => {
    const [result] = await query.search("VM production");
    expect(names(result!.affected)).toEqual(["PHP 8.4", "REDCap", "Data management", "Study export"]);
    const [service] = await query.search("Data management");
    expect(names(service!.affected)).toEqual(["Study export"]);
  });

  it("leaves out decommissioned assets and what depends only through them, but still finds them", async () => {
    const retired = assets.map((asset) => (asset.id === "data-management" ? { ...asset, lifecycle: "decommissioned" as const } : asset));
    const search = createQuery({ ...persistence, list: async () => retired }).search;
    const [result] = await search("PHP 8.4");
    expect(names(result!.affected)).toEqual([]);
    expect(names((await search("Data management")).map((found) => found.match))).toEqual(["Data management"]);
  });
});
