import type { RegulatoryLevel } from "./regulatory";

/** Criticality tiers of the IMI policy, ordered from the lowest to the highest. The last one is the default. */
export const CRITICALITY_TIERS = [
  { value: "tier-3", label: "Tier 3", risk: "low" },
  { value: "tier-2", label: "Tier 2", risk: "elevated" },
  { value: "tier-1", label: "Tier 1 - geschäftskritisch", risk: "high" }
] as const satisfies readonly RegulatoryLevel[];

export type CriticalityTier = (typeof CRITICALITY_TIERS)[number]["value"];

/** The tier of an asset: Tier 1 until someone assigns a lower one, so an unassessed asset never looks harmless. */
export function criticalityOf(asset: { criticality?: string }): RegulatoryLevel {
  return CRITICALITY_TIERS.find((tier) => tier.value === asset.criticality) ?? CRITICALITY_TIERS.at(-1)!;
}

/** An error for a tier that is not one of the policy, otherwise undefined. */
export function validateCriticality(criticality: string | undefined): string | undefined {
  if (criticality === undefined || CRITICALITY_TIERS.some((tier) => tier.value === criticality)) return undefined;
  return `Unknown criticality tier: ${criticality}`;
}
