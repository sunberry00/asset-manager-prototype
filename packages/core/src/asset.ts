import type { CriticalityTier } from "./criticality";
import type { LifecyclePhase } from "./lifecycle";
import type { OperatingConcept } from "./operating-concept";
import type { ProtectionRequirement } from "./protection";
import type { RegulatoryAssessment } from "./regulatory";

/** Asset types, ordered by level: each level relates only to its direct neighbours. */
export const ASSET_TYPES = ["hardware", "software", "service", "procedure"] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

export type AssetId = string;

export interface Contact {
  name: string;
  email?: string;
}

/** A contact beyond the three required roles, for example the data protection officer. */
export interface RoleContact extends Contact {
  role: string;
}

export interface Asset {
  id: AssetId;
  type: AssetType;
  name: string;
  description?: string;
  /** Where the asset runs or stands, for example a server room, a data centre or a cloud region. */
  location?: string;
  mainContact: Contact;
  /** Person with overall responsibility for the asset. */
  responsible: Contact;
  supportContact: Contact;
  /** Optional further contacts, each with its role. */
  additionalContacts?: RoleContact[];
  riskAssessment: string;
  /** Importance for operation, research or patient care. Missing counts as Tier 1. */
  criticality?: CriticalityTier;
  /** Phase in the lifecycle. Missing counts as in operation. */
  lifecycle?: LifecyclePhase;
  /** ISO date (YYYY-MM-DD) of the last review. The policy requires one at least once a year. */
  lastReviewed?: string;
  /** Backup and disaster recovery, required for business-critical software. */
  operatingConcept?: OperatingConcept;
  /** Protection requirement per protection goal. Goals that are missing count as the highest class. */
  protection?: ProtectionRequirement;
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
