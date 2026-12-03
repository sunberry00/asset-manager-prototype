/** Lifecycle phases of the IMI policy, in their order. */
export const LIFECYCLE_PHASES = [
  { value: "planning", label: "Planung" },
  { value: "procurement", label: "Beschaffung/Entwicklung" },
  { value: "operation", label: "Betrieb" },
  { value: "maintenance", label: "Wartung" },
  { value: "decommissioned", label: "Außerbetriebnahme" }
] as const;

export type LifecyclePhase = (typeof LIFECYCLE_PHASES)[number]["value"];

/** The phase of an asset. Assets entered before the lifecycle existed are in operation. */
export function lifecycleOf(asset: { lifecycle?: string }): (typeof LIFECYCLE_PHASES)[number] {
  return LIFECYCLE_PHASES.find((phase) => phase.value === asset.lifecycle) ?? LIFECYCLE_PHASES[2];
}

/** A decommissioned asset is no longer affected by anything, and nothing is affected through it. */
export function isDecommissioned(asset: { lifecycle?: string }): boolean {
  return asset.lifecycle === "decommissioned";
}

/** An error for a phase that is not one of the policy, otherwise undefined. */
export function validateLifecycle(lifecycle: string | undefined): string | undefined {
  if (lifecycle === undefined || LIFECYCLE_PHASES.some((phase) => phase.value === lifecycle)) return undefined;
  return `Unknown lifecycle phase: ${lifecycle}`;
}
