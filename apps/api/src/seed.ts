import type { AssetType, Contact, NewAsset, Persistence } from "core";

/** Placeholder roles instead of real names, so the seed data never points to actual people. */
const role = (name: string): Contact => ({ name });
const sysadmin = role("Linux system administrator");
const dba = role("Database administrator");
const redcapAdmin = role("REDCap administrator");
const dataManager = role("Head of data management");
const serviceDesk = role("IT service desk");
const studyLead = role("Study coordinator");

interface SeedAsset extends Omit<NewAsset, "relatedIds" | "type" | "mainContact" | "responsible" | "supportContact"> {
  key: string;
  type: AssetType;
  contacts: [main: Contact, responsible: Contact, support: Contact];
  /** Keys of related seed assets on the level below. */
  relatedKeys?: string[];
}

const vms = ["vm-prod", "vm-test"];

/** Software that runs from the VM image and keeps no data of its own is recovered with the VM. */
const fromVmSnapshot = {
  backup: "Nightly snapshot of the production VM, configuration in the VM image.",
  disasterRecovery: "Restore the last snapshot, or rebuild the VM and reinstall from the installation notes."
};

/** Example: the REDCap installation of the IMI, from the virtual machines up to the procedures that run on it. */
export const SEED: SeedAsset[] = [
  {
    key: "vm-prod",
    type: "hardware",
    name: "REDCap VM production",
    contacts: [sysadmin, dataManager, serviceDesk],
    riskAssessment: "Outage stops data entry in all running studies."
  },
  {
    key: "vm-test",
    type: "hardware",
    name: "REDCap VM test",
    contacts: [sysadmin, dataManager, serviceDesk],
    riskAssessment: "Outage only delays testing of updates."
  },
  {
    key: "apache",
    type: "software",
    name: "Apache HTTP Server 2.4",
    contacts: [sysadmin, dataManager, serviceDesk],
    riskAssessment: "Exposed to the network, patch promptly.",
    operatingConcept: fromVmSnapshot,
    relatedKeys: vms
  },
  {
    key: "php",
    type: "software",
    name: "PHP 8.4",
    contacts: [sysadmin, dataManager, serviceDesk],
    riskAssessment: "Runs REDCap, vulnerabilities affect all study data.",
    operatingConcept: fromVmSnapshot,
    relatedKeys: vms
  },
  {
    key: "mariadb",
    type: "software",
    name: "MariaDB 11.4",
    contacts: [dba, dataManager, serviceDesk],
    riskAssessment: "Holds all study data, needs backups and restricted access.",
    operatingConcept: {
      backup: "Nightly database dump, copied to the backup storage and kept for 30 days.",
      disasterRecovery: "Restore the latest dump into a fresh MariaDB on the test VM and switch REDCap over."
    },
    relatedKeys: vms
  },
  {
    key: "redcap",
    type: "software",
    name: "REDCap 15.0",
    contacts: [redcapAdmin, dataManager, serviceDesk],
    riskAssessment: "Electronic data capture for clinical studies.",
    operatingConcept: {
      backup: "Uploaded files nightly with the VM snapshot, study data with the MariaDB dump.",
      disasterRecovery: "Reinstall the same REDCap version, restore the files and the database, then check a test project."
    },
    relatedKeys: vms
  },
  {
    key: "data-management",
    type: "service",
    name: "Data management",
    description: "Electronic data capture and data management for studies, based on REDCap.",
    contacts: [redcapAdmin, dataManager, serviceDesk],
    riskAssessment: "Studies cannot record data while the service is down.",
    relatedKeys: ["apache", "php", "mariadb", "redcap"]
  },
  {
    key: "capture",
    type: "procedure",
    name: "Study data capture",
    contacts: [studyLead, dataManager, redcapAdmin],
    riskAssessment: "Missed visits must be documented on paper.",
    relatedKeys: ["data-management"]
  },
  {
    key: "export",
    type: "procedure",
    name: "Data export for analysis",
    contacts: [dataManager, dataManager, redcapAdmin],
    riskAssessment: "Exports can wait a few days.",
    relatedKeys: ["data-management"]
  },
  {
    key: "backup",
    type: "procedure",
    name: "Backup and restore of study data",
    contacts: [dba, dataManager, serviceDesk],
    riskAssessment: "A failed backup risks losing study data.",
    relatedKeys: ["data-management"]
  }
];

/** Loads the seed data into an empty data directory and returns the number of created assets. */
export async function seedIfEmpty(persistence: Persistence): Promise<number> {
  if ((await persistence.list()).length) return 0;
  const ids = new Map<string, string>();
  for (const { key, contacts, relatedKeys = [], ...asset } of SEED) {
    const [mainContact, responsible, supportContact] = contacts;
    const relatedIds = relatedKeys.map((related) => ids.get(related)!);
    ids.set(key, (await persistence.create({ ...asset, mainContact, responsible, supportContact, relatedIds })).id);
  }
  return SEED.length;
}
