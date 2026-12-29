export const APP_NAME = "Staff Attendance";
export const APP_COMPANIES = "Shree Sai Knits and Sansai";

export const ORDER_STATUSES = ["Booked", "In production", "Shipped"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PRODUCTION_STAGES = [
  "Cutting",
  "Sticker & Cut QC",
  "Printing",
  "Production Line",
  "In-line Checking",
  "Final Checking (AQL)",
  "Ironing",
  "Packing",
] as const;
export type ProductionStage = (typeof PRODUCTION_STAGES)[number];

export const APPROVAL_STATUSES = ["pending", "approved"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const TNA_MILESTONES = [
  "Fabric Booking",
  "Fabric In-house",
  "Cutting Start",
  "Cutting Complete",
  "Production Start",
  "Production Complete",
  "Final Checking",
  "Ship Date",
] as const;
export type TnaMilestone = (typeof TNA_MILESTONES)[number];
