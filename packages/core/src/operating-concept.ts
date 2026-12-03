import type { Asset } from "./asset";
import { criticalityOf } from "./criticality";

/** How an asset is backed up and recovered after a disaster. */
export interface OperatingConcept {
  backup?: string;
  disasterRecovery?: string;
  /** Link to the full operating concept, for example a Confluence page. */
  link?: string;
}

/** The policy requires an operating concept for business-critical software assets, that is software in Tier 1. */
export function requiresOperatingConcept(asset: Pick<Asset, "type" | "criticality">): boolean {
  return asset.type === "software" && criticalityOf(asset).value === "tier-1";
}

/** Errors for a missing backup or disaster recovery where they are required, and for a link that is no web address. */
export function validateOperatingConcept(
  asset: Pick<Asset, "type" | "criticality" | "operatingConcept">
): Partial<Record<"backup" | "disasterRecovery" | "operatingConceptLink", string>> {
  const errors: Partial<Record<"backup" | "disasterRecovery" | "operatingConceptLink", string>> = {};
  const { backup, disasterRecovery, link } = asset.operatingConcept ?? {};
  if (requiresOperatingConcept(asset)) {
    if (!backup?.trim()) errors.backup = "Backup is required for business-critical software";
    if (!disasterRecovery?.trim()) errors.disasterRecovery = "Disaster recovery is required for business-critical software";
  }
  if (link?.trim() && !/^https?:\/\/\S+$/.test(link.trim())) errors.operatingConceptLink = "Link must start with http:// or https://";
  return errors;
}
