import type { RegulatoryAssessment } from "./regulatory";

/** Asset types, ordered by level: each level relates only to its direct neighbours. */
export const ASSET_TYPES = ["hardware", "software", "service", "procedure"] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

export type AssetId = string;

export interface Contact {
  name: string;
  email?: string;
}

export interface Asset {
  id: AssetId;
  type: AssetType;
  name: string;
  description?: string;
  mainContact: Contact;
  /** Person with overall responsibility for the asset. */
  responsible: Contact;
  supportContact: Contact;
  riskAssessment: string;
  regulated: boolean;
  /** Assessment per regulatory area. Areas that are missing count as the highest risk. */
  regulatory?: RegulatoryAssessment;
  /** n:m relations to assets of a neighbouring level, for example software to hardware. */
  relatedIds: AssetId[];
}

/** An asset before persistence has assigned its id. */
export type NewAsset = Omit<Asset, "id">;

/** Whether assets of the two types may relate, that is whether their levels are adjacent. */
export function areNeighbouringTypes(a: AssetType, b: AssetType): boolean {
  return Math.abs(ASSET_TYPES.indexOf(a) - ASSET_TYPES.indexOf(b)) === 1;
}
