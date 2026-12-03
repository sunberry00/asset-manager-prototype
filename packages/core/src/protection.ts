import type { RegulatoryLevel } from "./regulatory";

/** Protection classes of the IMI policy, ordered from the lowest to the highest requirement. */
export const PROTECTION_CLASSES = [
  { value: "normal", label: "normal", risk: "low" },
  { value: "high", label: "hoch", risk: "elevated" },
  { value: "very-high", label: "sehr hoch", risk: "high" }
] as const satisfies readonly RegulatoryLevel[];

export type ProtectionClass = (typeof PROTECTION_CLASSES)[number]["value"];

export interface ProtectionGoal {
  key: string;
  label: string;
  /** An optional goal is only assessed when it applies, and has no default class. */
  optional?: boolean;
}

/** Protection goals of the IMI policy. Authenticity is assessed only where it applies. */
export const PROTECTION_GOALS = [
  { key: "confidentiality", label: "Vertraulichkeit" },
  { key: "integrity", label: "Integrität" },
  { key: "availability", label: "Verfügbarkeit" },
  { key: "authenticity", label: "Authentizität", optional: true }
] as const satisfies readonly ProtectionGoal[];

export type ProtectionGoalKey = (typeof PROTECTION_GOALS)[number]["key"];

export interface ProtectionEntry {
  /** Missing means the highest class for a required goal, and not assessed for an optional one. */
  level?: ProtectionClass;
  comment?: string;
}

/** The protection requirement (Schutzbedarf) of an asset, per protection goal. */
export type ProtectionRequirement = Partial<Record<ProtectionGoalKey, ProtectionEntry>>;

const HIGHEST = PROTECTION_CLASSES.at(-1)!;

const classOf = (value: string | undefined) => PROTECTION_CLASSES.find((candidate) => candidate.value === value);

/** The class of a goal: the highest one until someone justifies a lower one, none for an optional goal not assessed. */
export function protectionClassOf(goal: ProtectionGoal, requirement: ProtectionRequirement | undefined): RegulatoryLevel | undefined {
  const value = requirement?.[goal.key as ProtectionGoalKey]?.level;
  return classOf(value) ?? (goal.optional ? undefined : HIGHEST);
}

/** The overall protection requirement: the highest class of all goals (maximum principle). */
export function overallProtection(requirement: ProtectionRequirement | undefined): RegulatoryLevel {
  const indices = (PROTECTION_GOALS as readonly ProtectionGoal[])
    .map((goal) => protectionClassOf(goal, requirement))
    .filter((level) => level !== undefined)
    .map((level) => PROTECTION_CLASSES.findIndex((candidate) => candidate.value === level.value));
  return PROTECTION_CLASSES[Math.max(...indices)]!;
}

/** Checks every goal: a known class and a comment whenever the class is below the highest one. */
export function validateProtection(requirement: ProtectionRequirement | undefined): Partial<Record<ProtectionGoalKey, string>> {
  const errors: Partial<Record<ProtectionGoalKey, string>> = {};
  for (const goal of PROTECTION_GOALS as readonly ProtectionGoal[]) {
    const key = goal.key as ProtectionGoalKey;
    const entry = requirement?.[key];
    // A cleared select may send null: an optional goal is then not assessed, a required one is at its default.
    if (entry?.level == null) continue;
    if (!classOf(entry.level)) errors[key] = `Unknown protection class for ${goal.label}: ${entry.level}`;
    else if (entry.level !== HIGHEST.value && !entry.comment?.trim()) {
      errors[key] = `A comment is required when ${goal.label} is below ${HIGHEST.label}`;
    }
  }
  return errors;
}
