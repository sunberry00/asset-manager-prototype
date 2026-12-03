import { areNeighbouringTypes, type Asset, type NewAsset } from "./asset";
import { validateCriticality } from "./criticality";
import { validateLifecycle } from "./lifecycle";
import { validateOperatingConcept } from "./operating-concept";
import type { Persistence } from "./persistence";
import { validateProtection, type ProtectionGoalKey } from "./protection";
import { validateRegulatory, type RegulatoryKey } from "./regulatory";
import { validateReview } from "./review";

export type ValidationErrors = Partial<
  Record<
    | "name"
    | "mainContact"
    | "responsible"
    | "supportContact"
    | "riskAssessment"
    | "criticality"
    | "lifecycle"
    | "lastReviewed"
    | "backup"
    | "disasterRecovery"
    | "operatingConceptLink"
    | "relatedIds"
    | "additionalContacts",
    string
  >
> & {
  regulatory?: Partial<Record<RegulatoryKey, string>>;
  protection?: Partial<Record<ProtectionGoalKey, string>>;
};

export class ValidationError extends Error {
  constructor(readonly errors: ValidationErrors) {
    super(`Invalid asset: ${messages(errors).join(", ")}`);
    this.name = "ValidationError";
  }
}

function messages(errors: ValidationErrors): string[] {
  const { regulatory, protection, ...fields } = errors;
  return [...Object.values(fields), ...Object.values(regulatory ?? {}), ...Object.values(protection ?? {})] as string[];
}

/** Creates and updates assets after checking them. The Form Importer is the first way to enter them. */
export interface Import {
  create(asset: NewAsset): Promise<Asset>;
  update(asset: Asset): Promise<Asset>;
}

/** Checks the required fields and that every relation points to an existing asset of a neighbouring level. */
export function validateAsset(asset: NewAsset & { id?: string }, existing: Asset[]): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!asset.name.trim()) errors.name = "Name is required";
  if (!asset.mainContact.name.trim()) errors.mainContact = "Main contact is required";
  if (!asset.responsible.name.trim()) errors.responsible = "Responsible person is required";
  if (!asset.supportContact.name.trim()) errors.supportContact = "Support contact is required";
  const incomplete = (asset.additionalContacts ?? []).findIndex((contact) => !contact.role.trim() || !contact.name.trim());
  if (incomplete >= 0) errors.additionalContacts = `Further contact ${incomplete + 1} needs a role and a name`;
  if (!asset.riskAssessment.trim()) errors.riskAssessment = "Risk assessment is required";
  const criticality = validateCriticality(asset.criticality);
  if (criticality) errors.criticality = criticality;
  const lifecycle = validateLifecycle(asset.lifecycle);
  if (lifecycle) errors.lifecycle = lifecycle;
  const lastReviewed = validateReview(asset.lastReviewed);
  if (lastReviewed) errors.lastReviewed = lastReviewed;
  Object.assign(errors, validateOperatingConcept(asset));
  const byId = new Map(existing.map((other) => [other.id, other]));
  const invalid = asset.relatedIds.filter((id) => {
    const other = byId.get(id);
    return !other || other.id === asset.id || !areNeighbouringTypes(asset.type, other.type);
  });
  if (invalid.length) errors.relatedIds = `Relations must point to existing assets of a neighbouring level: ${invalid.join(", ")}`;
  const regulatory = validateRegulatory(asset.regulatory);
  if (Object.keys(regulatory).length) errors.regulatory = regulatory;
  const protection = validateProtection(asset.protection);
  if (Object.keys(protection).length) errors.protection = protection;
  return errors;
}

/** Import that validates against the stored assets and saves through Persistence. */
export function createImport(persistence: Persistence): Import {
  async function check(asset: NewAsset & { id?: string }): Promise<void> {
    const errors = validateAsset(asset, await persistence.list());
    if (Object.keys(errors).length) throw new ValidationError(errors);
  }
  return {
    async create(asset) {
      await check(asset);
      return persistence.create(asset);
    },
    async update(asset) {
      await check(asset);
      return persistence.update(asset);
    }
  };
}
