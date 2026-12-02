import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ASSET_TYPES, createQuery, validateAsset } from "core";
import { MarkdownPersistence } from "markdown-persistence";
import { SEED, seedIfEmpty } from "../seed";

let dir: string;
let persistence: MarkdownPersistence;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "seed-"));
  persistence = new MarkdownPersistence(dir);
});

afterEach(() => rm(dir, { recursive: true, force: true }));

describe("seedIfEmpty", () => {
  it("loads valid assets on all four levels into an empty directory only", async () => {
    expect(await seedIfEmpty(persistence)).toBe(SEED.length);
    expect(await seedIfEmpty(persistence)).toBe(0);

    const assets = await persistence.list();
    expect(new Set(assets.map((asset) => asset.type))).toEqual(new Set(ASSET_TYPES));
    for (const asset of assets) expect(validateAsset(asset, assets)).toEqual({});
  });

  it("answers whom to inform about a vulnerability in PHP 8.4", async () => {
    await seedIfEmpty(persistence);
    const [result] = await createQuery(persistence).search("PHP 8.4");
    expect(result!.affected.map((asset) => asset.name)).toEqual([
      "Data management",
      "Backup and restore of study data",
      "Data export for analysis",
      "Study data capture"
    ]);
  });
});
