/**
 * Shared display labels for maintenance enums.
 * Import from here rather than defining locally in each file.
 */

export const CATEGORY_LABELS: Record<string, string> = {
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  HVAC: "HVAC / Air Conditioning",
  APPLIANCES: "Appliances",
  STRUCTURAL: "Structural",
  PEST_CONTROL: "Pest Control",
  CLEANING: "Cleaning",
  OTHER: "Other",
};

export const PRIORITY_LABELS: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const STATUS_LABELS: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};
