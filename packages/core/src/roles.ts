import type { Asset } from "./asset";

/**
 * Roles the IMI policy requires for software assets. Owner and Support are the required contacts
 * "Overall responsible" and "Support contact", the others are further contacts with these roles.
 */
export const SOFTWARE_ROLES = ["Product Owner", "Architekt", "Entwicklung", "Security", "Regulatory"] as const;

/** The roles of the policy that a software asset has no further contact for yet. Other asset types need none. */
export function missingRoles(asset: Pick<Asset, "type" | "additionalContacts">): string[] {
  if (asset.type !== "software") return [];
  const present = new Set((asset.additionalContacts ?? []).map((contact) => contact.role.trim().toLowerCase()));
  return SOFTWARE_ROLES.filter((role) => !present.has(role.toLowerCase()));
}
