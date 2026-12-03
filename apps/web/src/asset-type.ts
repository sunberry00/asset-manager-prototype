import type { AssetType, RegulatoryRisk } from "core";

type Severity = "secondary" | "info" | "success" | "warn";

// One colour per level of the asset hierarchy, from infrastructure up to procedures.
export const TYPE_SEVERITY: Record<AssetType, Severity> = {
  hardware: "secondary",
  software: "info",
  service: "success",
  procedure: "warn"
};

export const TYPE_ICON: Record<AssetType, string> = {
  hardware: "pi pi-server",
  software: "pi pi-code",
  service: "pi pi-cloud",
  procedure: "pi pi-list-check"
};

// One colour per risk, shared by the regulatory areas and the protection classes.
export const RISK_SEVERITY: Record<RegulatoryRisk, "success" | "secondary" | "warn" | "danger"> = {
  low: "success",
  medium: "secondary",
  elevated: "warn",
  high: "danger"
};
