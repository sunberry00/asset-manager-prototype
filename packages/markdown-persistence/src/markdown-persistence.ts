import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AssetNotFoundError, type Asset, type AssetId, type NewAsset, type Persistence } from "core";
import { fromMarkdown, toMarkdown } from "./markdown";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Turns a name into lowercase words joined by hyphens, for example "REDCap Server" into "redcap-server". */
export function slugify(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "asset"
  );
}

/**
 * First iteration of Persistence: each asset is one Markdown file <id>.md in the data directory.
 * The id is derived from type and name on create and stays stable when the asset is renamed.
 */
export class MarkdownPersistence implements Persistence {
  constructor(private readonly dataDir: string) {}

  async create(asset: NewAsset): Promise<Asset> {
    await mkdir(this.dataDir, { recursive: true });
    const base = `${asset.type}-${slugify(asset.name)}`;
    let id = base;
    for (let n = 2; await this.load(id); n++) {
      id = `${base}-${n}`;
    }
    const created = { ...asset, id };
    await this.write(created);
    return created;
  }

  async update(asset: Asset): Promise<Asset> {
    if (!(await this.load(asset.id))) {
      throw new AssetNotFoundError(asset.id);
    }
    await this.write(asset);
    return asset;
  }

  async load(id: AssetId): Promise<Asset | undefined> {
    if (!ID_PATTERN.test(id)) {
      return undefined;
    }
    try {
      return fromMarkdown(await readFile(this.path(id), "utf8"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return undefined;
      }
      throw error;
    }
  }

  async list(): Promise<Asset[]> {
    let files: string[];
    try {
      files = await readdir(this.dataDir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return [];
      }
      throw error;
    }
    const ids = files.filter((file) => file.endsWith(".md")).map((file) => file.slice(0, -3));
    const assets = await Promise.all(ids.sort().map((id) => this.load(id)));
    return assets.filter((asset): asset is Asset => asset !== undefined);
  }

  private path(id: AssetId): string {
    return join(this.dataDir, `${id}.md`);
  }

  /** Writes to a temporary file first, so a crash never leaves a half-written asset. */
  private async write(asset: Asset): Promise<void> {
    const path = this.path(asset.id);
    await writeFile(`${path}.tmp`, toMarkdown(asset), "utf8");
    await rename(`${path}.tmp`, path);
  }
}
