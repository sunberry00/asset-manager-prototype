import { ASSET_TYPES, type Asset } from "./asset";
import { isDecommissioned } from "./lifecycle";
import type { Persistence } from "./persistence";

export interface QueryResult {
  /** Asset whose name contains all search terms. */
  match: Asset;
  /** Assets on higher levels that depend on the match through relations, ordered by level and name. Decommissioned ones are left out. */
  affected: Asset[];
}

/** Searches assets and follows their relations to find whom to inform. */
export interface Query {
  search(text: string): Promise<QueryResult[]>;
}

const level = (asset: Asset) => ASSET_TYPES.indexOf(asset.type);

/** Query over a full in-memory scan of all assets, enough for the prototype. */
export function createQuery(persistence: Persistence): Query {
  return {
    async search(text) {
      const terms = text.toLowerCase().split(/\s+/).filter(Boolean);
      if (!terms.length) return [];
      const assets = await persistence.list();
      const byId = new Map(assets.map((asset) => [asset.id, asset]));
      // Relations are n:m and may be stored on either side, so index them in both directions.
      const neighbours = new Map<string, Set<Asset>>(assets.map((asset) => [asset.id, new Set()]));
      for (const asset of assets) {
        for (const other of asset.relatedIds.map((id) => byId.get(id)).filter((other) => other !== undefined)) {
          neighbours.get(asset.id)!.add(other);
          neighbours.get(other.id)!.add(asset);
        }
      }
      return assets
        .filter((asset) => terms.every((term) => asset.name.toLowerCase().includes(term)))
        .map((match) => ({ match, affected: dependents(match, neighbours) }));
    }
  };
}

/** Walks the relations upwards only, for example from software to services and on to procedures, but not through decommissioned assets. */
function dependents(start: Asset, neighbours: Map<string, Set<Asset>>): Asset[] {
  const found = new Map<string, Asset>();
  const queue = [start];
  for (let asset = queue.shift(); asset; asset = queue.shift()) {
    for (const other of neighbours.get(asset.id) ?? []) {
      if (level(other) > level(asset) && !isDecommissioned(other) && !found.has(other.id)) {
        found.set(other.id, other);
        queue.push(other);
      }
    }
  }
  return [...found.values()].sort((a, b) => level(a) - level(b) || a.name.localeCompare(b.name));
}
