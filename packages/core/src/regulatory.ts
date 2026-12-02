/** Colour of a level, from no regulatory burden (low) to the strictest one (high). */
export type RegulatoryRisk = "low" | "medium" | "elevated" | "high";

export interface RegulatoryLevel {
  value: string;
  label: string;
  risk: RegulatoryRisk;
}

export interface RegulatoryArea {
  key: string;
  label: string;
  /** Ordered from the lowest to the highest risk. The last level is the default. Empty: comment only. */
  levels: readonly RegulatoryLevel[];
  /** Choices that may apply together, for example the types of contract. */
  choices?: { label: string; options: readonly string[] };
}

const level = (value: string, label: string, risk: RegulatoryRisk): RegulatoryLevel => ({ value, label, risk });

/** The regulatory areas an asset is assessed in, with the labels used at the IMI. */
export const REGULATORY_AREAS = [
  { key: "mdr", label: "MDR", levels: [] },
  {
    key: "dataProtection",
    label: "Datenschutz",
    levels: [
      level("no-personal-data", "Keine Personendaten", "low"),
      level("anonymous", "Anonyme Daten", "medium"),
      level("pseudonymous", "Pseudonym - nicht Art. 9", "elevated"),
      level("art-9", "Art. 9 Daten", "high")
    ]
  },
  {
    key: "security",
    label: "Security",
    levels: [
      level("no-kritis", "Kein KRITIS", "low"),
      level("kritis-operation", "Betrieb in KRITIS / SW kein KRITIS", "medium"),
      level("kritis-software", "SW KRITIS", "high")
    ]
  },
  {
    key: "aiAct",
    label: "AI-Act",
    levels: [
      level("no-ai", "Keine KI", "low"),
      level("minimal", "KI minimales Risiko", "medium"),
      level("limited", "KI begrenztes Risiko", "elevated"),
      level("high", "KI - hohes Risiko", "high")
    ]
  },
  {
    key: "gcp",
    label: "GCP",
    levels: [level("no-gcp", "Kein GCP", "low"), level("mdr", "MDR", "high"), level("ivdr", "IVDR", "high"), level("ctr-amg", "CTR / AMG", "high")]
  },
  {
    key: "placingOnMarket",
    label: "In Verkehrbringung",
    levels: [level("open-source", "Open Source", "low"), level("other", "Sonstige - nicht CRA", "medium"), level("cra", "CRA", "high")]
  },
  {
    key: "license",
    label: "Lizenz",
    levels: [level("open-source", "Open Source", "low"), level("other", "Sonstige - nicht CRA", "medium"), level("cra", "CRA", "high")]
  },
  {
    key: "contracts",
    label: "Verträge",
    levels: [],
    choices: { label: "Art des Vertrages", options: ["Kooperationsvertrag", "Weiterleitungsvertrag", "Werkvertrag"] }
  },
  { key: "otherNorms", label: "Sonstige Normen", levels: [] },
  {
    key: "inventionDisclosure",
    label: "Erfindungsmeldung",
    levels: [
      level("not-applicable", "N. A.", "low"),
      level("done", "Erfolgt", "low"),
      level("in-progress", "In Arbeit", "medium"),
      level("pending", "Anfrage steht aus", "high")
    ]
  }
] as const satisfies readonly RegulatoryArea[];

export type RegulatoryKey = (typeof REGULATORY_AREAS)[number]["key"];

export interface RegulatoryEntry {
  /** Value of a level of the area. Missing means the default, the highest risk. */
  level?: string;
  comment?: string;
  /** Selected options of the area's choices. */
  choices?: string[];
}

export type RegulatoryAssessment = Partial<Record<RegulatoryKey, RegulatoryEntry>>;

/** The level an area starts with: the highest risk, until someone justifies a lower one. */
export function defaultLevel(area: RegulatoryArea): RegulatoryLevel | undefined {
  return area.levels.at(-1);
}

/** The level of an area in the assessment, the default if none is set. */
export function levelOf(area: RegulatoryArea, assessment: RegulatoryAssessment | undefined): RegulatoryLevel | undefined {
  const value = assessment?.[area.key as RegulatoryKey]?.level;
  return area.levels.find((candidate) => candidate.value === value) ?? defaultLevel(area);
}

/** Checks every area: a known level and a comment whenever the level differs from the default. */
export function validateRegulatory(assessment: RegulatoryAssessment | undefined): Partial<Record<RegulatoryKey, string>> {
  const errors: Partial<Record<RegulatoryKey, string>> = {};
  for (const area of REGULATORY_AREAS as readonly RegulatoryArea[]) {
    const key = area.key as RegulatoryKey;
    const entry = assessment?.[key];
    if (entry?.level !== undefined && !area.levels.some((candidate) => candidate.value === entry.level)) {
      errors[key] = `Unknown level for ${area.label}: ${entry.level}`;
    } else if (entry?.level !== undefined && entry.level !== defaultLevel(area)?.value && !entry.comment?.trim()) {
      errors[key] = `A comment is required when ${area.label} differs from ${defaultLevel(area)!.label}`;
    }
    const unknown = (entry?.choices ?? []).filter((choice) => !area.choices?.options.includes(choice));
    if (!errors[key] && unknown.length) errors[key] = `Unknown choices for ${area.label}: ${unknown.join(", ")}`;
  }
  return errors;
}
