import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AssetNotFoundError, type NewAsset } from "core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MarkdownPersistence, slugify } from "../markdown-persistence";

const contact = { name: "Jane Doe" };

function asset(overrides: Partial<NewAsset>): NewAsset {
  return {
    type: "hardware",
    name: "REDCap Server",
    mainContact: contact,
    responsible: contact,
    supportContact: contact,
    riskAssessment: "Low",
    regulated: false,
    relatedIds: [],
    ...overrides
  };
}

describe("MarkdownPersistence", () => {
  let dataDir: string;
  let persistence: MarkdownPersistence;

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), "assets-"));
    persistence = new MarkdownPersistence(join(dataDir, "assets"));
  });

  afterEach(() => rm(dataDir, { recursive: true, force: true }));

  it("reads back what it wrote, one Markdown file per asset", async () => {
    const created = await persistence.create(asset({ description: "Hosts REDCap." }));

    expect(created.id).toBe("hardware-redcap-server");
    expect(await persistence.load(created.id)).toEqual(created);
    expect(await readFile(join(dataDir, "assets", "hardware-redcap-server.md"), "utf8")).toMatch(
      /^---\nid: hardware-redcap-server\ntype: hardware\nname: REDCap Server\n/
    );
  });

  it("stores relations as references to the stable id of the other asset", async () => {
    const server = await persistence.create(asset({}));
    const redcap = await persistence.create(asset({ type: "software", name: "REDCap", relatedIds: [server.id] }));
    await persistence.update({ ...server, name: "REDCap Server (new)", relatedIds: [redcap.id] });

    const loaded = await persistence.load(redcap.id);
    expect(loaded?.relatedIds).toEqual(["hardware-redcap-server"]);
    expect((await persistence.load(loaded!.relatedIds[0]!))?.name).toBe("REDCap Server (new)");
    expect((await persistence.list()).map((a) => a.id)).toEqual(["hardware-redcap-server", "software-redcap"]);
  });

  it("gives assets with the same type and name distinct ids", async () => {
    await persistence.create(asset({}));
    expect((await persistence.create(asset({}))).id).toBe("hardware-redcap-server-2");
  });

  it("rejects updates of unknown assets and ignores ids that are not file names", async () => {
    await expect(persistence.update({ ...asset({}), id: "hardware-missing" })).rejects.toBeInstanceOf(AssetNotFoundError);
    expect(await persistence.load("../secret")).toBeUndefined();
    expect(await persistence.list()).toEqual([]);
  });
});

describe("slugify", () => {
  it("turns names into lowercase words joined by hyphens", () => {
    expect(slugify("  Ärzte-Portal / v2 ")).toBe("arzte-portal-v2");
    expect(slugify("???")).toBe("asset");
  });
});
