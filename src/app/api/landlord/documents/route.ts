/**
 * GET  /api/landlord/documents          — list all documents in the portfolio
 * POST /api/landlord/documents          — upload a new document (multipart/form-data)
 *
 * Multipart fields expected:
 *   file        — the binary file
 *   name        — display name
 *   type        — DocumentType enum value
 *   visibility  — SHARED | LANDLORD_ONLY
 *   description — (optional)
 *   propertyId  — (optional)
 *   unitId      — (optional)
 *   tenancyId   — (optional)
 *   maintenanceRequestId — (optional)
 */

import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { documentUploadMetaSchema } from "@/lib/validations";
import { DocumentVisibility } from "@prisma/client";

const MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
const ALLOWED_MIME = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

const PRIVATE_UPLOADS = path.join(process.cwd(), "private-uploads", "documents");

export async function GET(request: NextRequest) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;
  const { landlordProfileId } = auth;

  const { searchParams } = new URL(request.url);
  const propertyId = searchParams.get("propertyId") ?? undefined;
  const unitId = searchParams.get("unitId") ?? undefined;
  const tenancyId = searchParams.get("tenancyId") ?? undefined;
  const visibility = searchParams.get("visibility") ?? undefined;

  const docs = await db.document.findMany({
    where: {
      OR: [
        { property: { landlordId: landlordProfileId }, ...(propertyId ? { propertyId } : {}) },
        { unit: { property: { landlordId: landlordProfileId } }, ...(unitId ? { unitId } : {}) },
        { tenancy: { unit: { property: { landlordId: landlordProfileId } } }, ...(tenancyId ? { tenancyId } : {}) },
        { maintenanceRequest: { unit: { property: { landlordId: landlordProfileId } } } },
        // Unlinked documents uploaded by this landlord's user account
        { uploader: { landlordProfile: { id: landlordProfileId } }, propertyId: null, unitId: null, tenancyId: null, maintenanceRequestId: null },
      ],
      ...(visibility && Object.values(DocumentVisibility).includes(visibility as DocumentVisibility)
        ? { visibility: visibility as DocumentVisibility }
        : {}),
    },
    include: {
      property: { select: { id: true, name: true } },
      unit: { select: { id: true, unitNumber: true, property: { select: { name: true } } } },
      tenancy: { select: { id: true, unit: { select: { unitNumber: true, property: { select: { name: true } } } }, tenant: { select: { firstName: true, lastName: true } } } },
      maintenanceRequest: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(docs);
}

export async function POST(request: NextRequest) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;
  const { landlordProfileId, userId } = auth;

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: "File exceeds 20 MB limit" }, { status: 422 });
  }

  if (!ALLOWED_MIME.includes(file.type)) {
    return NextResponse.json(
      { error: "File type not accepted. Allowed: PDF, Word, images, plain text" },
      { status: 422 }
    );
  }

  // Extract and validate metadata fields from formData
  const meta = {
    name: formData.get("name") as string,
    description: (formData.get("description") as string | null) || null,
    type: (formData.get("type") as string) || "OTHER",
    visibility: (formData.get("visibility") as string) || "SHARED",
    propertyId: (formData.get("propertyId") as string | null) || null,
    unitId: (formData.get("unitId") as string | null) || null,
    tenancyId: (formData.get("tenancyId") as string | null) || null,
    maintenanceRequestId: (formData.get("maintenanceRequestId") as string | null) || null,
  };

  const parsed = documentUploadMetaSchema.safeParse(meta);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  // Authorization: verify every provided link belongs to this landlord
  const { propertyId, unitId, tenancyId, maintenanceRequestId } = parsed.data;

  if (propertyId) {
    const ok = await db.property.findFirst({ where: { id: propertyId, landlordId: landlordProfileId } });
    if (!ok) return NextResponse.json({ error: "Property not found in your portfolio" }, { status: 403 });
  }
  if (unitId) {
    const ok = await db.unit.findFirst({ where: { id: unitId, property: { landlordId: landlordProfileId } } });
    if (!ok) return NextResponse.json({ error: "Unit not found in your portfolio" }, { status: 403 });
  }
  if (tenancyId) {
    const ok = await db.tenancy.findFirst({ where: { id: tenancyId, unit: { property: { landlordId: landlordProfileId } } } });
    if (!ok) return NextResponse.json({ error: "Tenancy not found in your portfolio" }, { status: 403 });
  }
  if (maintenanceRequestId) {
    const ok = await db.maintenanceRequest.findFirst({ where: { id: maintenanceRequestId, unit: { property: { landlordId: landlordProfileId } } } });
    if (!ok) return NextResponse.json({ error: "Maintenance request not found in your portfolio" }, { status: 403 });
  }

  // Write file to private storage
  const buffer = Buffer.from(await file.arrayBuffer());
  // Sanitize extension: alphanumeric only, max 10 chars, fallback to "bin"
  const rawExt = file.name.split(".").pop() ?? "";
  const ext = rawExt.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10).toLowerCase() || "bin";
  const storageName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  await mkdir(PRIVATE_UPLOADS, { recursive: true });
  await writeFile(path.join(PRIVATE_UPLOADS, storageName), buffer);

  const doc = await db.document.create({
    data: {
      uploadedBy: userId,
      type: parsed.data.type,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      storagePath: storageName,
      mimeType: file.type,
      sizeBytes: file.size,
      visibility: parsed.data.visibility,
      propertyId: propertyId ?? null,
      unitId: unitId ?? null,
      tenancyId: tenancyId ?? null,
      maintenanceRequestId: maintenanceRequestId ?? null,
    },
  });

  // Notify tenant if document is SHARED and linked to a tenancy
  if (parsed.data.visibility === "SHARED" && tenancyId) {
    const tenancy = await db.tenancy.findUnique({
      where: { id: tenancyId },
      include: { tenant: { include: { user: { select: { id: true } } } } },
    });
    if (tenancy?.tenant.user?.id) {
      await db.notification.create({
        data: {
          userId: tenancy.tenant.user.id,
          type: "DOCUMENT_SHARED",
          title: "New document shared",
          body: parsed.data.name,
          link: `/tenant/documents`,
        },
      });
    }
  }

  return NextResponse.json(doc, { status: 201 });
}
