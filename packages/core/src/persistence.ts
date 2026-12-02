import type { Asset, AssetId, NewAsset } from "./asset";

export class AssetNotFoundError extends Error {
  constructor(readonly id: AssetId) {
    super(`Asset not found: ${id}`);
    this.name = "AssetNotFoundError";
  }
}

/**
 * Stores and loads assets independent of the storage format.
 * Import and Query depend only on this interface, so the storage can change without touching them.
 */
export interface Persistence {
  /** Stores a new asset and returns it with the id the storage assigned. */
  create(asset: NewAsset): Promise<Asset>;
  /** Replaces a stored asset. Rejects with AssetNotFoundError if its id is unknown. */
  update(asset: Asset): Promise<Asset>;
  /** Returns the asset, or undefined if the id is unknown. */
  load(id: AssetId): Promise<Asset | undefined>;
  list(): Promise<Asset[]>;
}
