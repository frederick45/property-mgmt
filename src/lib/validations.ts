import { z } from "zod";

export const propertySchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  address: z.string().min(1, "Address is required").max(200),
  city: z.string().min(1, "City is required").max(100),
  state: z.string().min(1, "State is required").max(50),
  postcode: z.string().min(4, "Postcode is required").max(10),
  country: z.string().default("AU"),
});

export const unitSchema = z.object({
  unitNumber: z.string().min(1, "Unit number is required").max(20),
  bedrooms: z.coerce.number().int().min(0).max(20).optional().nullable(),
  bathrooms: z.coerce.number().int().min(0).max(20).optional().nullable(),
  weeklyRent: z.coerce.number().positive("Must be a positive amount").optional().nullable(),
});

export const tenantCreateSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
  phone: z.string().max(20).optional().nullable(),
});

export const tenancyCreateSchema = z.object({
  unitId: z.string().min(1, "Unit is required"),
  tenantProfileId: z.string().min(1, "Tenant is required"),
  startDate: z.string().min(1, "Start date is required"),
  rentAmount: z.coerce.number().positive("Rent amount must be positive"),
  rentFrequency: z.enum(["WEEKLY", "FORTNIGHTLY", "MONTHLY"]),
});

export const tenancyEndSchema = z.object({
  endDate: z
    .string()
    .min(1, "End date is required")
    .refine((v) => !isNaN(Date.parse(v)), "Invalid date"),
});

export const paymentSchema = z.object({
  amount: z.coerce
    .number()
    .positive("Amount must be greater than zero")
    .multipleOf(0.01, "Max 2 decimal places"),
  paidDate: z
    .string()
    .min(1, "Payment date is required")
    .refine((v) => !isNaN(Date.parse(v)), "Invalid date"),
  method: z
    .enum(["CASH", "BANK_TRANSFER", "DIRECT_DEBIT", "OTHER"])
    .optional()
    .nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export const MAINTENANCE_CATEGORIES = [
  "PLUMBING",
  "ELECTRICAL",
  "HVAC",
  "APPLIANCES",
  "STRUCTURAL",
  "PEST_CONTROL",
  "CLEANING",
  "OTHER",
] as const;

export const MAINTENANCE_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const MAINTENANCE_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;

export const maintenanceCreateSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(120),
  description: z.string().min(10, "Please describe the issue in more detail").max(2000),
  category: z.enum(MAINTENANCE_CATEGORIES),
  priority: z.enum(MAINTENANCE_PRIORITIES).default("MEDIUM"),
});

export const maintenanceCommentSchema = z.object({
  body: z.string().min(1, "Comment cannot be empty").max(2000),
});

export const maintenanceStatusSchema = z.object({
  status: z.enum(MAINTENANCE_STATUSES),
  note: z.string().max(500).optional().nullable(),
});

export const maintenanceInternalNoteSchema = z.object({
  body: z.string().min(1, "Note cannot be empty").max(2000),
});

export const DOCUMENT_TYPES = [
  "LEASE_AGREEMENT",
  "INSPECTION_REPORT",
  "INVOICE",
  "RECEIPT",
  "NOTICE",
  "INSURANCE",
  "COMPLIANCE",
  "OTHER",
] as const;

export const DOCUMENT_VISIBILITIES = ["SHARED", "LANDLORD_ONLY"] as const;

// Used when updating metadata on an existing document
export const documentUpdateSchema = z.object({
  name: z.string().min(1, "Name is required").max(200).optional(),
  description: z.string().max(500).optional().nullable(),
  type: z.enum(DOCUMENT_TYPES).optional(),
  visibility: z.enum(DOCUMENT_VISIBILITIES).optional(),
  propertyId: z.string().optional().nullable(),
  unitId: z.string().optional().nullable(),
  tenancyId: z.string().optional().nullable(),
  maintenanceRequestId: z.string().optional().nullable(),
});

// Used at upload time (multipart — validated separately in the route)
export const documentUploadMetaSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  description: z.string().max(500).optional().nullable(),
  type: z.enum(DOCUMENT_TYPES).default("OTHER"),
  visibility: z.enum(DOCUMENT_VISIBILITIES).default("SHARED"),
  propertyId: z.string().optional().nullable(),
  unitId: z.string().optional().nullable(),
  tenancyId: z.string().optional().nullable(),
  maintenanceRequestId: z.string().optional().nullable(),
});

export const messageThreadCreateSchema = z.object({
  otherUserId: z.string().min(1, "Recipient is required"),
  subject: z.string().max(200).optional().nullable(),
  tenancyId: z.string().optional().nullable(),
  maintenanceRequestId: z.string().optional().nullable(),
});

export const messageReplySchema = z.object({
  body: z.string().min(1, "Message cannot be empty").max(4000),
});

export type PropertyInput = z.infer<typeof propertySchema>;
export type UnitInput = z.infer<typeof unitSchema>;
export type TenantCreateInput = z.infer<typeof tenantCreateSchema>;
export type TenancyCreateInput = z.infer<typeof tenancyCreateSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
export type MaintenanceCreateInput = z.infer<typeof maintenanceCreateSchema>;
export type MaintenanceStatusInput = z.infer<typeof maintenanceStatusSchema>;
export type DocumentUpdateInput = z.infer<typeof documentUpdateSchema>;
