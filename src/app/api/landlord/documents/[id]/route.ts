import { NextRequest, NextResponse } from "next/server";
import { unlink, rename } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { documentUpdateSchema } from "@/lib/validations";

const PRIVATE_UPLOADS = path.join(process.cwd(), "private-uploads", "documents");

/** Helper: resolve landlordProfileId from any linked entity on the document */
async function getDocumentLandlordProfileId(docId: string) {
  const doc = await db.document.findUnique({
    where: { id: docId },
    include: {
      property: { select: { landlordId: true } },
      unit: { include: { property: { select: { landlordId: true } } } },
      tenancy: { include: { unit: { include: { property: { select: { landlordId: true } } } } } },
      maintenanceRequest: { include: { unit: { include: { property: { select: { landlordId: true } } } } } },
      uploader: { include: { landlordProfile: { select: { id: true } } } },
    },
  });
  if (!doc) return null;
  return {
    doc,
    landlordId:
      doc.property?.landlordId ??
      doc.unit?.property.landlordId ??
      doc.tenancy?.unit.property.landlordId ??
      doc.maintenanceRequest?.unit.property.landlordId ??
      doc.uploader.landlordProfile?.id ??
      null,
  };
}

// GET /api/landlord/documents/[id]
export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const result = await getDocumentLandlordProfileId(params.id);
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (result.landlordId !== auth.landlordProfileId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(result.doc);
}

// PATCH /api/landlord/documents/[id] — update metadata (name, type, visibility, links)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;
  const { landlordProfileId } = auth;

  const result = await getDocumentLandlordProfileId(params.id);
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (result.landlordId !== landlordProfileId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = documentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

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

  const previousVisibility = result.doc.visibility;
  const previousTenancyId = result.doc.tenancyId;

  const updated = await db.document.update({
    where: { id: params.id },
    data: {
      ...(parsed.data.name !== undefined && { name: parsed.data.name }),
      ...(parsed.data.description !== undefined && { description: parsed.data.description }),
      ...(parsed.data.type !== undefined && { type: parsed.data.type }),
      ...(parsed.data.visibility !== undefined && { visibility: parsed.data.visibility }),
      ...(propertyId !== undefined && { propertyId }),
      ...(unitId !== undefined && { unitId }),
      ...(tenancyId !== undefined && { tenancyId }),
      ...(maintenanceRequestId !== undefined && { maintenanceRequestId }),
    },
  });

  // Notify tenant if visibility changed to SHARED on a tenancy-linked document
  const newVisibility = updated.visibility;
  const newTenancyId = updated.tenancyId;

  const justShared =
    newVisibility === "SHARED" &&
    previousVisibility === "LANDLORD_ONLY" &&
    newTenancyId;

  if (justShared) {
    const tenancy = await db.tenancy.findUnique({
      where: { id: newTenancyId },
      include: { tenant: { include: { user: { select: { id: true } } } } },
    });
    if (tenancy?.tenant.user?.id) {
      await db.notification.create({
        data: {
          userId: tenancy.tenant.user.id,
          type: "DOCUMENT_SHARED",
          title: "New document shared",
          body: updated.name,
          link: `/tenant/documents`,
        },
      });
    }
  }

  return NextResponse.json(updated);
}

// DELETE /api/landlord/documents/[id]
export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const result = await getDocumentLandlordProfileId(params.id);
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (result.landlordId !== auth.landlordProfileId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Delete the physical file first
  const filePath = path.join(PRIVATE_UPLOADS, result.doc.storagePath);
  if (existsSync(filePath)) {
    await unlink(filePath);
  }

  await db.document.delete({ where: { id: params.id } });

  return NextResponse.json({ success: true });
}
